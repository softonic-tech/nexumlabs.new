import { motion, useReducedMotion } from 'framer-motion'
import { EASE_SMOOTH } from '../lib/motion-presets'
import { useT } from '../i18n/LocaleContext'

const logo = '/assets/logo.png'

const heroStagger = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.14 },
  },
}

const heroLine = {
  hidden: { opacity: 0, y: 32 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.72, ease: EASE_SMOOTH },
  },
}

function titleLines(t) {
  const lines = t('home.bannerTitleLines')
  return Array.isArray(lines) && lines.length ? lines : [t('home.bannerTitle')]
}

function CatalogCtaIcon() {
  return (
    <span className="hero-cta-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9.5 12 15.5 18 9.5" />
      </svg>
    </span>
  )
}

function HeroLockup({ t }) {
  return (
    <>
      <h1 id="home-banner-title">
        {titleLines(t).map((line) => (
          <span key={line}>{line}</span>
        ))}
      </h1>
      <div className="hero-rule" aria-hidden="true">
        <span />
        <i />
        <span />
      </div>
      <p className="hero-description">{t('home.bannerLede')}</p>
      <p className="hero-strong">{t('home.bannerStrong')}</p>
    </>
  )
}

export default function HomeHero() {
  const t = useT()
  const reduceMotion = useReducedMotion()

  return (
    <section
      className="scroll-story scroll-story--home"
      id="home"
      aria-labelledby="home-banner-title"
      data-testid="home-banner"
    >
      <div className="film-stage">
        <div className="scene scene-tiger">
          <picture>
            <source media="(max-width: 768px)" srcSet="/assets/hero-banner-mobile.jpg" />
            {reduceMotion ? (
              <img
                className="tiger-visual"
                src="/assets/hero-banner.jpg"
                alt={t('home.bannerImageAlt')}
                width="1672"
                height="941"
                fetchPriority="high"
              />
            ) : (
              <motion.img
                className="tiger-visual"
                src="/assets/hero-banner.jpg"
                alt={t('home.bannerImageAlt')}
                width="1672"
                height="941"
                fetchPriority="high"
                initial={{ scale: 1.04, opacity: 0.94 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 1.1, ease: EASE_SMOOTH }}
              />
            )}
          </picture>
          <div className="image-shade" aria-hidden="true" />
          {reduceMotion ? (
            <div className="hero-copy">
              <HeroLockup t={t} />
              <a className="button" href="#catalogue">
                {t('home.ctaCatalog')}
                <CatalogCtaIcon />
              </a>
            </div>
          ) : (
            <motion.div className="hero-copy" variants={heroStagger} initial="hidden" animate="show">
              <motion.div variants={heroLine}>
                <HeroLockup t={t} />
              </motion.div>
              <motion.a className="button" href="#catalogue" variants={heroLine}>
                {t('home.ctaCatalog')}
                <CatalogCtaIcon />
              </motion.a>
            </motion.div>
          )}
          {!reduceMotion ? (
            <motion.div
              className="signature signature--nexum"
              aria-hidden="true"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.55, ease: EASE_SMOOTH }}
            >
              <span className="brand-emblem">
                <img src={logo} width="72" height="72" alt="" decoding="async" />
              </span>
            </motion.div>
          ) : (
            <div className="signature signature--nexum" aria-hidden="true">
              <span className="brand-emblem">
                <img src={logo} width="72" height="72" alt="" decoding="async" />
              </span>
            </div>
          )}
        </div>
        <div className="film-progress" aria-hidden="true">
          <span />
        </div>
      </div>
    </section>
  )
}