import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import CoaHomeSection from '../components/CoaHomeSection'
import HomeOfferStack from '../components/HomeOfferStack'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useLocale, useT } from '../i18n/LocaleContext'

const CATEGORY_HREFS = {
  cognitive: '/shop?category=cognitive',
  glp: '/shop?category=glp',
  supplies: '/shop?category=lab',
  longevity: '/shop?category=longevity',
  recovery: '/shop?category=recovery',
  stacks: '/bundles',
  skincare: '/shop?category=skin',
  coa: '/coa',
}

function ShopIcon() {
  return (
    <span className="hero-cta-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    </span>
  )
}

export default function Landing() {
  const t = useT()
  const { locale } = useLocale()

  useDocumentMeta({
    title: t('meta.title'),
    description: t('meta.description'),
    bodyClass: 'page-shop page-landing',
  })

  const categories = useMemo(() => {
    const items = t('landing.categories')
    if (!Array.isArray(items)) return []
    return items.map((item) => ({
      ...item,
      href: CATEGORY_HREFS[item.key] ?? '/shop',
    }))
  }, [t, locale])

  return (
    <>
      <a href="#categories" className="skip">
        {t('landing.skipCategories')}
      </a>
      <main className="landing">
        <section className="scroll-story scroll-story--home" id="home" aria-label={t('landing.filmAria')}>
          <div className="film-stage">
            <div className="scene scene-tiger">
              <picture>
                <source media="(max-width: 768px)" srcSet="/assets/hero-banner-mobile.jpg" />
                <img
                  className="tiger-visual"
                  src="/assets/hero-banner.jpg"
                  alt={t('home.bannerImageAlt')}
                  width="1672"
                  height="941"
                  fetchPriority="high"
                />
              </picture>
              <div className="image-shade" aria-hidden="true" />
              <div className="hero-copy">
                <h1>
                  <span>{t('landing.heroTitle')}</span>
                  <span>{t('landing.heroTitleEm')}</span>
                </h1>
                <div className="hero-rule" aria-hidden="true">
                  <span />
                  <i />
                  <span />
                </div>
                <p className="hero-description">{t('landing.heroDescription')}</p>
                <p className="hero-strong">{t('home.bannerStrong')}</p>
                <div className="landing-hero-actions">
                  <Link className="button" to="/shop">
                    {t('landing.shopAll')}
                    <ShopIcon />
                  </Link>
                  <Link className="button button--ghost" to="/coa">
                    {t('landing.viewLibrary')}
                  </Link>
                </div>
              </div>
            </div>
            <div className="film-progress" aria-hidden="true">
              <span />
            </div>
          </div>
        </section>

        <HomeOfferStack />

        <section className="landing-cats section-wrap" id="categories" aria-labelledby="categories-title">
          <header className="landing-cats__head">
            <p className="landing-cats__eyebrow">{t('landing.categoriesEyebrow')}</p>
            <h2 id="categories-title">{t('landing.categoriesTitle')}</h2>
            <p>{t('landing.categoriesLead')}</p>
            <Link className="landing-cats__all" to="/shop">
              {t('landing.shopAll')}
            </Link>
          </header>
          <div className="landing-cats__grid">
            {categories.map((cat) => (
              <Link key={cat.key} className="landing-cat" to={cat.href}>
                <h3>{cat.title}</h3>
                <p>{cat.body}</p>
                <span>{cat.key === 'coa' ? t('landing.viewLibrary') : t('landing.explore')}</span>
              </Link>
            ))}
          </div>
        </section>

        <CoaHomeSection />

        <section className="landing-close section-wrap" aria-label={t('landing.researchNotice')}>
          <p className="landing-cats__eyebrow">{t('landing.researchNotice')}</p>
          <p>{t('landing.researchBody')}</p>
          <div className="landing-close__actions">
            <Link className="button" to="/shop">
              {t('landing.shopAll')}
            </Link>
            <Link className="button button--line" to="/coa">
              {t('landing.viewLibrary')}
            </Link>
          </div>
        </section>
      </main>
    </>
  )
}
