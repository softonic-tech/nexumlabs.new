import { useEffect, useMemo, useRef, useState } from 'react'
import PromoBanner from '../components/PromoBanner'
import FloatingPdpAddToCart from '../components/FloatingPdpAddToCart'
import ProductTranslationContent from '../components/ProductTranslationContent'
import { parseProductTranslationHtml } from '../lib/product-translation-html'
import { Link, useParams } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useCatalogue } from '../context/CatalogueContext'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useLocale, useT } from '../i18n/LocaleContext'
import { fetchSupabaseProductDetail } from '../lib/product-detail'
import { fetchProductDescriptionHtml } from '../lib/storefront-api'
import { useProductFaqs } from '../hooks/useFaqEntries'
import FaqAccordionList from '../components/FaqAccordionList'
import ProductDetailSpecs from '../components/ProductDetailSpecs'
import RecommendedProducts from '../components/RecommendedProducts'
import { ProductDetailSkeleton } from '../components/Skeleton'
import ProductImage from '../components/ProductImage'
import PdpOrderUpsell, { defaultBacSelection, findWipeProduct } from '../components/PdpOrderUpsell'
import PdpVolumeTierPicker from '../components/PdpVolumeTierPicker'
import { VolumeAwarePrice } from '../components/VolumeDiscountOffer'
import { groupProducts } from '../data/catalogue'
import { hasResolvableProductImage } from '../lib/product-image-guard'
import { useReviews } from '../context/ReviewsContext'
import ProductReviews from '../components/ProductReviews'
import PdpCommerceHead from '../components/PdpCommerceHead'
import PdpBundleSave from '../components/PdpBundleSave'
import PdpCertificateCta from '../components/PdpCertificateCta'
import { PREVIEW_REVIEW_SUMMARY } from '../lib/preview-reviews'
import { trackViewItem } from '../lib/data-layer'

