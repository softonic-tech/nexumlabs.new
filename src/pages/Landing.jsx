import { useMemo } from 'react'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useLocale, useT } from '../i18n/LocaleContext'

const CATEGORY_HREFS = {
  cognitive: '/#semax',
  glp: '/#tirzepatide',
  supplies: '/#bac-water',
  longevity: '/#mots-c',
  recovery: '/#bpc-157',
  stacks: '/bundles',
  skincare: '/#ghk-cu',
  coa: '/coa',
}

export default function Landing() {
  const t = useT()
  const { locale } = useLocale()

  useDocumentMeta({
    title: t('meta.title'),
    description: t('meta.description'),
    bodyClass: 'page-home',
  })

  const trustItems = useMemo(() => {
    const items = t('landing.trustStrip')
    return Array.isArray(items) ? items : []
  }, [t, locale])

  const categories = useMemo(() => {
    const items = t('landing.categories')
    if (!Array.isArray(items)) return []
    return items.map((item) => ({
      ...item,
      href: CATEGORY_HREFS[item.key] ?? '/',
    }))
  }, [t, locale])

  return (
    <>
      <a href="#categories" className="skip">
        {t('landing.skipCategories')}
      </a>
      <main>
        <section className="scroll-story" id="home" aria-label={t('landing.filmAria')}>
          <div className="film-stage">
            <div className="scene scene-tiger">
              <picture>
                <source media="(max-width: 768px)" srcSet="/assets/hero-banner-mobile.jpg" />
                <img
                  className="tiger-visual"
                  src="/assets/hero-banner.jpg"
                  alt={t('home.trustLabel')}
                  width="1672"
                  height="941"
                  fetchPriority="high"
                />
              </picture>
              <div className="image-shade" />
              <div className="hero-copy">
                <p className="eyebrow">
                  <span /> {t('landing.heroEyebrow')}
                </p>
                <h1>
                  {t('landing.heroTitle')}
                  <br />
                  <em>{t('landing.heroTitleEm')}</em>
                </h1>
                <p className="hero-description">{t('landing.heroDescription')}</p>
                <a className="button" href="/">
                  {t('landing.heroCta')} <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <div className="film-progress" aria-hidden="true">
              <span />
            </div>
          </div>
        </section>

        <div className="home-body">
          <section className="trust-strip" aria-label={t('home.trustLabel')}>
            <div className="trust-track">
              {trustItems.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </section>

          <section className="capabilities section-wrap" aria-label={t('home.trustLabel')}>
            <ul className="capability-row">
              <li>
                <span className="cap-icon" aria-hidden="true">EU</span>
                <span>{t('landing.capabilities.eu')}</span>
              </li>
              <li>
                <span className="cap-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 7h13l5 5v5H3V7Z" /></svg>
                </span>
                <span>{t('landing.capabilities.dispatch')}</span>
              </li>
              <li>
                <span className="cap-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                </span>
                <span>{t('landing.capabilities.secure')}</span>
              </li>
              <li>
                <span className="cap-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M7 3h7l5 5v13H7V3Z" /></svg>
                </span>
                <span>{t('landing.capabilities.batch')}</span>
              </li>
              <li>
                <span className="cap-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 19c2-4 5-6 8-6s6 2 8 6" /><circle cx="12" cy="8" r="3.5" /></svg>
                </span>
                <span>{t('landing.capabilities.support')}</span>
              </li>
              <li>
                <span className="cap-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M12 3 14.5 8.5 20.5 9.3 16 13.4 17.2 19.4 12 16.6 6.8 19.4 8 13.4 3.5 9.3 9.5 8.5 12 3Z" /></svg>
                </span>
                <span>{t('landing.capabilities.packaging')}</span>
              </li>
            </ul>
          </section>

          <section className="categories section-wrap" id="categories" aria-labelledby="categories-title">
            <header className="vx-heading">
              <p className="eyebrow">{t('landing.categoriesEyebrow')}</p>
              <h2 id="categories-title">{t('landing.categoriesTitle')}</h2>
              <p className="vx-lead">{t('landing.categoriesLead')}</p>
              <a className="vx-link" href="/">
                {t('landing.shopAll')} <span aria-hidden="true">→</span>
              </a>
            </header>
            <div className="category-grid">
              {categories.map((cat) => (
                <a key={cat.key} className="category-item" href={cat.href}>
                  <h3 className="category-label">{cat.title}</h3>
                  <p>{cat.body}</p>
                  <span className="category-cta">
                    {cat.key === 'coa' ? t('landing.viewLibrary') : t('landing.explore')}
                  </span>
                </a>
              ))}
            </div>
          </section>

          <section className="research section-wrap" id="research" aria-labelledby="research-title">
            <div className="research-index">
              <span className="eyebrow">{t('landing.researchNotice')}</span>
            </div>
            <div>
              <h2 id="research-title">
                {t('landing.researchTitle')}
                <br />
                <span className="accent">{t('landing.researchTitleAccent')}</span>
              </h2>
              <p>{t('landing.researchBody')}</p>
            </div>
          </section>
        </div>
      </main>
    </>
  )
}