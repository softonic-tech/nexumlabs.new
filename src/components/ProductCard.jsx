import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Check,
  Flame,
  Plus,
  ArrowUpRight,
  FileText,
  Shield,
  Beaker,
  Zap,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useCart } from '../context/CartContext'
import ProductImage from './ProductImage'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'
import { money } from '../lib/pricing'
import { EASE_SMOOTH, productCardDelay } from '../lib/motion-presets'
import {
  getDefaultStorefrontDosage,
  getStorefrontBundleTotal,
  getStorefrontBundleUnitPrice,
  mapGroupToCardProduct,
  sortDosagesForCard,
  variantDisplayLabel,
} from '../lib/product-card-map'
import { useReviews } from '../context/ReviewsContext'
import StarRating from './StarRating'

const BUNDLE_2_PCT = 5
const BUNDLE_3_PCT = 10

export default function ProductCard({ group, animateIn = false, staggerIndex = 0, imagePriority = false }) {
  const t = useT()
  const ts = (key, fallback) => tDefault(t, key, fallback)
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const useMotion = animateIn && !reduceMotion
  const { getSummary } = useReviews()
  const product = mapGroupToCardProduct(group)
  const { addItem, justAdded } = useCart()
  const reviewSummary = getSummary(group.dbId || group.slug)

  if (!product?.dosages?.length) return null

  const dosages = sortDosagesForCard(product.dosages)
  const singleVariant = Boolean(product.singleVariant) || dosages.length === 1

  const defaultDosage = getDefaultStorefrontDosage(dosages)
  const [sel, setSel] = useState(defaultDosage)
  const [adding, setAdding] = useState(false)
  const [imgOk, setImgOk] = useState(false)
  const [hovered, setHovered] = useState(false)

  const productHref = `/products/${product.slug || product.id}`

  useEffect(() => {
    setSel(getDefaultStorefrontDosage(dosages))
  }, [group.dbId, group.compound])

  if (!sel) return null

  const anyIn = dosages.some((d) => d.inStock)
  const oos = !anyIn
  const selectedImage = sel.imageUrl || product.image
  const price = Number(sel.originalPrice) || 0
  const added = justAdded === sel.variantId

  const doAdd = (e, cartQty) => {
    e?.preventDefault()
    e?.stopPropagation()
    if (!sel.inStock) return
    addItem(sel.variantId, cartQty ?? 1)
    setAdding(true)
    setTimeout(() => setAdding(false), 1500)
  }

  const goToDetail = () => navigate(productHref)

  const handleCardClick = (e) => {
    const target = e.target
    if (target?.closest?.('button, a, input, select, textarea, [data-no-navigate]')) return
    goToDetail()
  }

  const bdg = (() => {
    if (oos) return { label: ts('shop.outOfStock', 'Out of stock') }
    if (product.category === 'best-seller') return { label: ts('shop.bestseller', 'Bestseller') }
    return null
  })()

  const tiers = [
    {
      q: 2,
      l: ts('shop.bundleBuy2', 'Buy 2'),
      pct: BUNDLE_2_PCT,
      u: getStorefrontBundleUnitPrice(price, false, 0, BUNDLE_2_PCT),
      t: getStorefrontBundleTotal(price, 2, false, 0, BUNDLE_2_PCT),
    },
    {
      q: 3,
      l: ts('shop.bundleBuy3', 'Buy 3'),
      pct: BUNDLE_3_PCT,
      u: getStorefrontBundleUnitPrice(price, false, 0, BUNDLE_3_PCT),
      t: getStorefrontBundleTotal(price, 3, false, 0, BUNDLE_3_PCT),
    },
  ]

  const showB = !product.excludeVolumeBundle && product.bundlePricing.length > 0

  const inner = (
    <div
      className={`pc pc-clickable ${oos ? 'pc-oos' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          goToDetail()
        }
      }}
      role="link"
      tabIndex={0}
    >
      <div className={`pc-accent-line ${hovered ? 'visible' : ''}`} />

      <div className="pc-img-area">
        <div className="pc-img-inner">
          <ProductImage
            src={selectedImage}
            alt={
              singleVariant && variantDisplayLabel(sel)
                ? `${product.name} — ${variantDisplayLabel(sel)}`
                : product.name
            }
            className={imgOk ? 'ok' : ''}
            loading={imagePriority ? 'eager' : 'lazy'}
            width={640}
            height={800}
            onLoad={() => setImgOk(true)}
          />
        </div>
        <div className="pc-img-grad-bot" aria-hidden="true" />
        <div className="pc-img-grad-top" aria-hidden="true" />

        {bdg ? (
          <span className="pc-cat-badge">
            {product.category === 'best-seller' ? <Flame size={8} /> : null}
            {bdg.label}
          </span>
        ) : null}

        <span className="pc-off-badge">{ts('shop.offBadge', '20% off')}</span>

        <div className={`pc-hover-overlay ${hovered ? 'show' : ''}`}>
          {!oos && sel.inStock ? (
            <button type="button" className="pc-quick-add" data-no-navigate onClick={doAdd} disabled={adding}>
              <Plus size={13} strokeWidth={3} />
              {adding ? ts('shop.adding', 'Adding…') : ts('shop.quickAdd', 'Quick add')}
            </button>
          ) : null}
          <span className="pc-view-link" data-no-navigate onClick={(e) => { e.stopPropagation(); goToDetail() }}>
            {ts('shop.viewDetails', 'View details')} <ArrowUpRight size={11} strokeWidth={2.5} />
          </span>
        </div>
      </div>

      <div className="pc-body">
        <div className="pc-meta-top">
          {product.categoryName ? <span className="pc-cat-label">{product.categoryName}</span> : null}
        </div>

        {reviewSummary ? (
          <div className="pc-rating-row" data-no-navigate>
            <StarRating value={reviewSummary.avg} count={reviewSummary.count} size="sm" />
          </div>
        ) : null}

        <div className="pc-name-row">
          <h3 className={`pc-name ${hovered ? 'pc-name-hover' : ''}`}>{product.name}</h3>
          <span className={`pc-stock-inline ${sel.inStock ? 'in' : 'out'}`}>
            <span className="pc-stock-dot-sm" aria-hidden="true" />
            {sel.inStock ? ts('shop.inStock', 'In stock') : ts('shop.outOfStock', 'Out of stock')}
          </span>
        </div>

        <div className="pc-ruo-row">
          <p className="pc-ruo-mobile">{ts('shop.researchUseOnly', 'Research use only')}</p>
          <Link
            to="/coa"
            className="pc-meta-link pc-meta-link--coa pc-meta-link--icon"
            data-no-navigate
            aria-label={t('common.nav.coa') || 'COA'}
            title={t('common.nav.coa') || 'COA'}
            onClick={(e) => e.stopPropagation()}
          >
            <FileText size={12} strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </div>

        {!singleVariant ? (
          <div
            className="pc-sizes pc-sizes--catalog"
            role="group"
            aria-label={`${product.name} — ${ts('shop.pdpSizeLabel', 'Vial size')}`}
            data-no-navigate
          >
            {dosages.map((d) => (
              <button
                key={d.variantId}
                type="button"
                className={`pc-size${sel.variantId === d.variantId ? ' is-on' : ''}${!d.inStock ? ' is-oos' : ''}`}
                aria-pressed={sel.variantId === d.variantId}
                disabled={!d.inStock}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setSel(d)
                }}
              >
                {variantDisplayLabel(d)}
              </button>
            ))}
          </div>
        ) : null}

        <div className="pc-price">
          <div className="pc-price-main-row">
            <span className="pc-price-now accent">{money(price)}</span>
          </div>
          <span className="pc-price-per">
            {singleVariant
              ? ts('shop.perVial', 'per vial')
              : `${ts('shop.perVial', 'per vial')} · ${variantDisplayLabel(sel)}`}
          </span>
        </div>

        <div className="pc-trust">
          <div className="pc-trust-item">
            <Shield size={11} /> {ts('shop.labVerified', 'Lab verified')}
          </div>
          <div className="pc-trust-item dim">
            <Beaker size={11} /> {ts('shop.hplcTested', 'HPLC tested')}
          </div>
        </div>

        {showB ? (
          <div className="pc-bun">
            <div className="pc-bun-h">
              <Zap size={9} color="#C4B5FD" />
              <span>{ts('shop.bundleSave', 'Bundle & save')}</span>
            </div>
            <div className="pc-bun-list">
              {tiers.map((tr) => {
                const sv = (price - tr.u) * tr.q
                return (
                  <button
                    type="button"
                    key={tr.q}
                    className="pc-bun-r"
                    data-no-navigate
                    disabled={!sel.inStock}
                    onClick={(e) => doAdd(e, tr.q)}
                  >
                    <span className="pc-bun-q">{tr.q}x</span>
                    <div className="pc-bun-m">
                      <span className="pc-bun-l">{tr.l}</span>
                      <span className="pc-bun-u">{money(tr.u)}/ea</span>
                    </div>
                    <div className="pc-bun-e">
                      <span className="pc-bun-t">{money(tr.t)}</span>
                      <span className="pc-bun-s">
                        {ts('shop.save', 'Save')} {money(sv)}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        {sel.inStock ? (
          <button
            type="button"
            className={`pc-cta pc-cta--full ${adding || added ? 'done' : 'go'}`}
            data-no-navigate
            onClick={doAdd}
            disabled={adding}
          >
            {adding || added ? (
              <>
                <Check size={13} /> {t('shop.added')}
              </>
            ) : (
              <>
                <Plus size={14} strokeWidth={2.5} /> {t('shop.add')}
              </>
            )}
          </button>
        ) : (
          <button type="button" className="pc-cta pre" data-no-navigate disabled>
            {ts('shop.outOfStock', 'Out of stock')}
          </button>
        )}
      </div>
    </div>
  )

  if (useMotion) {
    return (
      <motion.article
        className="product-card-peplab"
        id={group.dbId || group.variants?.[0]?.id}
        initial={{ opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15, margin: '-24px 0px -48px 0px' }}
        transition={{ duration: 0.52, ease: EASE_SMOOTH, delay: productCardDelay(staggerIndex) }}
      >
        {inner}
      </motion.article>
    )
  }

  return (
    <article className="product-card-peplab" id={group.dbId || group.variants?.[0]?.id}>
      {inner}
    </article>
  )
}