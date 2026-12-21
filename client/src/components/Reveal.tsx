import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

/** Fades/slides content in every time it enters the screen (scroll down, up and down again: it replays). */
export default function Reveal({ children, delay = 0, className, as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' }) {
  const reduce = useReducedMotion()
  const M = as === 'li' ? motion.li : motion.div
  return (
    <M className={className} initial={reduce ? false : { opacity: 0, y: 36, filter: 'blur(6px)' }} whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: false, amount: 0.2, margin: '0px 0px -6% 0px' }} transition={{ duration: 0.85, delay, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </M>
  )
}
