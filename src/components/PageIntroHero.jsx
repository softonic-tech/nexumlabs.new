import { Link } from 'react-router-dom'
import { useT } from '../i18n/LocaleContext'

const INTRO_HERO_IMAGE = {
  coa: '/assets/coa/certificate-hero.webp',
  bundles: '/assets/shop/bundles-hero.png',
  listing: '/assets/shop/products-hero.png',
}

export default function PageIntroHero({
  variant = 'coa',
  titleId = 'page-intro-title',
  title,
  eyebrow,
  lead,
  fact,
  meta,
  filterSlot = null,
  heroSlot = null,
  children,
  className = '',
  showBreadcrumb = true,
  headingLevel = 'h1',
}) {
  const t = useT()

  const coaGuideHero = variant === 'coa'
  const catalogIntroHero = variant === 'bundles' || variant === 'listing'
  const heroImage = INTRO_HERO_IMAGE[variant]
  const TitleTag = headingLevel === 'h2' ? 'h2' : 'h1'

  return (
    <section
      className={`page-intro-hero page-intro-hero--${variant}${coaGuideHero ? ' coa-hero' : ''}${catalogIntroHero ? ' catalog-intro-hero' : ''}${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
    >
      <div className="page-intro-hero__ambient" aria-hidden="true" />
      <div
        className={`page-intro-hero__shell section-wrap${showBreadcrumb ? '' : ' page-intro-hero__shell--no-crumb'}`}
      >
        {showBreadcrumb ? (
          <nav className="page-intro-hero__crumb" aria-label="Breadcrumb">
            <Link to="/">{t('shop.breadcrumbHome')}</Link>
            <span className="page-intro-hero__crumb-sep" aria-hidden="true">
              /
            </span>
            <span aria-current="page">{title}</span>
          </nav>
        ) : null}

        <div className="page-intro-hero__main">
          <div className="page-intro-hero__copy">
            {eyebrow ? <p className="page-intro-hero__eyebrow">{eyebrow}</p> : null}
            <TitleTag id={titleId} className="page-intro-hero__title">
              {title}
            </TitleTag>
            {lead ? <p className="page-intro-hero__lead">{lead}</p> : null}
            {heroSlot ? <div className="page-intro-hero__slot">{heroSlot}</div> : null}
            {fact ? <p className="page-intro-hero__fact">{fact}</p> : null}
            {meta ? <p className="page-intro-hero__meta">{meta}</p> : null}
            {filterSlot}
          </div>
        </div>
        {heroImage ? (
          <div className="page-intro-hero__visual" aria-hidden="true">
            <img
              className="page-intro-hero__crest-img"
              src={heroImage}
              alt=""
              width="680"
              height="680"
              decoding="async"
            />
          </div>
        ) : null}
        {children ? <div className="page-intro-hero__dock">{children}</div> : null}
      </div>
    </section>
  )
}