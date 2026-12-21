import { motion, useReducedMotion } from 'framer-motion'

const ease = [0.16, 1, 0.3, 1] as const
const wordV = { hidden: { y: '115%', rotate: 4 }, show: { y: '0%', rotate: 0, transition: { duration: 0.85, ease } } }

/** Numbered section heading: the rule draws, the words rise out of a mask. Replays on every entry. */
export default function SectionHead({ id, title, label, index }: { id: string; title: string; label: string; index: string }) {
  const reduce = useReducedMotion()
  const words = title.split(' ')
  // The observer watches the (unclipped) header, never the words themselves: clipped words would never count as visible.
  return (
    <motion.header className="section-head" initial={reduce ? 'show' : 'hidden'} whileInView="show" viewport={{ once: false, amount: 0.5 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } }}>
      <div className="sh-meta">
        <span className="sh-num">{index}</span>
        <motion.span className="sh-rule" aria-hidden variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.9, ease } } }} />
        <span className="sh-label">{label}</span>
      </div>
      <h2 id={`${id}-title`} className="display" aria-label={title}>
        {words.map((w, i) => (
          <span key={i} className="word-mask" aria-hidden>
            <motion.span className="word" variants={wordV}>{w}</motion.span>
          </span>
        ))}
      </h2>
    </motion.header>
  )
}
