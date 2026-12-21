import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2, Send, TriangleAlert } from 'lucide-react'
import SectionHead from './SectionHead'
import SocialLinks from './SocialLinks'
import Reveal from './Reveal'
import { useMagnetic } from '../hooks/useMagnetic'
import { prefersReducedMotion } from '../lib/gpu'

const ACCESS_KEY = (import.meta.env.VITE_WEB3FORMS_KEY ?? '').trim()
const MIN_FILL_MS = 2500
const MAX_LINKS = 3
type Fields = 'name' | 'email' | 'subject' | 'message'
type Status = 'idle' | 'loading' | 'success' | 'error'

function validate(v: Record<Fields, string>) {
  const e: Partial<Record<Fields, string>> = {}
  if (v.name.trim().length < 2) e.name = 'Please enter your name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Enter a valid email address.'
  if (v.subject.trim().length < 3) e.subject = 'Add a short subject.'
  if (v.message.trim().length < 10) e.message = 'Message should be at least 10 characters.'
  return e
}

/** The form starts small and tilted, then grows to full size (and glows) as you scroll down to it. */
function useGrowOnScroll() {
  const section = useRef<HTMLElement>(null)
  const slot = useRef<HTMLDivElement>(null)   // untransformed, used for measuring
  const scaler = useRef<HTMLDivElement>(null) // receives the transform
  useEffect(() => {
    const sec = section.current, slot_ = slot.current, el = scaler.current
    if (!sec || !slot_ || !el) return
    const reduced = prefersReducedMotion()
    let pinned = false, raf = 0
    const apply = (p: number) => {
      const e = p * p * (3 - 2 * p)
      const lo = pinned ? 0.72 : 0.8, hi = pinned ? 1.08 : 1
      el.style.setProperty('--g', e.toFixed(3))
      el.style.transform = reduced ? '' : `perspective(1400px) translate3d(0,${((1 - e) * 46).toFixed(1)}px,0) rotateX(${((1 - e) * 16).toFixed(2)}deg) scale(${(lo + (hi - lo) * e).toFixed(3)})`
      el.style.opacity = reduced ? '' : String((0.35 + 0.65 * Math.min(1, e * 1.6)).toFixed(3))
    }
    const update = () => {
      raf = 0
      const vh = window.innerHeight
      if (pinned) {
        const span = Math.max(1, sec.offsetHeight - vh)
        apply(Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / span)))
      } else {
        const top = slot_.getBoundingClientRect().top
        apply(Math.min(1, Math.max(0, (vh * 0.95 - top) / (vh * 0.55))))
      }
    }
    const request = () => { if (!raf) raf = requestAnimationFrame(update) }
    const measure = () => {
      pinned = !reduced && window.innerWidth >= 1000 && window.innerHeight >= 760
      sec.classList.toggle('ct-pin', pinned)
      sec.style.height = pinned ? `${Math.round(window.innerHeight * 1.9)}px` : ''
      update()
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', request, { passive: true })
    const t = setTimeout(measure, 600)
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', request); clearTimeout(t); cancelAnimationFrame(raf); sec.style.height = ''; el.style.transform = ''; el.style.opacity = '' }
  }, [])
  return { section, slot, scaler }
}

export default function Contact() {
  const { section, slot, scaler } = useGrowOnScroll()
  const started = useRef(Date.now())
  const btn = useMagnetic<HTMLButtonElement>(0.2)
  const [vals, setVals] = useState<Record<Fields, string>>({ name: '', email: '', subject: '', message: '' })
  const [errs, setErrs] = useState<Partial<Record<Fields, string>>>({})
  const [status, setStatus] = useState<Status>('idle')
  const [serverMsg, setServerMsg] = useState('')
  const [honey, setHoney] = useState('')

  const set = (k: Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setVals((v) => ({ ...v, [k]: e.target.value }))
    if (errs[k]) setErrs((x) => ({ ...x, [k]: undefined }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const found = validate(vals)
    setErrs(found)
    if (Object.keys(found).length) return
    setStatus('loading'); setServerMsg('')
    // Bots fill the hidden field, submit instantly or stuff links: pretend success, send nothing.
    const links = (vals.message.match(/https?:\/\//gi) ?? []).length
    if (honey || Date.now() - started.current < MIN_FILL_MS || links > MAX_LINKS) {
      setStatus('success'); setVals({ name: '', email: '', subject: '', message: '' }); return
    }
    if (!ACCESS_KEY) {
      setServerMsg('Messaging is not configured yet. Please email directly.')
      setStatus('error'); return
    }
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          name: vals.name.trim(),
          email: vals.email.trim(),
          subject: `[Portfolio] ${vals.subject.trim()}`.replace(/[\r\n]/g, ' '),
          message: vals.message.trim(),
          from_name: 'Portfolio Contact',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) { setStatus('success'); setVals({ name: '', email: '', subject: '', message: '' }); return }
      setServerMsg(data.message ?? 'Something went wrong. Please try again.')
      setStatus('error')
    } catch {
      setServerMsg('Could not reach the server. Check your connection and try again.')
      setStatus('error')
    }
  }

  const field = (k: Fields, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={`field ${errs[k] ? 'has-error' : ''}`}>
      <label htmlFor={`c-${k}`}>{label}</label>
      {k === 'message'
        ? <textarea id="c-message" rows={5} maxLength={4000} value={vals.message} onChange={set('message')} aria-invalid={!!errs.message} aria-describedby={errs.message ? 'e-message' : undefined} />
        : <input id={`c-${k}`} value={vals[k]} onChange={set(k)} maxLength={120} aria-invalid={!!errs[k]} aria-describedby={errs[k] ? `e-${k}` : undefined} {...props} />}
      {errs[k] && <p className="err" id={`e-${k}`}>{errs[k]}</p>}
    </div>
  )

  return (
    <section id="contact" ref={section} className="section ct" aria-labelledby="contact-title">
      <div className="ct-sticky">
      <div className="wrap contact-grid">
        <div>
          <SectionHead id="contact" title="Let's build something." label="Contact" index="06" />
          <Reveal>
            <p className="lead">Have an idea, an opportunity, or an interesting problem to solve? Let&rsquo;s connect.</p>
            <SocialLinks className="contact-social" />
          </Reveal>
        </div>
        <div ref={slot} className="ct-slot"><div ref={scaler} className="ct-scale">
        <Reveal delay={0.1}>
          <form className="form" onSubmit={submit} noValidate>
            {field('name', 'Name', { autoComplete: 'name' })}
            {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
            {field('subject', 'Subject')}
            {field('message', 'Message')}
            <div className="hp" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} /></label></div>
            <button ref={btn} className="btn btn-primary" type="submit" disabled={status === 'loading'} data-cursor>
              {status === 'loading' ? <><Loader2 size={16} className="spin" aria-hidden /> Sending…</> : <><Send size={16} aria-hidden /> Send message</>}
            </button>
            <div role="status" aria-live="polite" className="form-status">
              {status === 'success' && <p className="ok"><CheckCircle2 size={16} aria-hidden /> Message sent. Thank you — I&rsquo;ll get back to you soon.</p>}
              {status === 'error' && <p className="bad"><TriangleAlert size={16} aria-hidden /> {serverMsg}</p>}
            </div>
          </form>
        </Reveal>
        </div></div>
      </div>
      </div>
    </section>
  )
}
