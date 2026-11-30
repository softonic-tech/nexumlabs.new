import { motion, useReducedMotion } from 'framer-motion'
import { defaultViewport, staggerContainer, staggerItem } from '../../lib/motion-presets'

export function Stagger({ children, className, as: Tag = 'div', viewport = defaultViewport, ...rest }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) {
    const Plain = Tag
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    )
  }

  const MotionTag = motion[Tag] ?? motion.div

  return (
    <MotionTag
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={viewport}
      variants={staggerContainer}
      {...rest}
    >
      {children}
    </MotionTag>
  )
}

export function StaggerItem({ children, className, as: Tag = 'div', ...rest }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) {
    const Plain = Tag
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    )
  }

  const MotionTag = motion[Tag] ?? motion.div

  return (
    <MotionTag className={className} variants={staggerItem} {...rest}>
      {children}
    </MotionTag>
  )
}