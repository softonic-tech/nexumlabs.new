import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HiOutlineChevronDown, HiOutlineSearch } from 'react-icons/hi'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import FaqAccordionList from '../components/FaqAccordionList'
import { useFaqByScope } from '../hooks/useFaqEntries'
import { FAQ_SCOPES } from '../lib/storefront-api'

export default function Faq() {
  const t = useT()
  const faq = t('faq')
  const { items, loading, error } = useFaqByScope(FAQ_SCOPES.page)

  useDocumentMeta({
    title: `${faq.title} — ${t('common.brand')}`,
    description: faq.description,
    bodyClass: 'page-shop page-faq',
  })

  const [query, setQuery] = useState('')
  const [openKey, setOpenKey] = useState(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        String(item.question || '')
          .toLowerCase()
          .includes(q) ||
        String(item.answer || '')
          .toLowerCase()
          .includes(q),
    )
  }, [items, query])

  const showSearch = !loading && items.length > 0

  return (
    <main className="faq-page">
      <div className="faq-shell section-wrap">
        <header className="faq-hero">
          <nav className="faq-crumb" aria-label="Breadcrumb">
            <Link to="/">{t('shop.breadcrumbHome')}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">FAQ</span>
          </nav>
          <h1 id="faq-page-title">{faq.title || 'FAQ'}</h1>
          <p>{faq.description}</p>
        </header>

        {showSearch ? (
          <label className="faq-search">
            <HiOutlineSearch size={18} aria-hidden className="faq-search__icon" />
            <span className="visually-hidden">{faq.searchPlaceholder}</span>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setOpenKey(null)
              }}
              placeholder={faq.searchPlaceholder || 'Search questions'}
              autoComplete="off"
            />
          </label>
        ) : null}

        <section className="faq-panel" aria-labelledby="faq-page-title" aria-busy={loading}>
          {loading ? (
            <p className="faq-empty" role="status">
              {t('shop.loading')}
            </p>
          ) : null}

          {!loading && error ? (
            <div className="faq-empty" role="alert">
              <p>{error}</p>
            </div>
          ) : null}

          {!loading && !error && items.length === 0 ? (
            <div className="faq-empty" role="status">
              <p>{faq.empty}</p>
            </div>
          ) : null}

          {!loading && filtered.length === 0 && items.length > 0 ? (
            <div className="faq-empty" role="status">
              <p>{faq.empty}</p>
              <button type="button" onClick={() => setQuery('')}>
                Clear search
              </button>
            </div>
          ) : null}

          {!loading && filtered.length > 0 ? (
            query.trim() ? (
              <ul className="faq-list">
                {filtered.map((item, index) => {
                  const key = `${item.question}-${index}`
                  const isOpen = openKey === key
                  const panelId = `faq-a-${index}`
                  return (
                    <li key={key} className={isOpen ? 'is-open' : undefined}>
                      <button
                        type="button"
                        className="faq-q"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenKey((prev) => (prev === key ? null : key))}
                      >
                        <span>{item.question}</span>
                        <HiOutlineChevronDown size={18} aria-hidden className="faq-q__icon" />
                      </button>
                      <div id={panelId} className="faq-a" hidden={!isOpen}>
                        <p>{item.answer}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <FaqAccordionList items={filtered} variant="page" idPrefix="faq-page" />
            )
          ) : null}
        </section>

        <p className="faq-foot">
          {faq.needHelp} <Link to="/contact">{faq.contactUs}</Link>
        </p>
      </div>
    </main>
  )
}