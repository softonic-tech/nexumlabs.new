import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { BUSINESS_EMAIL, whatsappHref } from '../lib/brand'
import { useT } from '../i18n/LocaleContext'
import WhatsAppIcon from '../components/WhatsAppIcon'

export default function Contact() {
  const t = useT()
  const contact = t('contact')

  useDocumentMeta({
    title: `${contact.heading} — ${t('common.brand')}`,
    description: contact.intro,
    bodyClass: 'page-shop page-contact',
  })

  return (
    <main className="contact-page">
      <header className="subpage-head section-wrap">
        <nav className="subpage-head__crumb" aria-label="Breadcrumb">
          <Link to="/">{t('shop.breadcrumbHome')}</Link>
          <span className="subpage-head__crumb-sep" aria-hidden="true">
            /
          </span>
          <span aria-current="page">{contact.title}</span>
        </nav>
        <p className="subpage-head__eyebrow">{contact.eyebrow || contact.title}</p>
        <h1 id="contact-page-title" className="subpage-head__title">
          {contact.heading}
        </h1>
        <p className="subpage-head__lead">{contact.intro}</p>
      </header>

      <section className="subpage-body section-wrap" aria-labelledby="contact-page-title">
        <div className="contact-layout">
          <aside className="contact-meta">
            <h2>WhatsApp</h2>
            <p className="contact-actions">
              <a className="whatsapp-cta" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={18} /> WhatsApp
              </a>
            </p>
            <h2>{contact.email}</h2>
            <p>
              <a href={`mailto:${BUSINESS_EMAIL}`}>{BUSINESS_EMAIL}</a>
            </p>
            <p className="micro-note">{t('footer.ships')}</p>
          </aside>
          <form className="contact-form" action="#" method="post" onSubmit={(event) => event.preventDefault()}>
            <label>
              {contact.name}
              <input type="text" name="name" autoComplete="name" required />
            </label>
            <label>
              {contact.email}
              <input type="email" name="email" autoComplete="email" required />
            </label>
            <label>
              {contact.message}
              <textarea name="message" rows={6} required />
            </label>
            <button className="button" type="submit">
              {contact.send}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}