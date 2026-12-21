import { useEffect, useRef, useState } from 'react'
import { animate, useInView, useReducedMotion } from 'framer-motion'
import { profile } from '../data/portfolio'
import SectionHead from './SectionHead'
import Reveal from './Reveal'

function Counter({ value, suffix }: { value: number | null; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: false, amount: 0.6 })
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (value === null) return
    if (!inView) { setN(0); return } // reset so the count-up replays every time
    if (reduce) return setN(value)
    const c = animate(0, value, { duration: 1.6, ease: 'easeOut', onUpdate: (v) => setN(Math.round(v)) })
    return () => c.stop()
  }, [inView, value, reduce])
  return <span ref={ref}>{value === null ? '—' : `${n}${suffix}`}</span>
}

export default function About() {
  const [imgOk, setImgOk] = useState(true)
  return (
    <section id="about" className="section" aria-labelledby="about-title">
      <div className="wrap about-grid">
        <Reveal className="about-photo">
          <figure className="photo-frame" data-cursor>
            {imgOk ? <img src={profile.photo} alt={profile.photoAlt} loading="lazy" decoding="async" width={800} height={1000} onError={() => setImgOk(false)} />
              : <div className="photo-empty" aria-label="Photo placeholder"><span>{profile.monogram}</span><small>Add public/profile.jpg</small></div>}
            <span className="photo-badge"><i aria-hidden /> {profile.currentRole}</span>
          </figure>
        </Reveal>
        <div className="about-copy">
          <SectionHead id="about" title="Beyond the code." label="About" index="01" />
          <Reveal>{profile.aboutParagraphs.map((p) => <p key={p} className="lead">{p}</p>)}</Reveal>
          <Reveal delay={0.1}>
            <dl className="facts">{profile.facts.map((f) => (<div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>))}</dl>
          </Reveal>
          <Reveal delay={0.15}>
            <ul className="stats">{profile.stats.map((s) => (<li key={s.label}><strong><Counter value={s.value} suffix={s.suffix} /></strong><span>{s.label}</span></li>))}</ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
