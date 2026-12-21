import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { prefersReducedMotion } from '../lib/gpu'

/** Section order + which side the cube sits on (0 = left, 1 = right). Missing (not yet lazy-mounted) sections are skipped. */
const PLAN: [string, 0 | 1][] = [['home', 0], ['about', 1], ['skills', 0], ['projects', 1], ['experience', 0], ['exploring', 0], ['contact', 1]]

type Draw = (g: CanvasRenderingContext2D, c: string) => void
const FACES: { name: string; c: string; draw: Draw }[] = [
  { name: 'React', c: '#61dafb', draw: (g, c) => { g.strokeStyle = c; g.lineWidth = 7; for (let k = 0; k < 3; k++) { g.save(); g.rotate((k * Math.PI) / 3); g.beginPath(); g.ellipse(0, 0, 62, 24, 0, 0, Math.PI * 2); g.stroke(); g.restore() } g.fillStyle = c; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill() } },
  { name: 'Node.js', c: '#7ac96b', draw: (g, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; g.lineTo(Math.cos(a) * 56, Math.sin(a) * 56) } g.closePath(); g.fill(); g.fillStyle = '#0b130a'; g.font = '800 54px Syne, sans-serif'; g.textAlign = 'center'; g.fillText('N', 0, 19) } },
  { name: 'TypeScript', c: '#3a86e0', draw: (g, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(-52, -52, 104, 104, 12); g.fill(); g.fillStyle = '#fff'; g.font = '800 50px Syne, sans-serif'; g.textAlign = 'center'; g.fillText('TS', 0, 18) } },
  { name: 'PostgreSQL', c: '#5b9bd5', draw: (g, c) => { g.strokeStyle = c; g.lineWidth = 7; for (const y of [-34, 0, 34]) { g.beginPath(); g.ellipse(0, y, 50, 16, 0, 0, Math.PI * 2); g.stroke() } g.beginPath(); g.moveTo(-50, -34); g.lineTo(-50, 34); g.moveTo(50, -34); g.lineTo(50, 34); g.stroke() } },
  { name: 'JavaScript', c: '#f7df1e', draw: (g, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(-52, -52, 104, 104, 12); g.fill(); g.fillStyle = '#111'; g.font = '800 50px Syne, sans-serif'; g.textAlign = 'center'; g.fillText('JS', 0, 18) } },
  { name: 'Python', c: '#ffd43b', draw: (g) => { g.fillStyle = '#3776ab'; g.beginPath(); g.roundRect(-52, -52, 66, 66, 16); g.fill(); g.fillStyle = '#ffd43b'; g.beginPath(); g.roundRect(-14, -14, 66, 66, 16); g.fill(); g.fillStyle = '#fff'; for (const [x, y] of [[-30, -34], [30, 34]]) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill() } } },
]

function faceTexture(f: (typeof FACES)[number], maxAniso: number) {
  const S = 256
  const cv = document.createElement('canvas'); cv.width = cv.height = S
  const g = cv.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#1b1540'); bg.addColorStop(1, '#0a0719')
  g.fillStyle = bg; g.fillRect(0, 0, S, S)
  g.strokeStyle = f.c + '77'; g.lineWidth = 3; g.beginPath(); g.roundRect(14, 14, S - 28, S - 28, 18); g.stroke()
  g.save(); g.translate(S / 2, 104); f.draw(g, f.c); g.restore()
  g.fillStyle = '#fff'; g.font = '800 30px Syne, sans-serif'; g.textAlign = 'center'; g.fillText(f.name, S / 2, 214)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, maxAniso)
  return t
}

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

