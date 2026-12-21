import { useEffect, useRef } from 'react'
import { createRenderer, clamp, smooth, prefersReducedMotion, isSmallScreen, type RenderMode } from '../lib/gpu'
import { profile } from '../data/portfolio'

interface Props {
  /** The tall hero section; its scroll progress drives the camera. */
  scrollTarget: React.RefObject<HTMLElement>
  onMode: (m: RenderMode) => void
  onReady: () => void
}

// Every Text instance uses the same font style + a pre-reserved glyph set, so they all share one complete atlas.
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.'

type Disposable = { removeFromParent: () => void; dispose: () => void }

/**
 * Real Ultra Text rendering (DomText/Text → Three.js WebGPURenderer).
 * Ultra Text draws flat SDF glyph quads, so "depth" is built by stacking
 * identical Text layers along Z (dark violet at the back → lit face at the front).
 * The front face lighting is a TSL `fill` hook that follows the pointer.
 */
export default function UltraTextScene({ scrollTarget, onMode, onReady }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current!
    let disposed = false
    let teardown: () => void = () => {}

    ;(async () => {
      try {
        const [THREE, { Text }, TSL] = await Promise.all([import('three/webgpu'), import('ultra-text'), import('three/tsl')])
        await Promise.all([document.fonts.load('900 200px Unbounded'), document.fonts.load('900 40px Unbounded')])
        await document.fonts.ready
        if (disposed) return

        const { renderer, mode } = await createRenderer(host)
        if (disposed) { renderer.dispose(); renderer.domElement.remove(); return }
        onMode(mode)

        const reduced = prefersReducedMotion()
        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
        const CAM_Z = 8
        camera.position.set(0, 0, CAM_Z)
        const root = new THREE.Group()
        scene.add(root)

        // ---- 3D set dressing (plain Three.js, same renderer as the Ultra Text) ----
        const small = isSmallScreen()
        const deco = new THREE.Group()
        scene.add(deco)
        scene.add(new THREE.AmbientLight(0xffffff, 0.55))
        const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(3, 4, 6); scene.add(sun)
        const violet = new THREE.PointLight(0x8b5cf6, 70, 24); violet.position.set(-5, 2, 3); scene.add(violet)
        const cyan = new THREE.PointLight(0x22d3ee, 55, 24); cyan.position.set(5, -2, 3); scene.add(cyan)
        const pink = new THREE.PointLight(0xff4fd8, 40, 24); pink.position.set(0, 3, -2); scene.add(pink)
        const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1, 0.3, small ? 96 : 180, small ? 16 : 28), new THREE.MeshStandardMaterial({ color: 0x6d3bff, roughness: 0.22, metalness: 0.55 }))
        const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.38 }))
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.7 }))
        deco.add(knot, ico, ring)
        const SHARDS = small ? 18 : 46
        const shardGeo = new THREE.OctahedronGeometry(0.09)
        const shardMat = new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.3, metalness: 0.4, flatShading: true })
        const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARDS)
        const sd = Array.from({ length: SHARDS }, () => ({ x: (Math.random() < 0.5 ? -1 : 1) * (0.42 + Math.random() * 0.58), y: Math.random() * 2 - 1, z: -1.5 - Math.random() * 6, r: Math.random() * 6, s: 0.45 + Math.random() * 0.9, v: 0.2 + Math.random() * 0.6 }))
        deco.add(shards)
        const dummy = new THREE.Object3D()
        const updateShards = (t: number) => {
          for (let i = 0; i < SHARDS; i++) {
            const d = sd[i]
            const k = (CAM_Z - d.z) / CAM_Z // keep on-screen spread constant with depth
            dummy.position.set(d.x * visW * 0.62 * k, (d.y * visH * 0.6 + Math.sin(t / 1800 * d.v + d.r) * 0.25) * k, d.z)
            dummy.rotation.set(t / 2000 * d.v + d.r, t / 2600 * d.v, 0)
            dummy.scale.setScalar(d.s)
            dummy.updateMatrix()
            shards.setMatrixAt(i, dummy.matrix)
          }
          shards.instanceMatrix.needsUpdate = true
        }
        const layoutDeco = () => {
          const kz = (z: number) => (CAM_Z - z) / CAM_Z
          knot.position.set(visW * 0.3 * kz(-3.5), -visH * (small ? 0.06 : 0.16) * kz(-3.5), -3.5)
          knot.scale.setScalar(visH * (small ? 0.065 : 0.115))
          ico.position.set(visW * 0.34 * kz(-4.5), visH * 0.27 * kz(-4.5), -4.5)
          ico.scale.setScalar(visH * (small ? 0.09 : 0.13))
          ring.position.copy(ico.position)
          ring.scale.setScalar(visH * (small ? 0.09 : 0.13))
          updateShards(0)
        }

        const uLight = TSL.uniform(new THREE.Vector2(0, 0))
        const uK = TSL.uniform(1.0)

        let layers: InstanceType<typeof Text>[] = []
        let tagline: InstanceType<typeof THREE.Group> | null = null
        let tagTexts: InstanceType<typeof Text>[] = []
        let tagW = 1, tagH = 1
        let portrait = false
        let visW = 1, visH = 1
        let buildId = 0

        const lerpColor = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getStyle()
        const destroy = () => {
          ;[...layers, ...tagTexts].forEach((t) => { (t as Disposable).removeFromParent(); (t as Disposable).dispose() })
          tagline?.removeFromParent()
          layers = []; tagTexts = []; tagline = null
        }

        const fit = () => {
          const front = layers[layers.length - 1]
          if (!front || !tagline) return
          const w = front.width || 1
          const target = visW * (portrait ? 0.82 : 0.86)
          const s = target / w
          root.scale.setScalar(s)
          const tw = tagW
          const worldW = visW * (portrait ? 0.7 : 0.5) // desired tagline width in world units
          tagline.scale.setScalar(worldW / (tw * s))
          tagline.position.y = -(front.height / 2) - 0.42 / s
          root.position.y = visH * (portrait ? 0.27 : 0.16)
          uK.value = 1 / (2 * Math.pow(w * 0.17, 2))
        }

        const build = async () => {
          const id = ++buildId
          root.visible = false // hidden until laid out, so unscaled text never flashes
          const word = profile.heroWord // always one line, scaled to fit the screen width
          const slices = isSmallScreen() ? 6 : 9
          const gap = 0.07
          const common = { renderer, pixelsPerUnit: 100, textDepth: 0, anchor: 'center' as const, tone: { backdrop: '#090618' }, extraGlyphs: GLYPHS }
          const css = (color: string) => ({
            fontFamily: 'Unbounded, Syne, sans-serif', fontWeight: 900, fontSize: portrait ? 230 : 210,
            lineHeight: 0.92, letterSpacing: '-0.04em', textAlign: 'center' as const, whiteSpace: 'pre', color,
          })
          const made: InstanceType<typeof Text>[] = []
          for (let i = 0; i < slices; i++) {
            const t = i / (slices - 1) // 0 back → 1 front
            const isFront = i === slices - 1
            const layer = await Text.create(word, {
              ...common,
              css: css(isFront ? '#ffffff' : lerpColor('#ff4fd8', '#1b1150', Math.pow(t, 0.6))),
              ...(isFront
                ? {
                    fill: ({ position }: { position: any }) => {
                      const d = TSL.length(position.xy.sub(uLight))
                      const glow = TSL.exp(d.mul(d).mul(uK).negate())
                      // Holographic sweep: cyan → violet → pink → amber across the word, pale at the top.
                      const x = TSL.screenUV.x.sub(0.1).div(0.8).add(TSL.sin(TSL.time.mul(0.6)).mul(0.06)).clamp(0, 1)
                      const c1 = TSL.mix(TSL.vec3(0.02, 0.75, 0.9), TSL.vec3(0.3, 0.14, 0.92), TSL.smoothstep(0.0, 0.38, x))
                      const c2 = TSL.mix(c1, TSL.vec3(1.0, 0.08, 0.6), TSL.smoothstep(0.35, 0.7, x))
                      const c3 = TSL.mix(c2, TSL.vec3(1.0, 0.48, 0.15), TSL.smoothstep(0.68, 1.0, x))
                      const col = TSL.mix(c3, TSL.vec3(1.0, 1.0, 1.0), glow.mul(0.3).clamp(0, 1))
                      return TSL.vec4(col, 1)
                    },
                  }
                : {}),
            })
            if (id !== buildId || disposed) { layer.dispose(); made.forEach((m) => m.dispose()); return }
            const depth = slices - 1 - i // stacked down-right for a retro 3D shadow
            layer.position.set(depth * 0.022, -depth * 0.032, -depth * gap)
            root.add(layer)
            made.push(layer)
          }
          // Tagline: one Ultra Text per word, laid out in rows (more robust than one long run with spaces).
          const rows = portrait ? [['BUILDING', 'IDEAS'], ['INTO', 'REALITY.']] : [['BUILDING', 'IDEAS', 'INTO', 'REALITY.']]
          const tagCss = { fontFamily: 'Unbounded, Syne, sans-serif', fontWeight: 900, fontSize: portrait ? 230 : 210, letterSpacing: '0.12em', color: '#9ba0c0', lineHeight: 0.92, whiteSpace: 'nowrap' }
          const tag = new THREE.Group()
          const words: InstanceType<typeof Text>[] = []
          const gapX = 1.1, rowH = 2.6
          let maxW = 0
          for (let r = 0; r < rows.length; r++) {
            const ts: InstanceType<typeof Text>[] = []
            ts.push(...(await Promise.all(rows[r].map((w) => Text.create(w, { ...common, css: tagCss })))))
            if (id !== buildId || disposed) { ts.forEach((t) => t.dispose()); words.forEach((t) => t.dispose()); made.forEach((m) => m.dispose()); return }
            const total = ts.reduce((a, t) => a + t.width, 0) + gapX * (ts.length - 1)
            let x = -total / 2
            for (const t of ts) { t.position.set(x + t.width / 2, -r * rowH, 0); tag.add(t); x += t.width + gapX }
            words.push(...ts); maxW = Math.max(maxW, total)
          }
          tagW = maxW; tagH = rows.length * rowH
          root.add(tag)
          destroy()
          layers = made; tagline = tag; tagTexts = words
          fit()
          root.visible = true
        }

        const resize = () => {
          const w = host.clientWidth, h = host.clientHeight
          renderer.setSize(w, h, false)
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * CAM_Z
          visW = visH * camera.aspect
          const p = w / h < 0.85
          layoutDeco()
          if (p !== portrait) { portrait = p; build().then(() => !reduced && renderOnce()) } else fit()
          renderOnce()
        }

        const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
        let progress = 0
        let hovering = false
        const renderOnce = () => { if (!disposed) renderer.render(scene, camera) }

        const updateScroll = () => {
          const el = scrollTarget.current
          if (!el) return
          const r = el.getBoundingClientRect()
          progress = clamp(-r.top / Math.max(1, r.height - window.innerHeight))
        }

        const frame = (t: number) => {
          pointer.sx += (pointer.x - pointer.sx) * 0.06
          pointer.sy += (pointer.y - pointer.sy) * 0.06
          const p = progress
          const idle = reduced ? 0 : Math.sin(t / 2400) * 0.04
          root.rotation.y = pointer.sx * 0.34 + p * 1.05 + idle
          root.rotation.x = -pointer.sy * 0.2 + p * 0.25
          camera.position.x = pointer.sx * 0.35
          camera.position.y = -pointer.sy * 0.2
          camera.position.z = CAM_Z - p * 3.2
          camera.lookAt(0, -p * 0.4, 0)
          const front = layers[layers.length - 1]
          if (front) uLight.value.set(pointer.sx * front.width * 0.5, pointer.sy * front.height * 0.6 + (hovering ? 0 : Math.sin(t / 1800) * front.height * 0.12))
          if (!reduced) {
            knot.rotation.set(t / 4200, t / 3100, 0)
            ico.rotation.set(t / 7000, t / 5200, 0)
            ring.rotation.set(Math.PI / 2.4 + t / 9000, t / 6000, 0)
            updateShards(t)
          }
          deco.position.set(-pointer.sx * 0.7, -pointer.sy * 0.4 + p * 1.2, 0)
          deco.rotation.y = -pointer.sx * 0.12 + p * 0.5
          host.style.opacity = String(1 - smooth(0.55, 0.95, p))
          renderer.render(scene, camera)
        }

        const onMove = (e: PointerEvent) => {
          pointer.x = (e.clientX / window.innerWidth) * 2 - 1
          pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
          hovering = true
        }
        const onLeave = () => { pointer.x = 0; pointer.y = 0; hovering = false }
        const onScroll = () => { updateScroll(); if (reduced) { frameStatic() } }
        const frameStatic = () => { root.rotation.y = progress * 1.05; camera.position.z = CAM_Z - progress * 3.2; host.style.opacity = String(1 - smooth(0.55, 0.95, progress)); renderOnce() }

        // Only run the loop while the hero is on screen.
        let running = false
        const start = () => { if (!running && !reduced) { running = true; renderer.setAnimationLoop(frame) } }
        const stop = () => { if (running) { running = false; renderer.setAnimationLoop(null) } }
        const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()))
        io.observe(scrollTarget.current ?? host)
        const ro = new ResizeObserver(resize)
        ro.observe(host)

        resize()
        await build()
        if (disposed) return
        updateScroll()
        renderOnce()
        window.addEventListener('pointermove', onMove, { passive: true })
        document.addEventListener('pointerleave', onLeave)
        window.addEventListener('scroll', onScroll, { passive: true })
        if (reduced) frameStatic()
        onReady()

        teardown = () => {
          stop(); io.disconnect(); ro.disconnect()
          window.removeEventListener('pointermove', onMove)
          document.removeEventListener('pointerleave', onLeave)
          window.removeEventListener('scroll', onScroll)
          buildId++
          destroy()
          ;[knot, ico, ring].forEach((m) => { m.geometry.dispose(); (m.material as { dispose: () => void }).dispose() })
          shardGeo.dispose(); shardMat.dispose(); shards.dispose()
          renderer.dispose()
          renderer.domElement.remove()
        }
      } catch (err) {
        console.warn('[UltraText] 3D scene unavailable, using CSS fallback.', err)
        if (!disposed) { onMode('css'); onReady() }
      }
    })()

    return () => { disposed = true; teardown() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={hostRef} className="hero-canvas" aria-hidden="true" />
}
