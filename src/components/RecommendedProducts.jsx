import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../context/CatalogueContext'
import { isSimpleProduct } from '../lib/catalogue-kinds'
import { groupMinUnitPrice, pickRecommendedGroups } from '../lib/recommended-products'
import { money } from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'

export default function RecommendedProducts({ slug, category, compound }) {
  const t = useT()
  const { products, groupProducts, loading } = useCatalogue()

  const recommended = useMemo(() => {
    const simple = products.filter(isSimpleProduct)
    const groups = groupProducts(simple)
    return pickRecommendedGroups(groups, { slug, category }, 4)
  }, [products, groupProducts, slug, category])

  if (loading || recommended.length === 0) return null

  return (
    <section className="pdp-rec" aria-labelledby="pdp-rec-title">
      <div className="pdp-rec__head section-wrap">
        <div className="pdp-rec__intro">
          <h2 id="pdp-rec-title" className="pdp-rec__title">
            {t('shop.recommendedTitle')}
          </h2>
          {compound ? (
            <p className="pdp-rec__lede">{t('shop.recommendedLede', { compound })}</p>
          ) : null}
        </div>
        <Link className="pdp-rec__all text-link" to="/#catalogue">
          {t('shop.allProducts')}
        </Link>
      </div>

      <div className="pdp-rec__scroller section-wrap">
        <ul className="pdp-rec__list" role="list">
          {recommended.map((group) => {
            const href = `/products/${group.slug || group.dbId}`
            const imageSrc = group.image || group.variants[0]?.image || '/assets/hero-banner.jpg'
            const fromPrice = groupMinUnitPrice(group)
            const categoryLabel = group.categoryLabel || group.category || ''

            return (
              <li key={group.slug || group.dbId} className="pdp-rec__item">
                <Link className="pdp-rec-card" to={href}>
                  <div className="pdp-rec-card__media">
                    <img src={imageSrc} alt="" width="320" height="400" loading="lazy" decoding="async" />
                  </div>
                  <div className="pdp-rec-card__body">
                    {categoryLabel ? <span className="pdp-rec-card__cat">{categoryLabel}</span> : null}
                    <span className="pdp-rec-card__name">{group.compound}</span>
                    <span className="pdp-rec-card__price">
                      {t('shop.recommendedFrom', { price: money(fromPrice) })}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}