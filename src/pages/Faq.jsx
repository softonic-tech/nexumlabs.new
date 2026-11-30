import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { whatsappHref } from '../lib/brand'
import { useT } from '../i18n/LocaleContext'
import WhatsAppIcon from '../components/WhatsAppIcon'

export default function Faq() {
  const t = useT()
  const faq = t('faq')

  useDocumentMeta({
    title: `${faq.title} — ${t('common.brand')}`,
    description: faq.description,
    bodyClass: 'page-shop page-faq',
  })

  const items = Array.isArray(faq.items) ? faq.items : []

  const topicMeta =
    items.length > 0 && faq.topicMeta ? t('faq.topicMeta', { count: items.length }) : null

  return (
    <main className="faq-page">
      <header className="subpage-head section-wrap">
        <nav className="subpage-head__crumb" aria-label="Breadcrumb">
          <Link to="/">{t('shop.breadcrumbHome')}</Link>
          <span className="subpage-head__crumb-sep" aria-hidden="true">
            /
          </span>
          <span aria-current="page">{faq.title}</span>
        </nav>
        {faq.eyebrow ? <p className="subpage-head__eyebrow">{faq.eyebrow}</p> : null}
        <h1 id="faq-page-title" className="subpage-head__title">
          {faq.title}
        </h1>
        {faq.description ? <p className="subpage-head__lead">{faq.description}</p> : null}
        {topicMeta ? <p className="subpage-head__meta">{topicMeta}</p> : null}
      </header>

      <section className="subpage-body faq-register section-wrap" aria-labelledby="faq-page-title">
        {items.length === 0 ? (
          <p className="faq-page-empty">{faq.empty}</p>
        ) : (
          <ul className="faq-list faq-list--register">
            {items.map((item) => (
              <li key={item.question}>
                <details className="faq-register-card">
                  <summary className="faq-register-card__question">{item.question}</summary>
                  <p className="faq-register-card__answer">{item.answer}</p>
                </details>
              </li>
            ))}
          </ul>
        )}

        <aside className="faq-page-footer">
          <h2 className="faq-page-footer__title">{t('footer.disclaimer')}</h2>
          <p className="faq-page-footer__text">{t('footer.blurb')}</p>
          <p className="faq-page-footer__actions">
            <a className="whatsapp-cta" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={18} /> WhatsApp
            </a>
            <Link className="button" to="/contact">
              {t('contact.title')}
            </Link>
          </p>
        </aside>
      </section>
    </main>
  )
}