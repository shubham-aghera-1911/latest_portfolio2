import { useRef } from 'react'
import { Code2, Database, Layout, Server, Sparkles, Wrench } from 'lucide-react'
import { skillGroups } from '../data/portfolio'
import { isCoarsePointer, prefersReducedMotion } from '../lib/gpu'
import SectionHead from './SectionHead'
import { useSlider } from '../hooks/useSlider'

const icons = { code: Code2, layout: Layout, server: Server, database: Database, wrench: Wrench, sparkles: Sparkles }

function Group({ g }: { g: (typeof skillGroups)[number] }) {
  const ref = useRef<HTMLElement>(null)
  const Icon = icons[g.icon]
  const move = (e: React.PointerEvent) => {
    const el = ref.current
    if (!el || isCoarsePointer() || prefersReducedMotion()) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--ry', `${x * 8}deg`); el.style.setProperty('--rx', `${-y * 8}deg`)
    el.style.setProperty('--mx', `${(x + 0.5) * 100}%`); el.style.setProperty('--my', `${(y + 0.5) * 100}%`)
  }
  const leave = () => { ref.current?.style.setProperty('--ry', '0deg'); ref.current?.style.setProperty('--rx', '0deg') }
  return (
    <article ref={ref} className="skill-group" onPointerMove={move} onPointerLeave={leave}>
      <div className="skill-icon"><Icon size={20} aria-hidden /></div>
      <h3>{g.title}</h3>
      <p className="skill-blurb">{g.blurb}</p>
      <ul>{g.items.map((s, i) => <li key={s} tabIndex={0} style={{ ['--k' as string]: i }}>{s}</li>)}</ul>
    </article>
  )
}

export default function Skills() {
  const { section, track, bar } = useSlider('h', 'h')
  return (
    <section id="skills" ref={section} className="section hs hs-skills" data-mode="swipe" aria-labelledby="skills-title">
      <div className="hs-sticky">
        <div className="wrap"><SectionHead id="skills" title="My toolkit." label="Skills" index="02" /></div>
        <div className="hs-viewport">
          <div ref={track} className="hs-track">
            {skillGroups.map((g) => <div key={g.id} className="hs-item"><Group g={g} /></div>)}
          </div>
        </div>
        <div className="hs-progress" aria-hidden="true"><span>Keep scrolling</span><div><i ref={bar} /></div></div>
      </div>
    </section>
  )
}
