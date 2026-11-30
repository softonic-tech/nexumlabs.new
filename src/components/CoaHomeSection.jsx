import { Link } from 'react-router-dom'
import CertificateCard from './CertificateCard'
import PageIntroHero from './PageIntroHero'
import { CertificateListSkeleton } from './Skeleton'
import { usePublishedCertificates } from '../hooks/usePublishedCertificates'
import { useT } from '../i18n/LocaleContext'
import Reveal from './motion/Reveal'
import { Stagger, StaggerItem } from './motion/Stagger'

const HOME_LIMIT = 6

export default function CoaHomeSection() {
  const t = useT()
  const coa = t('coa')
  const home = t('home')
  const title = home.certificatesTitle || coa.title
  const lede = home.certificatesLede || coa.heroLede || coa.lede

  const { items, loading, error } = usePublishedCertificates()
  const teaser = items.slice(0, HOME_LIMIT)

  return (
    <section className="home-coa-band" aria-labelledby="home-coa-title" data-testid="home-coa">
      <Reveal as="div" className="home-coa-band__intro">
      <PageIntroHero
        className="home-coa-intro"
        variant="coa"
        titleId="home-coa-title"
        eyebrow={coa.eyebrow}
        title={title}
        lead={lede}
        meta={coa.factVerifiable}
        showBreadcrumb={false}
        headingLevel="h2"
        heroSlot={
          <p className="home-band__actions">
            <Link className="button" to="/coa">
              {home.ctaCertificates || coa.viewAll}
            </Link>
          </p>
        }
      />
      </Reveal>

      <section
        className="subpage-body coa-register section-wrap"
        aria-label={home.certificatesRailLabel || coa.title}
        aria-live="polite"
      >
        {loading ? <CertificateListSkeleton count={HOME_LIMIT} label={t('shop.loading')} /> : null}
        {error && <p className="shop-no-results">{error}</p>}
        {!loading && !error && teaser.length === 0 && (
          <p className="coa-page-empty">
            {coa.empty}{' '}
            <Link to="/coa">{coa.viewAll}</Link>
          </p>
        )}
        {!loading && teaser.length > 0 && (
          <>
            <Stagger as="ul" className="coa-list coa-list--register">
              {teaser.map((certificate) => (
                <StaggerItem as="li" key={certificate.id}>
                  <CertificateCard certificate={certificate} variant="register" />
                </StaggerItem>
              ))}
            </Stagger>
            {items.length > teaser.length ? (
              <p className="home-band__more">
                <Link to="/coa">{home.ctaCertificates || coa.viewAll}</Link>
              </p>
            ) : null}
          </>
        )}
      </section>
    </section>
  )
}