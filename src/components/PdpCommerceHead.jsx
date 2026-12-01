import { Link } from 'react-router-dom'
import { FileText } from 'lucide-react'
import StarRating from './StarRating'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'

export default function PdpCommerceHead({
  compound,
  categoryLabel,
  showCategory = false,
  reviewSummary,
  lowStock,
  inStock,
  hasCoa,
  coaHref,
  strength,
  researchGradeLabel,
}) {
  const t = useT()
  const ts = (key, fallback) => tDefault(t, key, fallback)
  const stockLabel = lowStock
    ? t('shop.lowStock')
    : inStock
      ? t('shop.inStock')
      : t('shop.outOfStock')

  return (
    <header className="pdp-commerce-head">
      {showCategory && categoryLabel ? (
        <p className="pdp-panel__cat pc-cat">{categoryLabel}</p>
      ) : null}
      <p className="pdp-commerce-head__ruo">{ts('shop.researchUseOnly', 'Research use only')}</p>
      <div className="pdp-commerce-head__title-row">
        <h1 className="pdp-panel__title">{compound}</h1>
        {reviewSummary ? (
          <a
            className="pdp-commerce-head__rating"
            href="#product-reviews"
            aria-label={ts('shop.reviews.readLink', 'Read reviews')}
          >
            <StarRating
              value={reviewSummary.avg}
              count={reviewSummary.count}
              size="sm"
              showValue={false}
            />
          </a>
        ) : null}
      </div>
      <div className="pdp-commerce-head__status">
        <span
          className={`pdp-commerce-head__stock pc-stock-inline${inStock && !lowStock ? ' in' : ' out'}`}
        >
          <span className="pc-stock-dot-sm" aria-hidden="true" />
          {stockLabel}
        </span>
        {hasCoa ? (
          <Link className="pdp-commerce-head__coa" to={coaHref}>
            <FileText size={12} strokeWidth={2.25} aria-hidden="true" />
            {ts('shop.viewCoaShort', 'View COA')}
          </Link>
        ) : null}
      </div>
      {strength || researchGradeLabel ? (
        <p className="pdp-panel__ref">
          {strength ? <span>{strength}</span> : null}
          {strength && researchGradeLabel ? (
            <span className="pdp-panel__dot" aria-hidden="true">
              ·
            </span>
          ) : null}
          {researchGradeLabel ? <span>{researchGradeLabel}</span> : null}
        </p>
      ) : null}
    </header>
  )
}