import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageIntroHero from '../components/PageIntroHero'
import CertificateCard from '../components/CertificateCard'
import { CertificateListSkeleton } from '../components/Skeleton'
import { usePublishedCertificates } from '../hooks/usePublishedCertificates'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'

function matchesCoaSearch(certificate, query) {
  if (!query) return true
  const q = query.toLowerCase()
  const haystack = [
    certificate.sample,
    certificate.productName,
    certificate.productSlug,
    certificate.lotCode,
    certificate.verificationKey,
    certificate.laboratory,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

export default function CoaLibrary() {
  const t = useT()
  const coa = t('coa')
  const [params, setParams] = useSearchParams()
  const productFilter = params.get('product')?.trim().toLowerCase() || ''
  const [query, setQuery] = useState(() => params.get('q')?.trim() || '')
  const { items, loading, error } = usePublishedCertificates()

  const byProduct = useMemo(() => {
    if (!productFilter) return items
    return items.filter(
      (c) =>
        c.productSlug?.toLowerCase() === productFilter ||
        c.sample?.toLowerCase().includes(productFilter) ||
        c.productName?.toLowerCase().includes(productFilter),
    )
  }, [items, productFilter])

  const visible = useMemo(
    () => byProduct.filter((c) => matchesCoaSearch(c, query.trim())),
    [byProduct, query],
  )

  useDocumentMeta({
    title: `${coa.pageTitle || coa.title} — ${t('common.brand')}`,
    description: coa.heroLede || coa.lede,
    bodyClass: 'page-shop page-coa',
  })

  const onSearchSubmit = (event) => {
    event.preventDefault()
    const next = new URLSearchParams(params)
    const trimmed = query.trim()
    if (trimmed) next.set('q', trimmed)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  const filterSlot = productFilter ? (
    <p className="coa-toolbar-band__filter-note">
      {coa.byCompound} <strong>{productFilter}</strong>{' '}
      <Link to="/coa">{t('shop.reset')}</Link>
    </p>
  ) : null

  const heroSearch = (
    <form className="coa-hero-search" role="search" onSubmit={onSearchSubmit}>
      <label className="coa-hero-search__field">
        <span className="coa-hero-search__icon" aria-hidden="true">
          <img src="/assets/coa/icons/search.svg" alt="" width="18" height="18" decoding="async" />
        </span>
        <input
          type="search"
          className="coa-hero-search__input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={coa.searchPlaceholder}
          autoComplete="off"
          aria-label={coa.searchPlaceholder}
        />
      </label>
      <button type="submit" className="button coa-hero-search__submit">
        {t('common.search.submit')}
      </button>
    </form>
  )

  return (
    <main className="coa-page">
      <PageIntroHero
        variant="coa"
        titleId="coa-page-title"
        eyebrow={coa.eyebrow}
        title={coa.pageTitle || coa.title}
        lead={coa.heroLede || coa.lede}
        meta={coa.factVerifiable}
      />

      <section className="coa-toolbar-band section-wrap" aria-label={coa.searchPlaceholder}>
        {filterSlot ? <div className="coa-toolbar-band__filter">{filterSlot}</div> : null}
        {heroSearch}
      </section>

      <section className="coa-register section-wrap" aria-live="polite">
        {loading ? (
          <CertificateListSkeleton count={6} label={t('shop.loading')} />
        ) : null}
        {error && <p className="shop-no-results">{error}</p>}
        {!loading && !error && visible.length === 0 && (
          <p className="coa-page-empty">{coa.empty}</p>
        )}
        {!loading && visible.length > 0 && (
          <ul className="coa-list coa-list--register">
            {visible.map((certificate) => (
              <li key={certificate.id}>
                <CertificateCard certificate={certificate} variant="register" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}