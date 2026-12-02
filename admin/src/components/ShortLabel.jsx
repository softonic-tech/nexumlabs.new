/** Full label on desktop, short label on phones (see .lbl-full / .lbl-short). */
export default function ShortLabel({ full, short }) {
  return (
    <>
      <span className="lbl-full">{full}</span>
      <span className="lbl-short">{short}</span>
    </>
  )
}
