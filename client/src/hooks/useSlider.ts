import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/gpu'

/**
 * One scroll-driven 3D slider with several layouts, picked from the screen:
 *  h      pinned: cards slide sideways while you scroll down (desktop AND phones)
 *  v      pinned: cards slide up over each other like a deck, previous cards peek behind
 *  stack  cards stick and pile up as you scroll (any height)
 *  swipe  swipeable snapping row
 *  plain  swipeable row, no motion (reduced motion)
 * First and last cards always land in the middle of the screen.
 * Cards get a `data-active` attribute while they are in focus, which CSS uses for replaying entrance animations.
 */
type Mode = 'h' | 'v' | 'stack' | 'swipe' | 'plain'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const vwidth = () => document.documentElement.clientWidth
const PEEK = 46 // height of the strip that stays visible for each covered card in the deck

// Sections currently on screen: the floating cube hides itself while any slider is visible.
const onScreen = new Set<HTMLElement>()
const syncFlag = () => document.documentElement.classList.toggle('hs-active', onScreen.size > 0)

export function useSlider(wide: 'h' | 'v', narrow: 'h' | 'stack' | 'swipe', breakpoint = 861) {
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    const sec = section.current, tr = track.current
    if (!sec || !tr) return
    const vp = tr.parentElement as HTMLElement
    const sticky = sec.querySelector<HTMLElement>('.hs-sticky')!
    const items = Array.from(tr.children) as HTMLElement[]
    let mode: Mode = 'swipe', max = 0, stickyH = 0, raf = 0, mraf = 0

    const clearStyles = () => {
      sec.style.height = ''; tr.style.transform = ''; tr.style.paddingInline = ''; tr.style.removeProperty('--fit')
      items.forEach((i) => { i.style.transform = ''; i.style.opacity = ''; i.style.pointerEvents = ''; i.style.removeProperty('--dim') })
      if (bar.current) bar.current.style.transform = ''
    }
    const centrePad = (width: number) => {
      const w = items[0]?.offsetWidth ?? 0
      tr.style.paddingInline = `${Math.max(0, (width - w) / 2)}px`
    }

    const update = () => {
      raf = 0
      const vh = window.innerHeight
      const r = sec.getBoundingClientRect()
      if (r.top < vh && r.bottom > 0) onScreen.add(sec); else onScreen.delete(sec)
      syncFlag()

      if (mode === 'h') {
        const w = vwidth(), k = w < 700 ? 0.7 : 1
        const p = clamp(-r.top / Math.max(1, sec.offsetHeight - stickyH), 0, 1)
        const shift = p * max
        tr.style.transform = `translate3d(${-shift}px,0,0)`
        if (bar.current) bar.current.style.transform = `scaleX(${p})`
        for (const it of items) {
          const n = clamp((it.offsetLeft + it.offsetWidth / 2 - shift - w / 2) / (w * 0.55), -1.3, 1.3), a = Math.abs(n)
          it.style.transform = `translateZ(${(-a * 170 * k).toFixed(1)}px) rotateY(${(n * 28 * k).toFixed(2)}deg) scale(${(1 - a * 0.05).toFixed(3)})`
          it.style.setProperty('--dim', (Math.min(1, a) * 0.55).toFixed(3))
          it.toggleAttribute('data-active', a < (w < 700 ? 0.9 : 0.5))
        }
      } else if (mode === 'v') {
        const p = clamp(-r.top / Math.max(1, sec.offsetHeight - stickyH), 0, 1)
        const pos = p * (items.length - 1), D = stickyH * 0.72
        if (bar.current) bar.current.style.transform = `scaleX(${p})`
        items.forEach((it, i) => {
          const d = i - pos
          let ty = 0, rx = 0, sc = 1, dim = 0, op = 1
          if (d > 0) { const t = Math.min(d, 1); ty = d * D; rx = t * 12; sc = 1 - t * 0.04; op = d > 1.5 ? 0 : 1 }
          else { const a = Math.min(-d, 3); ty = -a * PEEK; sc = 1 - a * 0.035; dim = Math.min(0.55, a * 0.28); op = a >= 2.4 ? 0 : 1 }
          it.style.transform = `translate3d(0,${ty.toFixed(1)}px,0) rotateX(${rx.toFixed(2)}deg) scale(${sc.toFixed(3)})`
          it.style.setProperty('--dim', dim.toFixed(3)); it.style.opacity = String(op)
          it.style.pointerEvents = Math.abs(d) < 0.5 ? '' : 'none'
          it.toggleAttribute('data-active', Math.abs(d) < 0.5)
        })
      } else if (mode === 'stack') {
        items.forEach((it, i) => {
          const next = items[i + 1]
          const cover = next ? clamp(1 - (next.getBoundingClientRect().top - (76 + i * 12)) / Math.max(1, it.offsetHeight), 0, 1) : 0
          it.style.transform = cover ? `scale(${(1 - cover * 0.06).toFixed(3)})` : ''
          it.style.setProperty('--dim', (cover * 0.55).toFixed(3))
          it.toggleAttribute('data-active', it.getBoundingClientRect().top < vh * 0.72 && cover < 0.5)
        })
      } else if (mode === 'swipe') {
        const cw = vp.clientWidth
        for (const it of items) {
          const n = clamp((it.offsetLeft + it.offsetWidth / 2 - vp.scrollLeft - cw / 2) / (cw * 0.6), -1.3, 1.3), a = Math.abs(n)
          it.style.transform = `perspective(900px) translateZ(${(-a * 60).toFixed(1)}px) rotateY(${(n * 24).toFixed(2)}deg) scale(${(1 - a * 0.06).toFixed(3)})`
          it.style.setProperty('--dim', (Math.min(1, a) * 0.45).toFixed(3))
          it.toggleAttribute('data-active', a < 0.5)
        }
      }
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(update) }

    const measure = () => {
      mraf = 0
      const isWide = vwidth() >= breakpoint && (wide !== 'v' || window.innerHeight >= 640)
      mode = prefersReducedMotion() ? 'plain' : isWide ? wide : narrow
      sec.dataset.mode = mode
      clearStyles()
      items.forEach((it, i) => { it.style.setProperty('--i', String(i)); if (mode === 'plain') it.setAttribute('data-active', '') })
      stickyH = sticky.clientHeight
      if (mode === 'h') {
        centrePad(vwidth())
        max = Math.max(0, tr.scrollWidth - vwidth())
        sec.style.height = `${Math.round(max + stickyH)}px`
      } else if (mode === 'v') {
        sec.style.height = `${Math.round(stickyH + (items.length - 1) * stickyH * 0.8)}px`
        // Shrink the whole deck a little on short screens so the card never runs off the bottom.
        const headBottom = vp.getBoundingClientRect().top - sticky.getBoundingClientRect().top
        const need = tr.offsetHeight + PEEK * 2
        const fit = clamp((stickyH - headBottom - 56) / need, 0.6, 1)
        tr.style.setProperty('--fit', fit.toFixed(3))
      } else if (mode === 'swipe' || mode === 'plain') {
        centrePad(vp.clientWidth)
      }
      update()
      sec.dataset.live = '1'
    }
    const requestMeasure = () => { if (!mraf) mraf = requestAnimationFrame(measure) }

    // Keyboard focus on a card that is off-screen: scroll the page so that card comes to the middle.
    const onFocus = (e: FocusEvent) => {
      if (mode !== 'h' && mode !== 'v') return
      sticky.scrollLeft = 0; sticky.scrollTop = 0
      const idx = items.findIndex((i) => i.contains(e.target as Node))
      if (idx < 0) return
      const span = sec.offsetHeight - stickyH
      const frac = mode === 'h' ? clamp((items[idx].offsetLeft + items[idx].offsetWidth / 2 - vwidth() / 2) / Math.max(1, max), 0, 1) : idx / Math.max(1, items.length - 1)
      window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY + frac * span, behavior: 'auto' })
    }

    measure()
    const ro = new ResizeObserver(requestMeasure)
    ro.observe(tr)
    window.addEventListener('resize', requestMeasure)
    window.addEventListener('scroll', request, { passive: true })
    vp.addEventListener('scroll', request, { passive: true })
    sec.addEventListener('focusin', onFocus)
    document.fonts?.ready.then(requestMeasure)
    const timers = [400, 1500].map((ms) => setTimeout(requestMeasure, ms))
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', requestMeasure)
      window.removeEventListener('scroll', request)
      vp.removeEventListener('scroll', request)
      sec.removeEventListener('focusin', onFocus)
      timers.forEach(clearTimeout)
      cancelAnimationFrame(raf); cancelAnimationFrame(mraf)
      onScreen.delete(sec); syncFlag()
      clearStyles()
    }
  }, [wide, narrow, breakpoint])

  return { section, track, bar }
}
