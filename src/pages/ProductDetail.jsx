import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useCatalogue } from '../context/CatalogueContext'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import { fetchSupabaseProductDetail } from '../lib/product-detail'
import ProductDetailSpecs from '../components/ProductDetailSpecs'
import RecommendedProducts from '../components/RecommendedProducts'
import { VolumeAwarePrice, VolumeQuickAdd } from '../components/VolumeDiscountOffer'
import { groupProducts } from '../data/catalogue'

export default function ProductDetail() {
  const { slug } = useParams()
  const t = useT()
  const { addItem, justAdded, openCart } = useCart()
  const { products, loading: catalogueLoading, findProduct } = useCatalogue()

  const [fromDb, setFromDb] = useState(null)
  const [dbLoading, setDbLoading] = useState(true)
  const [dbError, setDbError] = useState('')

  const fromCatalogue = useMemo(() => {
    if (!slug) return null
    const matches = products.filter((p) => p.slug === slug || p.dbId === slug)
    if (!matches.length) return null
    const [group] = groupProducts(matches)
    return group
      ? {
          slug,
          compound: group.compound,
          description: group.description,
          htmlDescription: group.htmlDescription || '',
          image: group.image,
          variants: group.variants,
          categoryLabel: group.categoryLabel,
          category: group.category,
          productMeta: group.productMeta || group.variants[0]?.productMeta || null,
          hasCoa: group.hasCoa ?? matches.some((p) => p.hasCoa),
        }
      : null
  }, [products, slug])

  useEffect(() => {
    if (!slug) return undefined
    let cancelled = false
    setDbLoading(true)
    setDbError('')

    fetchSupabaseProductDetail(slug)
      .then((row) => {
        if (!cancelled) setFromDb(row)
      })
      .catch((err) => {
        if (!cancelled) setDbError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setDbLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  const detail = fromDb || fromCatalogue
  const loading = !fromDb && !fromCatalogue && (dbLoading || catalogueLoading)

  const variants = detail?.variants || []
  const [selectedId, setSelectedId] = useState('')
  const [qty, setQty] = useState(1)

  useEffect(() => {
    if (variants.length && !variants.some((v) => v.id === selectedId)) {
      setSelectedId(variants[0].id)
    }
  }, [variants, selectedId])

  const product = variants.find((v) => v.id === selectedId) || variants[0]
  const added = product && justAdded === product.id

  useDocumentMeta(
    detail
      ? {
          title: `${detail.compound} · Nexum Labs`,
          description: detail.description || detail.compound,
          bodyClass: 'page-shop page-pdp',
        }
      : { title: t('shop.allProducts'), bodyClass: 'page-shop page-pdp' },
  )

  if (loading) {
    return (
      <main className="pdp">
        <div className="pdp__state section-wrap">
          <p className="catalogue-loading">{t('shop.loading')}</p>
        </div>
      </main>
    )
  }

  if (!detail || !product) {
    return (
      <main className="pdp">
        <div className="pdp__state section-wrap">
          <p>{dbError || 'Product not found.'}</p>
          <Link className="button" to="/#catalogue">
            {t('shop.allProducts')}
          </Link>
        </div>
      </main>
    )
  }

  const onAdd = () => {
    if (!findProduct(product.id)) return
    addItem(product.id, qty)
    setQty(1)
  }

  const plainDescription = detail.description || product.description
  const hasDescription = Boolean(detail.htmlDescription || plainDescription)
  const hasSpecsPanel = Boolean(detail.productMeta)
  const imageSrc = product.image || detail.image || '/assets/hero-banner.jpg'
  const categoryLabel = detail.categoryLabel || product?.categoryLabel || ''

  return (
    <main className="pdp" id="catalogue">
      <header className="pdp-hero">
        <div className="pdp-hero__inner section-wrap">
          <nav className="pdp-crumb" aria-label="Breadcrumb">
            <Link to="/#catalogue">{t('shop.allProducts')}</Link>
            <span className="pdp-crumb__sep" aria-hidden="true">
              /
            </span>
            <span className="pdp-crumb__current">{detail.compound}</span>
          </nav>

          <div className="pdp-hero__grid">
            <figure className="pdp-visual">
              <div className="pdp-visual__frame">
                <img
                  src={imageSrc}
                  alt={product.name}
                  width="1024"
                  height="1536"
                  loading="eager"
                  decoding="async"
                />
              </div>
              <figcaption className="pdp-visual__badges">
                <span className="pc-badge pc-verified">
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="m9 12 2 2 4-4" />
                    <path d="M12 3a9 9 0 1 0 9 9" />
                  </svg>
                  {t('shop.verifiedDocs')}
                </span>
              </figcaption>
            </figure>

            <div className="pdp-panel">
              <div className="pdp-panel__head">
                {categoryLabel ? <p className="pdp-panel__cat pc-cat">{categoryLabel}</p> : null}
                <h1 className="pdp-panel__title">{detail.compound}</h1>
                <p className="pdp-panel__ref">
                  <span>{product.strength}</span>
                  <span className="pdp-panel__dot" aria-hidden="true">
                    ·
                  </span>
                  <span>{t('shop.researchGrade')}</span>
                </p>
              </div>

              {variants.length > 1 ? (
                <section className="pdp-panel__section" aria-labelledby="pdp-size-label">
                  <h2 id="pdp-size-label" className="pdp-kicker">
                    {t('shop.pdpSizeLabel')}
                  </h2>
                  <div className="pc-sizes" role="group" aria-label={`${detail.compound} vial size`}>
                    {variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        className={`pc-size${variant.id === product.id ? ' is-on' : ''}`}
                        onClick={() => setSelectedId(variant.id)}
                      >
                        {variant.size}
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              <section className="pdp-panel__section" aria-labelledby="pdp-price-label">
                <h2 id="pdp-price-label" className="pdp-kicker">
                  {t('shop.pdpPriceLabel')}
                </h2>
                <div className="pdp-panel__price pc-price">
                  <VolumeAwarePrice unitPrice={product.price} qty={qty} />
                  {product.lowStock ? <span className="pc-stock pc-low">{t('shop.lowStock')}</span> : null}
                </div>
                <VolumeQuickAdd
                  className="pdp-panel__volume"
                  layout="bar"
                  productId={product.id}
                  findProduct={findProduct}
                  addItem={addItem}
                  openCart={openCart}
                />
              </section>

              <section className="pdp-panel__section pdp-panel__section--cart" aria-labelledby="pdp-cart-label">
                <h2 id="pdp-cart-label" className="visually-hidden">
                  {t('shop.add')}
                </h2>
                <div className="pdp-panel__cart pc-footer pc-actions">
                  <div className="qty-stepper pc-qty">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={qty <= 1}
                      onClick={() => setQty((n) => Math.max(1, n - 1))}
                    >
                      −
                    </button>
                    <span aria-live="polite">{qty}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQty((n) => Math.min(99, n + 1))}
                    >
                      +
                    </button>
                  </div>
                  <button
                    className={`button pc-add${added ? ' is-added' : ''}`}
                    type="button"
                    onClick={onAdd}
                    disabled={!findProduct(product.id)}
                  >
                    <span>{added ? t('shop.added') : t('shop.add')}</span>
                  </button>
                </div>
              </section>

              <footer className="pdp-panel__foot">
                <div className="pdp-doclinks">
                  <span className="pdp-kicker">{t('shop.pdpDocumentation')}</span>
                  <div className="pdp-doclinks__row">
                    {detail.hasCoa ? (
                      <Link className="pdp-doclink" to={`/coa?product=${encodeURIComponent(detail.slug)}`}>
                        {t('shop.coaLibrary')}
                      </Link>
                    ) : null}
                    <Link className="pdp-doclink" to="/lab-standards">
                      {t('common.nav.labStandards')}
                    </Link>
                  </div>
                </div>
                <p className="pdp-panel__legal">{t('shop.catalogueNote')}</p>
              </footer>
            </div>
          </div>
        </div>
      </header>

      {(hasSpecsPanel || hasDescription) && (
        <section className="pdp-sheet" aria-label={t('shop.productAbout')}>
          <div className="pdp-sheet__document section-wrap">
            {hasSpecsPanel ? (
              <ProductDetailSpecs meta={detail.productMeta} categoryLabel={categoryLabel} />
            ) : null}

            {hasDescription ? (
              <article className="pdp-article">
                <h2 className="pdp-article__title">{t('shop.productAbout')}</h2>
                {detail.htmlDescription ? (
                  <div className="pdp-article__body rte" dangerouslySetInnerHTML={{ __html: detail.htmlDescription }} />
                ) : (
                  <p className="pdp-article__body">{plainDescription}</p>
                )}
              </article>
            ) : null}
          </div>
        </section>
      )}

      <RecommendedProducts
        slug={detail.slug}
        category={detail.category || product.category}
        compound={detail.compound}
      />
    </main>
  )
}