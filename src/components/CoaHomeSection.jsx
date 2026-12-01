import { Link } from 'react-router-dom'
import CertificateCard from './CertificateCard'
import { usePublishedCertificates } from '../hooks/usePublishedCertificates'
import { useT } from '../i18n/LocaleContext'
import Reveal from './motion/Reveal'

const HOME_LIMIT = 3

const EXPLAINER_ICONS = [
  (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="12" width="3.5" height="8" rx="0.75" fill="currentColor" />
      <rect x="10.25" y="8" width="3.5" height="12" rx="0.75" fill="currentColor" />
      <rect x="15.5" y="5" width="3.5" height="15" rx="0.75" fill="currentColor" />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 19h16"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M6 19V11l3.5 5.5L13 7l2.5 6L19 9v10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M9 4h6l1 3H8l1-3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M8 7h8v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V7Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M10 11h4M10 14.5h4"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  ),
]

function CoaHomeCardSkeleton() {
  return (
    <article className="coa-card coa-card--compact coa-teaser--skeleton" aria-hidden="true">
      <div className="coa-teaser__shimmer coa-teaser__shimmer--coa-preview" aria-hidden="true" />
      <div className="coa-teaser__body coa-teaser__body--compact">
        <div className="coa-teaser__shimmer coa-teaser__shimmer--title" />
        <div className="coa-teaser__shimmer coa-teaser__shimmer--line" />
        <div className="coa-teaser__shimmer coa-teaser__shimmer--purity" />
        <div className="coa-teaser__shimmer coa-teaser__shimmer--line" style={{ width: '88%' }} />
        <div className="coa-teaser__shimmer coa-teaser__shimmer--btn" />
        <div className="coa-teaser__shimmer coa-teaser__shimmer--btn coa-teaser__shimmer--btn-ghost" />
      </div>
    </article>
  )
}

export default function CoaHomeSection() {
  const t = useT()
  const coa = t('coa')
  const home = t('home')
  const eyebrow = home.certificatesEyebrow || coa.eyebrow || 'Quality control and analysis'
  const title = home.certificatesTitle || coa.title
  const lede = home.certificatesLede || coa.heroLede || coa.lede
  const explainers = Array.isArray(home.certificatesExplainer) ? home.certificatesExplainer : []
  const railLabel = home.certificatesRailLabel || coa.title

  const { items, loading, error } = usePublishedCertificates()
  const teaser = items.slice(0, HOME_LIMIT)

  return (
    <section
      className="coa-home section-wrap"
      id="certificates"
      aria-labelledby="home-coa-title"
      data-testid="home-coa"
    >
      <div className="coa-home__ambient" aria-hidden="true" />
      <div className="coa-home__inner">
        <Reveal as="header" className="coa-home__head">
          <p className="coa-home__eyebrow">{eyebrow}</p>
          <h2 id="home-coa-title" className="coa-home__title">
            {title}
          </h2>
          <p className="coa-home__lead">{lede}</p>
        </Reveal>

        {explainers.length > 0 ? (
          <aside className="coa-home__aside" aria-label={eyebrow}>
            <ul className="coa-home__explainer">
              {explainers.map((item, index) => (
                <li key={item.title || index} className="coa-home__explainer-item">
                  <span className="coa-home__explainer-icon">
                    {EXPLAINER_ICONS[index] ?? EXPLAINER_ICONS[0]}
                  </span>
                  <div className="coa-home__explainer-copy">
                    <h3 className="coa-home__explainer-title">{item.title}</h3>
                    <p className="coa-home__explainer-body">{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        ) : null}

        <section
          className="coa-home__rail"
          aria-label={railLabel}
          aria-live="polite"
          aria-busy={loading}
        >
          {loading ? (
            <>
              <span className="sr-only">{t('shop.loading')}</span>
              <ul className="coa-home__grid" aria-hidden="true">
                {Array.from({ length: HOME_LIMIT }, (_, i) => (
                  <li key={i}>
                    <CoaHomeCardSkeleton />
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {error ? <p className="coa-home__empty">{error}</p> : null}

          {!loading && !error && teaser.length === 0 ? (
            <p className="coa-home__empty">
              {coa.empty}{' '}
              <Link to="/coa">{coa.viewAll}</Link>
            </p>
          ) : null}

          {!loading && teaser.length > 0 ? (
            <>
              <ul className="coa-home__grid">
                {teaser.map((certificate) => (
                  <li key={certificate.id}>
                    <CertificateCard certificate={certificate} variant="compact" />
                  </li>
                ))}
              </ul>
              <p className="coa-home__more-wrap">
                <Link className="coa-home__more" to="/coa">
                  {coa.viewAll} →
                </Link>
              </p>
            </>
          ) : null}
        </section>
      </div>
    </section>
  )
}