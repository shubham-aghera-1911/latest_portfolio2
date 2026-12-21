import { useState } from 'react'
import { exploring } from '../data/portfolio'
import SectionHead from './SectionHead'

export default function CurrentlyExploring() {
  const [, setActive] = useState<number | null>(null)
  return (
    <section id="exploring" className="section exploring" aria-labelledby="exploring-title">
      <div className="explore-orbs" aria-hidden="true"><i /><i /><i /></div>
      <div className="wrap exploring-inner">
        <SectionHead id="exploring" title="Always building." label="Currently exploring" index="05" />
        <ul className="explore-list">
          {exploring.map((t, i) => (
            <li key={t} tabIndex={0} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} data-cursor>{t}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
