import { skillGroups } from '../data/portfolio'

const pick = ['programming', 'frontend', 'backend', 'database', 'tools']
const words = skillGroups.filter((g) => pick.includes(g.id)).flatMap((g) => [...g.items])

function Row({ reverse }: { reverse?: boolean }) {
  const list = reverse ? [...words].reverse() : words
  return (
    <div className={`marquee-row ${reverse ? 'is-reverse' : ''}`}>
      {[0, 1].map((k) => (
        <ul key={k} className="marquee-set" aria-hidden={k === 1 ? true : undefined}>
          {list.map((w) => <li key={w}><span>{w}</span><i aria-hidden>✦</i></li>)}
        </ul>
      ))}
    </div>
  )
}

/** Endless two-way ticker of the stack, always running. */
export default function TechMarquee() {
  return (
    <div className="marquee" role="presentation">
      <Row />
      <Row reverse />
    </div>
  )
}