export default function TechnologyCube() {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current!
    let disposed = false
    let teardown = () => {}

    ;(async () => {
      try { await Promise.race([document.fonts.load('800 30px Syne'), new Promise((r) => setTimeout(r, 1500))]) } catch { /* fall back to system font */ }
      if (disposed) return

      const reduced = prefersReducedMotion()
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
      const low = (navigator.hardwareConcurrency ?? 8) <= 2 || mem <= 2 // simplified rendering on weak devices
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !low, powerPreference: 'low-power' })
      renderer.setClearColor(0x000000, 0)
      renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
      host.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
      camera.position.set(0, 0, 5.9)

      let envTex: THREE.Texture | null = null
      let pmrem: THREE.PMREMGenerator | null = null
      if (!low) {
        pmrem = new THREE.PMREMGenerator(renderer)
        envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
        scene.environment = envTex
      }
      scene.add(new THREE.AmbientLight(0xffffff, 0.7))
      const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 5); scene.add(key)
      const pv = new THREE.PointLight(0x8b5cf6, 28, 14); pv.position.set(-3, 1.5, 3); scene.add(pv)
      const pc = new THREE.PointLight(0x22d3ee, 24, 14); pc.position.set(3, -1.5, 3); scene.add(pc)

      const textures = FACES.map((f) => faceTexture(f, renderer.capabilities.getMaxAnisotropy()))
      const mats = textures.map((map) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.55, roughness: 0.38, envMapIntensity: 0.7 }))
      const boxGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4)
      const cube = new THREE.Group(); scene.add(cube)
      cube.add(new THREE.Mesh(boxGeo, mats))

      const disposables: { dispose: () => void }[] = []
      if (!low) { // translucent glass shell
        const shellGeo = new THREE.BoxGeometry(1.56, 1.56, 1.56)
        const shellMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false })
        cube.add(new THREE.Mesh(shellGeo, shellMat)); disposables.push(shellGeo, shellMat)
      }
      const eGeoA = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.42, 1.42, 1.42))
      const eGeoB = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.58, 1.58, 1.58))
      const eMatA = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
      const eMatB = new THREE.LineBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.75 })
      cube.add(new THREE.LineSegments(eGeoA, eMatA), new THREE.LineSegments(eGeoB, eMatB))
      disposables.push(eGeoA, eGeoB, eMatA, eMatB)


      // ---- layout / scroll sync ----
      let size = 160
      const resize = () => {
        const w = window.innerWidth
        size = w < 768 ? 78 : Math.round(Math.min(220, Math.max(140, w * 0.14)))
        host.style.width = host.style.height = `${size}px`
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, low || w < 768 ? 1.25 : 2))
        renderer.setSize(size, size, false)
        camera.aspect = 1; camera.updateProjectionMatrix()
        needsRender = true
      }
      let needsRender = true
      // Boundary-based: the cube slides when the NEXT section enters the viewport, then holds its side for the whole section.
      const target = () => {
        const H = window.innerHeight
        const secs: { top: number; side: number }[] = []
        for (const [id, side] of PLAN) {
          const el = document.getElementById(id)
          if (el) secs.push({ top: el.getBoundingClientRect().top, side })
        }
        if (!secs.length) return { u: 0, pulse: 0 }
        let u: number = secs[0].side, pulse = 0
        for (let i = 0; i < secs.length - 1; i++) {
          const t = smooth(0, 1, (H * 0.85 - secs[i + 1].top) / (H * 0.5)) // next section top travels 85% -> 35% of viewport
          if (t <= 0) break
          u = u + (secs[i + 1].side - u) * t
          if (secs[i].side !== secs[i + 1].side) pulse = Math.max(pulse, Math.sin(Math.PI * t))
        }
        return { u, pulse }
      }

      let u = 0, spin = 0, idle = 0.6, pulse = 0, last = performance.now(), raf = 0
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        if (document.hidden) { last = now; return }
        const dt = Math.min(0.05, (now - last) / 1000); last = now
        const tg = target()
        const k = 1 - Math.exp(-dt * 6)
        const du = tg.u - u
        u += du * k; pulse += (tg.pulse - pulse) * k
        const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
        const spinT = (window.scrollY / maxS) * Math.PI * 8
        const dSpin = (spinT - spin) * k
        spin += dSpin
        const moving = Math.abs(du) > 0.0005 || Math.abs(dSpin) > 0.0005 || Math.abs(tg.pulse - pulse) > 0.001
        if (!reduced) idle += dt * 0.28

        const w = window.innerWidth, h = window.innerHeight
        // Hidden on the hero; fades in as About arrives and stays to the bottom of the page.
        const about = document.getElementById('about')
        const show = about ? smooth(h * 0.1, h * 0.55, h - about.getBoundingClientRect().top) : 0
        host.style.opacity = show.toFixed(3)
        if (show === 0) return
        const gutter = w < 768 ? 6 : Math.max(12, w * 0.015)
        const x = gutter + (w - size - gutter * 2) * u
        let y = h * 0.6 - size / 2
        if (w < 768) { // keep clear of content on phones: mid-gap in the hero, bottom corner after it
          const hy = Math.min(1, window.scrollY / (h * 0.5))
          y = (h * 0.47 - size / 2) * (1 - hy) + (h - size - 58) * hy
        }
        host.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`

        if (reduced) { // static pose, position only
          cube.rotation.set(0.5, 0.7 + spin * 0.15, 0)
          if (moving || needsRender) { renderer.render(scene, camera); needsRender = false }
          return
        }
        cube.rotation.y = spin + idle
        cube.rotation.x = 0.45 + Math.sin(now / 2600) * 0.14 + pulse * 0.45
        cube.position.y = Math.sin(now / 1500) * 0.07
        cube.position.z = pulse * 0.3
        cube.scale.setScalar(1 + pulse * 0.1)
        renderer.render(scene, camera)
      }

      resize()
      window.addEventListener('resize', resize)
      raf = requestAnimationFrame(frame)

      teardown = () => {
        cancelAnimationFrame(raf)
        window.removeEventListener('resize', resize)
        boxGeo.dispose(); mats.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose())
        disposables.forEach((d) => d.dispose())
        envTex?.dispose(); pmrem?.dispose()
        renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove()
      }
    })()

    return () => { disposed = true; teardown() }
  }, [])

  return <div ref={hostRef} className="tech-cube" aria-hidden="true" />
}
