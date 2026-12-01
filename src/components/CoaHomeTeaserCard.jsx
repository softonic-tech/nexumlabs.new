import { Link } from 'react-router-dom'
import { useLocale, useT } from '../i18n/LocaleContext'
import { verificationSite } from '../lib/coa'

function formatPurity(value, locale) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value) + '%'
}

export default function CoaHomeTeaserCard({ certificate }) {
  const t = useT()
  const coa = t('coa')
  const { locale } = useLocale()
  const purity = formatPurity(certificate.purityPercent, locale)
  const verifyLabel = (coa.verify || 'Verify on {site}').replace(
    '{site}',
    verificationSite(certificate.verificationUrl),
  )
  const productQuery = certificate.productSlug
    ? `/coa?product=${encodeURIComponent(certificate.productSlug)}`
    : '/coa'

  const previewInner = certificate.previewUrl ? (
    <img
      src={certificate.previewUrl}
      alt=""
      loading="lazy"
      decoding="async"
      width={360}
      height={480}
    />
  ) : (
    <span className="coa-teaser__doc-fallback" aria-hidden="true">
      PDF
    </span>
  )

  const purityBadge = purity ? (
    <span className="coa-teaser__purity">
      <span className="coa-teaser__purity-k">{coa.fields.purity}</span>
      <span className="coa-teaser__purity-v">{purity}</span>
    </span>
  ) : null

  const pdfHref = certificate.fileUrl || certificate.downloadUrl

  const doc =
    pdfHref ? (
      <a
        className="coa-teaser__doc"
        href={pdfHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={coa.enlarge}
      >
        {previewInner}
        {purityBadge}
      </a>
    ) : (
      <Link className="coa-teaser__doc" to={productQuery} aria-label={coa.viewAll}>
        {previewInner}
        {purityBadge}
      </Link>
    )

  return (
    <article className="coa-teaser">
      {doc}

      <div className="coa-teaser__body">
        <h3 className="coa-teaser__title">
          <Link to={productQuery}>{certificate.sample}</Link>
        </h3>
        {certificate.lotCode ? (
          <p className="coa-teaser__lot">
            <span className="coa-teaser__lot-k">{coa.fields.lot}</span>
            <span className="coa-teaser__lot-v">{certificate.lotCode}</span>
          </p>
        ) : null}
        {certificate.laboratory ? (
          <p className="coa-teaser__lab">{certificate.laboratory}</p>
        ) : null}
        {certificate.verificationUrl ? (
          <a
            className="coa-teaser__verify"
            href={certificate.verificationUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {verifyLabel}
            <span aria-hidden="true"> ↗</span>
          </a>
        ) : null}
      </div>
    </article>
  )
}