import { motion, useReducedMotion } from 'framer-motion'
import { defaultViewport, EASE_SMOOTH, fadeUpHidden } from '../../lib/motion-presets'

/**
 * Scroll-triggered fade-up. Renders a plain element when reduced motion is on.
 */
export default function Reveal({
  children,
  className,
  as: Tag = 'div',
  delay = 0,
  viewport = defaultViewport,
  ...rest
}) {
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
      variants={{
        hidden: fadeUpHidden,
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.62, ease: EASE_SMOOTH, delay },
        },
      }}
      {...rest}
    >
      {children}
    </MotionTag>
  )
}