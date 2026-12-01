import { dashboardStatus } from '../lib/order-status'

/** Dashboard label on desktop, short label on mobile. */
export default function StatusLabel({ status }) {
  const known = dashboardStatus(status)
  if (known.short === known.label) return known.label
  return (
    <>
      <span className="lbl-full">{known.label}</span>
      <span className="lbl-short">{known.short}</span>
    </>
  )
}
