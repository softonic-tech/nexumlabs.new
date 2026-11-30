/** Shared easing + variants for Framer Motion (home / marketing). */
export const EASE_SMOOTH = [0.22, 1, 0.36, 1]

export const fadeUpHidden = { opacity: 0, y: 28 }

export const fadeUpVisible = (delay = 0) => ({
  opacity: 1,
  y: 0,
  transition: { duration: 0.62, ease: EASE_SMOOTH, delay },
})

export const fadeUpVariants = {
  hidden: fadeUpHidden,
  visible: fadeUpVisible,
}

export const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08, delayChildren: 0.06 },
  },
}

export const staggerItem = {
  hidden: fadeUpHidden,
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: EASE_SMOOTH },
  },
}

export const defaultViewport = {
  once: true,
  amount: 0.2,
  margin: '-48px 0px -64px 0px',
}

export function productCardDelay(index) {
  return Math.min(index * 0.05, 0.35)
}