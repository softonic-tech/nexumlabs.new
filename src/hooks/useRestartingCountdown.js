import { useEffect, useState } from 'react'

/**
 * A countdown that loops forever in fixed `durationMs` cycles, anchored to
 * the Unix epoch — every visitor sees the same clock and it restarts itself
 * the instant it reaches zero, with no backend or storage needed.
 */
export function useRestartingCountdown(durationMs) {
  const [remainingMs, setRemainingMs] = useState(() => computeRemaining(durationMs))

  useEffect(() => {
    const tick = () => setRemainingMs(computeRemaining(durationMs))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [durationMs])

  const totalSeconds = Math.floor(remainingMs / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return {
    hours,
    minutes,
    seconds,
    hh: String(hours).padStart(2, '0'),
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
  }
}

function computeRemaining(durationMs) {
  const elapsed = Date.now() % durationMs
  return durationMs - elapsed
}
