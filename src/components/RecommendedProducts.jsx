import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../context/CatalogueContext'
import { isSimpleProduct } from '../lib/catalogue-kinds'
import { groupMinUnitPrice, pickRecommendedGroups } from '../lib/recommended-products'
import { money } from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'
import { Skeleton } from './Skeleton'
import ProductImage from './ProductImage'

export default function RecommendedProducts({ slug, category, compound }) {
  const t = useT()
  const { products, groupProducts, loading } = useCatalogue()

  const recommended = useMemo(() => {
    const simple = products.filter(isSimpleProduct)
    const groups = groupProducts(simple)
    return pickRecommendedGroups(groups, { slug, category }, 4)
  }, [products, groupProducts, slug, category])

  if (!loading && recommended.length === 0) return null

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
        {loading ? (
          <ul className="pdp-rec__list" role="list" aria-busy="true" aria-label={t('shop.loading')}>
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="pdp-rec__item">
                <div className="pdp-rec-card" aria-hidden="true">
                  <Skeleton className="pdp-rec-card__media" style={{ borderRadius: 12, minHeight: 180 }} />
                  <div className="pdp-rec-card__body" style={{ display: 'grid', gap: 8 }}>
                    <Skeleton width="40%" height="10px" />
                    <Skeleton width="70%" height="14px" />
                    <Skeleton width="35%" height="12px" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="pdp-rec__list" role="list">
            {recommended.map((group) => {
              const href = `/products/${group.slug || group.dbId}`
              const fromPrice = groupMinUnitPrice(group)
              const categoryLabel = group.categoryLabel || group.category || ''

              return (
                <li key={group.slug || group.dbId} className="pdp-rec__item">
                  <Link className="pdp-rec-card" to={href}>
                    <div className="pdp-rec-card__media">
                      <ProductImage
                        src={group.image || group.variants[0]?.image}
                        alt=""
                        width="320"
                        height="400"
                        loading="lazy"
                      />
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
        )}
      </div>
    </section>
  )
}