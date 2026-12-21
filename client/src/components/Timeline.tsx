import { useRef } from 'react'
import { motion, useScroll, useSpring } from 'framer-motion'
import { GraduationCap, Hammer, Rocket, Trophy } from 'lucide-react'
import { timeline } from '../data/portfolio'
import SectionHead from './SectionHead'
import Reveal from './Reveal'

const icons = { education: GraduationCap, hackathon: Trophy, project: Hammer, learning: Rocket }

export default function Timeline() {
  const ref = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] })
  const scaleY = useSpring(scrollYProgress, { stiffness: 90, damping: 24 })
  return (
    <section id="experience" className="section" aria-labelledby="experience-title">
      <div className="wrap narrow">
        <SectionHead id="experience" title="The journey so far." label="Experience" index="04" />
        <ol ref={ref} className="timeline">
          <span className="tl-line" aria-hidden><motion.i style={{ scaleY }} /></span>
          {timeline.map((t) => {
            const Icon = icons[t.kind]
            return (
              <Reveal as="li" key={t.id} className="tl-item">
                <span className="tl-dot" aria-hidden><Icon size={14} /></span>
                <time>{t.period}</time>
                <h3>{t.title}</h3>
                {t.place && <p className="tl-place">{t.place}</p>}
                <p>{t.body}</p>
              </Reveal>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
