import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HiOutlineChevronDown, HiOutlineSearch } from 'react-icons/hi'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'

export default function Faq() {
  const t = useT()
  const faq = t('faq')

  useDocumentMeta({
    title: `${faq.title} — ${t('common.brand')}`,
    description: faq.description,
    bodyClass: 'page-shop page-faq',
  })

  const items = Array.isArray(faq.items) ? faq.items : []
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

  return (
    <main className="faq-page">
      <div className="faq-shell section-wrap">
        <header className="faq-hero">
          <nav className="faq-crumb" aria-label="Breadcrumb">
            <Link to="/">{t('shop.breadcrumbHome')}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">FAQ</span>
          </nav>
          <h1 id="faq-page-title">FAQ</h1>
          <p>Quick answers about shipping, testing, certificates, and orders.</p>
        </header>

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

        <section className="faq-panel" aria-labelledby="faq-page-title">
          {filtered.length === 0 ? (
            <div className="faq-empty" role="status">
              <p>{faq.empty}</p>
              <button type="button" onClick={() => setQuery('')}>
                Clear search
              </button>
            </div>
          ) : (
            <ul className="faq-list">
              {filtered.map((item, index) => {
                const key = item.question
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
          )}
        </section>

        <p className="faq-foot">
          Need more help? <Link to="/contact">Contact us</Link>
        </p>
      </div>
    </main>
  )
}
