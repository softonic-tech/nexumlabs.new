import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import HomeHero from '../components/HomeHero'
import HomeOfferStack from '../components/HomeOfferStack'
import CoaHomeSection from '../components/CoaHomeSection'
import HomeFaqSection from '../components/HomeFaqSection'
import HomeQualitySection from '../components/HomeQualitySection'
import ShopListingHero from '../components/ShopListingHero'
import PremiumDropdown from '../components/PremiumDropdown'
import { isBundleProduct, isSimpleProduct } from '../lib/catalogue-kinds'
import { isAllCategoriesFilter } from '../lib/product-category-slugs'
import { useCatalogue } from '../context/CatalogueContext'
import { ProductGridSkeleton } from '../components/Skeleton'
import ProductCard from '../components/ProductCard'
import { FREE_SHIPPING_THRESHOLD, money } from '../lib/pricing'
import { BUSINESS_EMAIL, whatsappHref } from '../lib/brand'
import { useT } from '../i18n/LocaleContext'
import Reveal from '../components/motion/Reveal'
import { trackViewItemList } from '../lib/data-layer'
function ShopToolbarControls({ filters, category, onCategoryChange, sort, onSortChange, sortOptions }) {
  const t = useT()
  const categoryAria = t('shop.categoryFilterAria')

  return (
    <>
      <div className="shop-filters shop-filters--pills" role="group" aria-label={categoryAria}>
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            className={`shop-filter${category === f.value ? ' is-active' : ''}`}
            aria-pressed={category === f.value}
            onClick={() => onCategoryChange(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="shop-category-wrap shop-category-wrap--mobile">
        <PremiumDropdown
          label={t('shop.allCategories')}
          items={filters}
          value={category}
          onChange={onCategoryChange}
          className="shop-category-dd shop-sort-dd"
          ariaLabel={categoryAria}
          align="left"
        />
      </div>
      <div className="shop-sort-wrap">
        <PremiumDropdown
          label={t('shop.sortLabel')}
          items={sortOptions}
          value={sort}
          onChange={onSortChange}
          align="right"
          className="shop-sort-dd"
          ariaLabel={t('shop.sortAria')}
        />
      </div>
    </>
  )
}

export default function Shop() {
  const t = useT()
  return (
    <CataloguePage
      meta={{
        title: `${t('shop.pageHeading')} — ${t('common.brand')}`,
        description: t('shop.pageIntro'),
        bodyClass: 'page-shop page-shop-listing',
      }}
      catalogMode="simple"
      listingHero
      eyebrow={t('shop.researchCatalogue')}
      title={t('shop.pageHeading')}
      lead={t('shop.pageIntro')}
    />
  )
}

export function CataloguePage({
  meta,
  enhanced = false,
  catalogMode = 'simple',
  categoryNav = 'auto',
  listingHero = false,
  heroVariant = 'listing',
  eyebrow,
  title,
  lead,
}) {
  const t = useT()
  useDocumentMeta(meta)
  const navigate = useNavigate()

  const SORT_OPTIONS = [
    { value: 'featured', label: t('shop.sortFeatured') },
    { value: 'bestsellers', label: t('shop.sortBestsellers') },
    { value: 'price-asc', label: t('shop.sortPriceAsc') },
    { value: 'price-desc', label: t('shop.sortPriceDesc') },
    { value: 'name', label: t('shop.sortName') },
  ]

  const resolvedEyebrow = eyebrow ?? t('shop.eyebrow')
  const resolvedTitle = title ?? t('shop.allProducts')
  const resolvedLead = lead ?? t('shop.lead')

  const { products, categories, groupProducts, loading } = useCatalogue()

  const catalogueProducts = useMemo(() => {
    if (catalogMode === 'pack') {
      return products.filter((p) => isBundleProduct(p))
    }
    if (catalogMode === 'simple') {
      return products.filter((p) => isSimpleProduct(p))
    }
    return products
  }, [products, catalogMode])
  const { hash, pathname } = useLocation()
  const [params] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') || '')
  const [category, setCategory] = useState(() => params.get('category') || 'all')
  const [sort, setSort] = useState('featured')
  const searchRef = useRef(null)
  useEffect(() => {
    setQuery(params.get('q') || '')
    const fromUrl = params.get('category')
    if (fromUrl) setCategory(fromUrl)
  }, [params])

  const filters = useMemo(() => {
    const allLabel = t('shop.allCategories')
    const base = categories.length
      ? categories
      : [{ value: 'all', label: allLabel }]
    const remapped = base.map((c) =>
      c.value === 'all' ? { ...c, label: allLabel } : c,
    )
    const withoutAll = remapped.filter((c) => c.value !== 'all')
    if (catalogMode === 'pack') {
      return [{ value: 'all', label: allLabel }]
    }
    if (catalogMode === 'simple') {
      return [
        { value: 'all', label: allLabel },
        ...withoutAll.filter((c) => c.value !== 'bundles'),
      ]
    }
    return [{ value: 'all', label: allLabel }, ...withoutAll]
  }, [categories, catalogMode, t])

  const setCategoryFilter = (value) => {
    setCategory(value)
    if (pathname !== '/shop') return
    const next = new URLSearchParams(params)
    if (isAllCategoriesFilter(value)) {
      next.delete('category')
    } else {
      next.set('category', value)
    }
    const qs = next.toString()
    navigate({ pathname: '/shop', search: qs ? `?${qs}` : '' }, { replace: true })
  }

  const compoundCount = useMemo(() => {
    const names = new Set(catalogueProducts.map((p) => p.compound))
    return names.size
  }, [catalogueProducts])

  const newArrivals = useMemo(
    () =>
      catalogueProducts
        .filter((p) => p.bestseller || p.lowStock)
        .slice(0, 6)
        .map((p) => p.name),
    [catalogueProducts],
  )

  useEffect(() => {
    if (loading || !hash) return
    const id = hash.slice(1)
    const timer = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => cancelAnimationFrame(timer)
  }, [loading, hash, catalogueProducts])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = catalogueProducts.filter((p) => {
      const okCat = isAllCategoriesFilter(category) || p.category === category
      const haystack = `${p.name} ${p.compound} ${p.description}`.toLowerCase()
      return okCat && (!q || haystack.includes(q))
    })

    const groups = groupProducts(filtered)
    const sorted = [...groups]
    if (sort === 'price-asc') {
      sorted.sort((a, b) => Math.min(...a.variants.map((v) => v.price)) - Math.min(...b.variants.map((v) => v.price)))
    } else if (sort === 'price-desc') {
      sorted.sort((a, b) => Math.max(...b.variants.map((v) => v.price)) - Math.max(...a.variants.map((v) => v.price)))
    } else if (sort === 'name') {
      sorted.sort((a, b) => a.compound.localeCompare(b.compound))
    } else if (sort === 'bestsellers') {
      sorted.sort((a, b) => Number(b.bestseller) - Number(a.bestseller))
    }
    return sorted
  }, [catalogueProducts, query, category, sort, groupProducts])

  useEffect(() => {
    if (loading || !visible.length) return
    const listProducts = visible
      .map((group) => group.variants?.[0])
      .filter(Boolean)
    const listLabel =
      category && category !== 'all'
        ? filters.find((f) => f.value === category)?.label || category
        : resolvedTitle
    trackViewItemList({
      itemListId: category || 'shop',
      itemListName: String(listLabel || 'Shop'),
      products: listProducts,
    })
  }, [loading, visible, category, filters, resolvedTitle])

  const onSearchSubmit = (e) => {
    e.preventDefault()
    document.getElementById('product-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <a href="#catalogue" className="skip">{t('shop.skipCatalogue')}</a>
      <main className={enhanced ? 'storefront-main' : listingHero ? 'shop-listing-main' : undefined}>
        {enhanced && (
          <>
            <HomeHero />
            <HomeOfferStack />
          </>
        )}

        {listingHero ? (
          <>
            <ShopListingHero
              variant={heroVariant}
              title={resolvedTitle}
              eyebrow={resolvedEyebrow}
              lead={resolvedLead}
              compoundCount={compoundCount}
            />
            <div className="listing-toolbar-band section-wrap">
              <form
                className="shop-toolbar shop-toolbar--unified shop-toolbar--below-hero"
                role="search"
                onSubmit={onSearchSubmit}
              >
                <div className="shop-search-wrap">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></svg>
                  <input
                    ref={searchRef}
                    id="shop-search-input"
                    type="search"
                    placeholder={t('shop.searchPlaceholder')}
                    autoComplete="off"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label={t('common.search.label')}
                  />
                </div>
                <ShopToolbarControls
                  filters={filters}
                  category={category}
                  onCategoryChange={setCategoryFilter}
                  sort={sort}
                  onSortChange={setSort}
                  sortOptions={SORT_OPTIONS}
                />
              </form>
            </div>
          </>
        ) : null}

        <section
          className={`catalogue section-wrap shop-catalog${listingHero ? ' shop-catalog--listing' : ''}`}
          id="catalogue"
          aria-labelledby={enhanced ? 'all-products-title' : listingHero ? 'shop-title' : 'shop-title'}
          aria-describedby={enhanced ? 'home-banner-title' : undefined}
        >
          {!listingHero ? (
            <header className={`catalog-head${enhanced ? '' : ' catalog-head--tools-only'}`}>
              {enhanced ? (
                <Reveal as="h2" id="all-products-title" className="catalog-head__title" delay={0.05}>
                  {t('shop.researchCatalogue')}
                </Reveal>
              ) : null}
              <form
                className="shop-toolbar shop-toolbar--unified catalog-head__toolbar"
                role="search"
                onSubmit={onSearchSubmit}
              >
              <div className="shop-search-wrap">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></svg>
                <input
                  ref={searchRef}
                  id="shop-search-input"
                  type="search"
                  placeholder={t('shop.searchPlaceholder')}
                  autoComplete="off"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label={t('common.search.label')}
                />
              </div>
              <ShopToolbarControls
                filters={filters}
                category={category}
                onCategoryChange={setCategoryFilter}
                sort={sort}
                onSortChange={setSort}
                sortOptions={SORT_OPTIONS}
              />
            </form>
            </header>
          ) : null}

          <div
            className="product-grid vx-product-grid"
            id="product-grid"
            aria-busy={loading && visible.length === 0 ? 'true' : undefined}
          >
            {loading && visible.length === 0 ? (
              <ProductGridSkeleton count={9} label={t('shop.loading')} />
            ) : (
              visible.map((group, index) => (
                <ProductCard
                  key={group.dbId || group.compound}
                  group={group}
                  animateIn={enhanced}
                  staggerIndex={index}
                />
              ))
            )}
          </div>

          {!loading && visible.length === 0 && (
            <p className="shop-no-results">
              {t('shop.noResults')}{' '}
              <button type="button" onClick={() => { setQuery(''); setCategoryFilter('all') }}>{t('shop.reset')}</button>
            </p>
          )}

          <p className="catalogue-note">{t('shop.catalogueNote')}</p>
        </section>

        {enhanced && (
          <>
            <CoaHomeSection />
            <HomeQualitySection />
            <HomeFaqSection />
          </>
        )}

        <Reveal as="section" className="compliance section-wrap" id="research" aria-label={t('footer.disclaimer')}>
          <div className="compliance-panel">
            <div className="compliance-panel-glow" aria-hidden="true" />

            <div className="compliance-lead">
              <span className="compliance-eyebrow">
                <span className="compliance-glyph" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3l7 3v6c0 4.2-2.9 7.3-7 9-4.1-1.7-7-4.8-7-9V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>
                </span>
                {t('footer.disclaimer')}
              </span>
              <p>{t('shop.catalogueNote')}</p>
              <div className="compliance-links">
                <Link className="compliance-link is-primary" to="/lab-standards">{t('common.nav.labStandards')}</Link>
                <Link className="compliance-link" to="/coa">{t('common.nav.coa')}</Link>
                <Link className="compliance-link" to="/terms">{t('footer.terms')}</Link>
              </div>
            </div>

            <ul className="compliance-points">
              <li>
                <span className="compliance-point-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 3h6v4l3 5v9H6v-9l3-5V3Z" /><path d="M7 16h10" /></svg>
                </span>
                <span>
                  <strong>{t('shop.complianceResearch')}</strong>
                  <em>{t('shop.complianceResearchEm')}</em>
                </span>
              </li>
              <li>
                <span className="compliance-point-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></svg>
                </span>
                <span>
                  <strong>{t('shop.complianceNoHuman')}</strong>
                  <em>{t('shop.complianceNoHumanEm')}</em>
                </span>
              </li>
              <li>
                <span className="compliance-point-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
                </span>
                <span>
                  <strong>{t('shop.complianceDocs')}</strong>
                  <em>{t('shop.complianceDocsEm')}</em>
                </span>
              </li>
              <li>
                <span className="compliance-point-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v6l4 2" /><circle cx="12" cy="13" r="8" /></svg>
                </span>
                <span>
                  <strong>{t('shop.complianceShip')}</strong>
                  <em>{t('shop.complianceShipEm')}</em>
                </span>
              </li>
            </ul>
          </div>
        </Reveal>
      </main>
    </>
  )
}