function PdpResearchNotice({ t }) {
  return (
    <footer className="pdp-panel__foot">
      <Link className="pdp-panel__lab-link" to="/lab-standards">
        {t('common.nav.labStandards')}
      </Link>
      <p className="pdp-panel__legal">{t('shop.catalogueNote')}</p>
    </footer>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const t = useT()
  const { locale } = useLocale()
  const { addItem, justAdded } = useCart()
  const { products, loading: catalogueLoading, findProduct } = useCatalogue()
  const { getSummary, summaries, loading: reviewsLoading } = useReviews()

  const [fromDb, setFromDb] = useState(null)
  const [dbLoading, setDbLoading] = useState(true)
  const [dbError, setDbError] = useState('')
  const [translationHtml, setTranslationHtml] = useState('')
  const cartSectionRef = useRef(null)
  const mobileCartRef = useRef(null)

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

  useEffect(() => {
    if (!slug) return undefined
    let cancelled = false
    setTranslationHtml('')
    fetchProductDescriptionHtml(slug, locale)
      .then((html) => {
        if (!cancelled && typeof html === 'string' && html.trim()) {
          setTranslationHtml(html.trim())
        }
      })
      .catch(() => {
        if (!cancelled) setTranslationHtml('')
      })
    return () => {
      cancelled = true
    }
  }, [slug, locale])

  const detail = useMemo(() => {
    const raw = fromDb || fromCatalogue
    if (!raw?.variants?.length) return raw
    const variantsWithImage = raw.variants.filter((v) => hasResolvableProductImage(v.image))
    if (!variantsWithImage.length) return null
    const heroImage =
      variantsWithImage.find((v) => hasResolvableProductImage(v.image))?.image ||
      raw.image ||
      ''
    if (!hasResolvableProductImage(heroImage)) return null
    return { ...raw, variants: variantsWithImage, image: heroImage }
  }, [fromDb, fromCatalogue])
  const { items: productFaqs, loading: faqLoading } = useProductFaqs(slug)
  const contentSource = translationHtml || detail?.htmlDescription || ''
  const parsedTranslation = useMemo(
    () => parseProductTranslationHtml(contentSource),
    [contentSource],
  )
  const loading = !fromDb && !fromCatalogue && (dbLoading || catalogueLoading)

  const variants = detail?.variants || []
  const [selectedId, setSelectedId] = useState('')
  const [qty, setQty] = useState(3)
  const [bacUpsellId, setBacUpsellId] = useState('none')
  const [wipesChecked, setWipesChecked] = useState(false)

  useEffect(() => {
    if (variants.length && !variants.some((v) => v.id === selectedId)) {
      setSelectedId(variants[0].id)
    }
  }, [variants, selectedId])

  const wipeProduct = useMemo(() => findWipeProduct(products), [products])

  useEffect(() => {
    setQty(3)
    setWipesChecked(false)
  }, [slug])

  useEffect(() => {
    const mainVariant = variants[0]
    if (!mainVariant || mainVariant.dbId === 'bac-water' || mainVariant.slug === 'bac-water') return
    if (!products.length) return
    setBacUpsellId(defaultBacSelection(products, mainVariant.id))
  }, [slug, products, variants])

  const product = variants.find((v) => v.id === selectedId) || variants[0]
  const added = product && justAdded === product.id

  useEffect(() => {
    if (loading || !detail || !product?.id) return
    trackViewItem(product, qty)
  }, [loading, detail, product, slug, qty])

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
        <ProductDetailSkeleton label={t('shop.loading')} />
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
    if (bacUpsellId && bacUpsellId !== 'none' && findProduct(bacUpsellId)) {
      addItem(bacUpsellId, 1)
    }
    if (wipesChecked && wipeProduct && findProduct(wipeProduct.id)) {
      addItem(wipeProduct.id, 1)
    }
    setQty(3)
    setBacUpsellId(defaultBacSelection(products, product.id))
    setWipesChecked(false)
  }

  const hasSpecsPanel = Boolean(
    detail.productMeta &&
      (detail.productMeta.form ||
        detail.productMeta.purity ||
        detail.productMeta.cas ||
        detail.productMeta.mw ||
        (detail.productMeta.perks?.length ?? 0) > 0 ||
        (detail.productMeta.researchFocus?.length ?? 0) > 0),
  )
  const richMain = parsedTranslation.mainHtml?.trim() || ''
  const hasRichDoc = Boolean(
    richMain &&
      (parsedTranslation.isFullDocument || /<(?:section|article|div|h[1-6]|p|ul)\b/i.test(richMain)),
  )
  const plainDescription = detail.description || product.description
  const hasPlainDescription = Boolean(
    !hasRichDoc && (parsedTranslation.descriptionSection?.trim() || plainDescription),
  )
  const showProductFaq = productFaqs.length > 0 || faqLoading
  const reviewProductId = product?.dbId || detail.slug
  const storedSummary = reviewProductId ? summaries[reviewProductId] : null
  const reviewSummary =
    getSummary(reviewProductId) ||
    (!reviewsLoading && !storedSummary ? PREVIEW_REVIEW_SUMMARY : null)
  const showLiveReviews = Boolean(reviewProductId)
  const showSheet =
    hasSpecsPanel ||
    hasRichDoc ||
    hasPlainDescription ||
    showProductFaq ||
    showLiveReviews
  const categoryLabel = detail.categoryLabel || product?.categoryLabel || ''
  const skipHtmlReviews = showLiveReviews && parsedTranslation.hasReviews
  const coaHref = detail.slug ? `/coa?product=${encodeURIComponent(detail.slug)}` : '/coa'
  const variantInStock = Boolean(findProduct(product.id))
  const bundleEligible =
    detail.variants?.some((v) => v.bundleEligible !== false) &&
    !detail.variants?.every((v) => v.kind === 'PACK')

  const onBundleQty = (n) => {
    if (!findProduct(product.id)) return
    setQty(n)
    addItem(product.id, n)
  }

  return (
    <main className="pdp" id="catalogue">
      <header className="pdp-hero">
        <div className="pdp-hero__inner section-wrap">
          <nav className="pdp-crumb pdp-crumb--desktop" aria-label="Breadcrumb">
            <Link to="/#catalogue">{t('shop.allProducts')}</Link>
            <span className="pdp-crumb__sep" aria-hidden="true">
              /
            </span>
            <span className="pdp-crumb__current">{detail.compound}</span>
          </nav>

          <div className="pdp-hero__grid">
            <figure className="pdp-visual">
              <div className="pdp-visual__frame">
                <ProductImage
                  src={product.image || detail.image}
                  alt={product.name}
                  width="1024"
                  height="1536"
                  loading="eager"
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
              <nav className="pdp-crumb pdp-crumb--mobile" aria-label="Breadcrumb">
                <Link to="/#catalogue">{t('shop.allProducts')}</Link>
                <span className="pdp-crumb__sep" aria-hidden="true">
                  /
                </span>
                {categoryLabel ? (
                  <Link className="pdp-crumb__cat" to="/shop">
                    {categoryLabel}
                  </Link>
                ) : (
                  <span className="pdp-crumb__current">{detail.compound}</span>
                )}
              </nav>

              <div className="pdp-panel__commerce pdp-panel__commerce--mobile">
                <PdpCommerceHead
                  compound={detail.compound}
                  reviewSummary={reviewSummary}
                  lowStock={product.lowStock}
                  inStock={variantInStock}
                  hasCoa={detail.hasCoa}
                  coaHref={coaHref}
                  strength={product.strength}
                  researchGradeLabel={t('shop.researchGrade')}
                />
                {plainDescription ? (
                  <p className="pdp-mobile-lede">{plainDescription}</p>
                ) : null}
                <p className="pdp-mobile-price" aria-live="polite">
                  <VolumeAwarePrice unitPrice={product.price} qty={qty} />
                </p>

                <PromoBanner className="promo-black-month--pdp" />

                {variants.length > 1 ? (
                  <section className="pdp-mobile-sizes" aria-labelledby="pdp-size-label-mobile">
                    <h2 id="pdp-size-label-mobile" className="pdp-kicker">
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

                <PdpVolumeTierPicker unitPrice={product.price} qty={qty} onSelectQty={setQty} />
                {detail.hasCoa ? (
                  <PdpCertificateCta href={coaHref} className="pdp-coa-cta--mobile-slot" />
                ) : null}

                {product.dbId !== 'bac-water' && product.slug !== 'bac-water' ? (
                  <PdpOrderUpsell
                    bacValue={bacUpsellId}
                    onBacChange={setBacUpsellId}
                    wipesChecked={wipesChecked}
                    onWipesChange={setWipesChecked}
                    mainProductId={product.id}
                  />
                ) : null}
                <PdpResearchNotice t={t} />
              </div>

              <div className="pdp-panel__commerce pdp-panel__commerce--desktop">
              <PdpCommerceHead
                compound={detail.compound}
                categoryLabel={categoryLabel}
                showCategory
                reviewSummary={reviewSummary}
                lowStock={product.lowStock}
                inStock={variantInStock}
                hasCoa={detail.hasCoa}
                coaHref={coaHref}
                strength={product.strength}
                researchGradeLabel={t('shop.researchGrade')}
              />
              {plainDescription ? <p className="pdp-panel__lede">{plainDescription}</p> : null}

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
                <PromoBanner className="promo-black-month--pdp-desktop" />
                {bundleEligible ? (
                  <PdpBundleSave
                    unitPrice={product.price}
                    disabled={!variantInStock}
                    onAddQty={onBundleQty}
                  />
                ) : null}
              </section>

              <section
                ref={cartSectionRef}
                className="pdp-panel__section pdp-panel__section--cart"
                aria-labelledby="pdp-cart-label"
              >
                <h2 id="pdp-cart-label" className="visually-hidden">
                  {t('shop.add')}
                </h2>
                <div className="pdp-panel__cart pc-footer pc-actions">
                  <div className="qty-stepper pc-qty">
                    <button
                      type="button"
                      aria-label={t('cart.decrease')}
                      disabled={qty <= 1}
                      onClick={() => setQty((n) => Math.max(1, n - 1))}
                    >
                      −
                    </button>
                    <span aria-live="polite">{qty}</span>
                    <button
                      type="button"
                      aria-label={t('cart.increase')}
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
                {detail.hasCoa ? <PdpCertificateCta href={coaHref} /> : null}
              </section>

              {product.dbId !== 'bac-water' && product.slug !== 'bac-water' ? (
                <PdpOrderUpsell
                  bacValue={bacUpsellId}
                  onBacChange={setBacUpsellId}
                  wipesChecked={wipesChecked}
                  onWipesChange={setWipesChecked}
                  mainProductId={product.id}
                  titleId="bac-upsell-title-desktop"
                  radioName="bac-water-upsell-desktop"
                />
              ) : null}

              <PdpResearchNotice t={t} />
              </div>
            </div>
          </div>
        </div>
      </header>

      {showSheet && (
        <section className="pdp-sheet" aria-label={t('shop.productAbout')}>
          <div className="pdp-sheet__document section-wrap">
            {hasSpecsPanel ? (
              <ProductDetailSpecs meta={detail.productMeta} categoryLabel={categoryLabel} />
            ) : null}

            {hasRichDoc ? (
              <article className="pdp-article pdp-article--rich">
                <ProductTranslationContent
                  html={contentSource}
                  part="main"
                  omitReviews={skipHtmlReviews}
                />
              </article>
            ) : hasPlainDescription ? (
              <article className="pdp-article">
                <h2 className="pdp-article__title">{t('shop.productAbout')}</h2>
                {parsedTranslation.descriptionSection ? (
                  <ProductTranslationContent html={contentSource} part="description" />
                ) : (
                  <p className="pdp-article__body">{plainDescription}</p>
                )}
              </article>
            ) : null}

            {showLiveReviews ? (
              <ProductReviews productId={reviewProductId} compound={detail.compound} />
            ) : parsedTranslation.hasReviews ? (
              <ProductTranslationContent html={contentSource} part="reviews" className="pdp-article" />
            ) : null}

            {showProductFaq ? (
              <section className="pdp-faq" aria-labelledby="pdp-faq-title">
                <h2 id="pdp-faq-title" className="pdp-article__title">
                  {t('faq.title')}
                </h2>
                {faqLoading ? (
                  <p className="pdp-faq__loading">{t('shop.loading')}</p>
                ) : productFaqs.length > 0 ? (
                  <FaqAccordionList items={productFaqs} variant="register" idPrefix="pdp-faq" />
                ) : null}
              </section>
            ) : null}
          </div>
        </section>
      )}

      <RecommendedProducts
        slug={detail.slug}
        category={detail.category || product.category}
        compound={detail.compound}
      />

      <div ref={mobileCartRef} className="pdp-mobile-sticky" aria-label={t('shop.add')}>
        <div className="qty-stepper pc-qty pdp-mobile-sticky__qty">
          <button
            type="button"
            aria-label={t('shop.decreaseQty')}
            disabled={qty <= 1}
            onClick={() => setQty((n) => Math.max(1, n - 1))}
          >
            −
          </button>
          <span aria-live="polite">{qty}</span>
          <button
            type="button"
            aria-label={t('shop.increaseQty')}
            onClick={() => setQty((n) => Math.min(99, n + 1))}
          >
            +
          </button>
        </div>
        <button
          className={`pc-add pdp-mobile-add${added ? ' is-added' : ''}`}
          type="button"
          onClick={onAdd}
          disabled={!findProduct(product.id)}
        >
          <span>{added ? t('shop.added') : t('shop.add')}</span>
        </button>
      </div>

      <FloatingPdpAddToCart
        cartSectionRef={cartSectionRef}
        mobileCartRef={mobileCartRef}
        product={product}
        onAdd={onAdd}
        added={added}
        disabled={!findProduct(product.id)}
      />
    </main>
  )
}