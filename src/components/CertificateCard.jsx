import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useLocale, useT } from '../i18n/LocaleContext'
import { verificationSite } from '../lib/coa'

const COA_ICON = (name) => `/assets/coa/icons/${name}.svg`

function CoaIcon({ name, className = 'coa-card__icon' }) {
  return (
    <span className={className} aria-hidden="true">
      <img src={COA_ICON(name)} alt="" width="16" height="16" decoding="async" />
    </span>
  )
}

function formatPurity(value, locale) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value) + '%'
}

function coaDownloadHref(certificate) {
  const base = certificate.downloadUrl || certificate.fileUrl
  if (!base) return ''
  if (
    certificate.source === 'nexum' ||
    /\/v1\/certificates\/[^/]+\/file/.test(base)
  ) {
    const sep = base.includes('?') ? '&' : '?'
    return `${base}${sep}download=1`
  }
  return base
}

function maskVerificationKey(key) {
  if (!key || typeof key !== 'string') return ''
  const trimmed = key.trim()
  if (trimmed.length <= 12) return trimmed
  return `${trimmed.slice(0, 6)}******${trimmed.slice(-3)}`
}

function CertificateRegisterCard({ certificate, coa, purity, copyKey }) {
  const displayKey = maskVerificationKey(certificate.verificationKey)

  return (
    <article className="coa-register-card">
      {certificate.fileUrl ? (
        <a
          className="coa-register-card__thumb"
          href={certificate.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <CoaIcon name="pdf" className="coa-register-card__thumb-icon" />
          <span className="coa-register-card__thumb-label">PDF</span>
          <span className="sr-only">{coa.viewPdf}</span>
        </a>
      ) : (
        <div className="coa-register-card__thumb" aria-hidden="true">
          <CoaIcon name="pdf" className="coa-register-card__thumb-icon" />
          <span className="coa-register-card__thumb-label">PDF</span>
        </div>
      )}

      <div className="coa-register-card__main">
        <h3 className="coa-register-card__title">{certificate.sample}</h3>

        <dl className="coa-register-card__metrics">
          {certificate.lotCode ? (
            <div className="coa-register-card__metric">
              <dt>{coa.fields.lot}</dt>
              <dd>{certificate.lotCode}</dd>
            </div>
          ) : null}
          {certificate.laboratory ? (
            <div className="coa-register-card__metric">
              <dt>{coa.fields.laboratory}</dt>
              <dd>{certificate.laboratory}</dd>
            </div>
          ) : null}
          {certificate.verificationKey ? (
            <div className="coa-register-card__metric coa-register-card__metric--key">
              <dt>{coa.fields.verificationKey}</dt>
              <dd>
                <span className="coa-register-card__code" title={certificate.verificationKey}>
                  {displayKey}
                </span>
                <button
                  type="button"
                  className="coa-register-card__copy"
                  onClick={copyKey}
                  aria-label={coa.copyKey}
                >
                  <CoaIcon name="copy" />
                </button>
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="coa-register-card__actions">
          {certificate.fileUrl ? (
            <a
              className="button coa-register-card__view"
              href={certificate.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {coa.viewPdf}
            </a>
          ) : null}
          {certificate.verificationUrl ? (
            <a
              className="coa-register-card__verify"
              href={certificate.verificationUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {coa.verifyWithLab}
              <CoaIcon name="external-link" />
            </a>
          ) : null}
        </div>
      </div>

      {purity ? (
        <div className="coa-register-card__purity">
          <span className="coa-register-card__purity-value">{purity}</span>
          <span className="coa-register-card__purity-label">{coa.fields.purity}</span>
        </div>
      ) : (
        <div className="coa-register-card__purity coa-register-card__purity--empty" aria-hidden="true" />
      )}
    </article>
  )
}

export default function CertificateCard({ certificate, variant = 'row' }) {
  const t = useT()
  const coa = t('coa')
  const { locale } = useLocale()
  const purity = formatPurity(certificate.purityPercent, locale)

  const copyKey = useCallback(async () => {
    const key = certificate.verificationKey
    if (!key || !navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(key)
    } catch {
      /* ignore */
    }
  }, [certificate.verificationKey])

  if (variant === 'register') {
    return (
      <CertificateRegisterCard
        certificate={certificate}
        coa={coa}
        purity={purity}
        copyKey={copyKey}
      />
    )
  }

  const isCompact = variant === 'compact'
  const pdfHref = certificate.fileUrl || certificate.downloadUrl
  const downloadHref = coaDownloadHref(certificate)
  const previewSrc = certificate.previewUrl

  const preview =
    previewSrc ? (
      <div className="coa-preview">
        <img
          src={previewSrc}
          alt=""
          loading="lazy"
          decoding="async"
          width={isCompact ? 900 : 220}
          height={isCompact ? 1273 : 311}
        />
      </div>
    ) : pdfHref ? (
      <div className="coa-preview coa-preview--placeholder">
        <CoaIcon name="pdf" />
        <span className="coa-preview__pdf">PDF</span>
      </div>
    ) : (
      <div className="coa-preview coa-preview--placeholder" aria-hidden="true">
        <CoaIcon name="pdf" />
        <span className="coa-preview__pdf">PDF</span>
      </div>
    )

  const previewLinkClass = isCompact ? 'coa-card__preview' : 'coa-card__preview-link'
  const docInner = pdfHref ? (
    <a
      className={previewLinkClass}
      href={pdfHref}
      target="_blank"
      rel="noopener noreferrer"
    >
      {preview}
      <span className="sr-only">{coa.enlarge}</span>
    </a>
  ) : (
    preview
  )

  const verifyLabel = (coa.verify || 'Verify on {site}').replace(
    '{site}',
    verificationSite(certificate.verificationUrl),
  )

  const actionButtons =
    pdfHref ? (
      <>
        <a className={isCompact ? 'btn btn--primary btn--sm' : 'button button--ghost coa-card__btn'} href={pdfHref} target="_blank" rel="noopener noreferrer">
          {!isCompact ? <CoaIcon name="pdf" /> : null}
          {coa.enlarge}
        </a>
        <a
          className={isCompact ? 'btn btn--ghost btn--sm' : 'button coa-card__btn'}
          href={downloadHref || pdfHref}
          target="_blank"
          rel="noopener noreferrer"
          download={!isCompact ? true : undefined}
        >
          {!isCompact ? <CoaIcon name="pdf" /> : null}
          {coa.download}
        </a>
      </>
    ) : null

  return (
    <article className={`coa-card coa-card--${variant}`}>
      <div className={`coa-card__doc${isCompact ? ' coa-card__doc--compact' : ''}`}>{docInner}</div>

      <div className="coa-card__main">
        <header className="coa-card__head">
          <h3 className="coa-card__title">{certificate.sample}</h3>
          {certificate.productName ? (
            <p className="coa-card__product">
              {coa.productLabel}: {certificate.productName}
            </p>
          ) : null}
        </header>

        {isCompact && purity ? (
          <div className="coa-card__purity coa-card__purity--lead">
            <span className="coa-card__purity-label">{coa.fields.purity}</span>
            <span className="coa-card__purity-value">{purity}</span>
          </div>
        ) : null}

        <dl className="coa-card__facts">
          {certificate.lotCode ? (
            <div className="coa-card__fact">
              <dt>{coa.fields.lot}</dt>
              <dd>{certificate.lotCode}</dd>
            </div>
          ) : null}
          {certificate.laboratory ? (
            <div className="coa-card__fact">
              <dt>{coa.fields.laboratory}</dt>
              <dd>{certificate.laboratory}</dd>
            </div>
          ) : null}
        </dl>

        {(certificate.verificationKey || certificate.verificationUrl) && (
          <div className="coa-card__verify">
            {certificate.verificationKey ? (
              <dl className="coa-card__fact">
                <dt>{coa.fields.verificationKey}</dt>
                {isCompact ? (
                  <dd className="coa-card__code">{certificate.verificationKey}</dd>
                ) : (
                  <dd>
                    <div className="coa-card__code-row">
                      <span className="coa-card__code">{certificate.verificationKey}</span>
                      <button type="button" className="coa-card__copy" onClick={copyKey}>
                        <CoaIcon name="copy" />
                        {coa.copyKey || 'Copy'}
                      </button>
                    </div>
                  </dd>
                )}
              </dl>
            ) : null}
            {certificate.verificationUrl ? (
              <a
                className="coa-card__verify-link"
                href={certificate.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <CoaIcon name="external-link" />
                {verifyLabel}
              </a>
            ) : null}
          </div>
        )}

        {!isCompact ? (
          <div className="coa-card__actions">
            {actionButtons}
            {certificate.productSlug ? (
              <Link className="coa-card__product-link" to={`/products/${certificate.productSlug}`}>
                {(coa.molecule?.buyLink || 'Buy {product}').replace(
                  '{product}',
                  certificate.productName || certificate.sample,
                )}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

      {isCompact && actionButtons ? (
        <div className="coa-card__foot">
          <div className="coa-card__actions">{actionButtons}</div>
        </div>
      ) : !isCompact && purity ? (
        <div className="coa-card__side">
          <div className="coa-card__purity">
            <span className="coa-card__purity-label">{coa.fields.purity}</span>
            <span className="coa-card__purity-value">{purity}</span>
          </div>
        </div>
      ) : null}
    </article>
  )
}