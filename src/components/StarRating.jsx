/**
 * @param {{ value?: number, count?: number, size?: 'sm' | 'md', showValue?: boolean, className?: string }} props
 */
export default function StarRating({
  value = 0,
  count,
  size = 'md',
  showValue = true,
  className = '',
}) {
  const avg = Math.min(5, Math.max(0, Number(value) || 0))
  const filled = avg >= 4.75 ? 5 : Math.max(1, Math.round(avg))
  const label =
    count != null && count > 0
      ? `${avg} out of 5 stars, ${count} reviews`
      : `${avg} out of 5 stars`

  return (
    <div
      className={`star-rating star-rating--${size}${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={label}
    >
      <span className="star-rating__stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`star-rating__star${i <= filled ? ' is-on' : ''}`}>
            ★
          </span>
        ))}
      </span>
      {showValue ? (
        <span className="star-rating__value">{avg.toFixed(1)}</span>
      ) : null}
      {count != null && count > 0 ? (
        <span className="star-rating__count">({count})</span>
      ) : null}
    </div>
  )
}