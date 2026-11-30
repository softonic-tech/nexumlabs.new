import { useT } from '../i18n/LocaleContext'

const logo = '/assets/logo.png'

export default function HomeHero() {
  const t = useT()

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
            <h1 id="home-banner-title">{t('home.bannerTitle')}</h1>
            <p className="hero-description">{t('home.bannerLede')}</p>
            <p className="hero-strong">{t('home.bannerStrong')}</p>
            <a className="button" href="#catalogue">
              {t('home.ctaCatalog')} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="signature signature--nexum" aria-hidden="true">
            <span className="brand-emblem">
              <img src={logo} width="72" height="72" alt="" decoding="async" />
            </span>
          </div>
        </div>
        <div className="film-progress" aria-hidden="true">
          <span />
        </div>
      </div>
    </section>
  )
}