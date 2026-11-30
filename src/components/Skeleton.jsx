function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

/** Base shimmer block */
export function Skeleton({ className, style, width, height, circle = false, ...rest }) {
  return (
    <span
      className={cx('nx-skel', circle && 'nx-skel--circle', className)}
      style={{
        width,
        height,
        ...style,
      }}
      aria-hidden="true"
      {...rest}
    />
  )
}

export function CertificateRegisterSkeleton() {
  return (
    <div className="coa-skel-card" aria-hidden="true">
      <Skeleton className="coa-skel-card__thumb" />
      <div className="coa-skel-card__main">
        <Skeleton className="nx-skel--title" />
        <div className="coa-skel-card__metrics">
          <Skeleton className="nx-skel--line" width="55%" />
          <Skeleton className="nx-skel--line" width="40%" />
          <Skeleton className="nx-skel--line" width="70%" />
        </div>
        <div className="coa-skel-card__actions">
          <Skeleton className="coa-skel-card__btn" />
          <Skeleton className="coa-skel-card__btn" width="120px" />
        </div>
      </div>
      <Skeleton className="coa-skel-card__purity" />
    </div>
  )
}

export function CertificateListSkeleton({ count = 6, label = 'Loading certificates' }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}…</span>
      <ul className="coa-list coa-list--register" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <CertificateRegisterSkeleton />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <article className="product-card pcard pcard-skel" aria-hidden="true">
      <Skeleton className="pcard-skel__media" />
      <div className="pcard-skel__body">
        <Skeleton className="nx-skel--title" width="68%" />
        <Skeleton className="nx-skel--muted" />
        <Skeleton className="pcard-skel__price" />
        <Skeleton className="pcard-skel__cta" />
      </div>
    </article>
  )
}

export function ProductGridSkeleton({ count = 9, label = 'Loading products' }) {
  return (
    <>
      <span className="sr-only">{label}…</span>
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </>
  )
}

export function ProductDetailSkeleton({ label = 'Loading product' }) {
  return (
    <div className="pdp-skel section-wrap" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}…</span>
      <Skeleton className="nx-skel--muted" width="12rem" height="12px" style={{ marginBottom: 18 }} />
      <div className="pdp-skel__grid">
        <Skeleton className="pdp-skel__visual" />
        <div className="pdp-skel__panel">
          <Skeleton className="nx-skel--muted" width="6rem" />
          <Skeleton height="34px" width="70%" style={{ borderRadius: 10 }} />
          <Skeleton className="nx-skel--line" width="40%" />
          <Skeleton className="nx-skel--line" width="55%" />
          <Skeleton className="nx-skel--line" width="90%" />
          <Skeleton className="nx-skel--line" width="80%" />
          <Skeleton className="pdp-skel__cta" />
        </div>
      </div>
    </div>
  )
}

export function AccountPageSkeleton({ label = 'Loading account' }) {
  return (
    <div className="account-skel" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}…</span>
      <Skeleton className="account-skel__banner" />
      <div className="account-skel__tabs">
        <Skeleton className="account-skel__tab" />
        <Skeleton className="account-skel__tab" />
        <Skeleton className="account-skel__tab" />
      </div>
      <Skeleton height="180px" style={{ borderRadius: 18 }} />
    </div>
  )
}

export function AccountOrdersSkeleton({ count = 3, label = 'Loading orders' }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}…</span>
      <ul className="account-orders" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="account-skel-order">
            <div className="account-skel-order__row">
              <Skeleton width="8rem" height="14px" />
              <Skeleton width="4.5rem" height="14px" />
            </div>
            <Skeleton className="nx-skel--line" width="70%" />
            <Skeleton className="nx-skel--line" width="45%" />
            <Skeleton width="7rem" height="12px" />
          </li>
        ))}
      </ul>
    </div>
  )
}
