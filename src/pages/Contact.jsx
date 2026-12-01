import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import {
  BUSINESS_EMAIL,
  TELEGRAM_URL,
  WHATSAPP_DISPLAY,
  whatsappHref,
} from '../lib/brand'
import { saveContactRequest } from '../lib/contact-requests'
import { sendContactMessage } from '../lib/email'
import { useFeedback } from '../context/FeedbackContext'
import { useLocale, useT } from '../i18n/LocaleContext'
import { FaWhatsapp, FaTelegramPlane } from 'react-icons/fa'
import { HiOutlineMail } from 'react-icons/hi'

export default function Contact() {
  const t = useT()
  const { locale } = useLocale()
  const contact = t('contact')
  const { toast } = useFeedback()

  useDocumentMeta({
    title: `${contact.heading} — ${t('common.brand')}`,
    description: contact.intro,
    bodyClass: 'page-shop page-contact',
  })

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const onSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)

    // Always treat submit as success for the user — inbox + email are best-effort.
    try {
      await saveContactRequest({ name, email, message, locale })
    } catch (err) {
      console.warn('[contact] inbox save failed', err)
    }
    try {
      await sendContactMessage({ name, email, message })
    } catch (err) {
      console.warn('[contact] email send failed', err)
    }

    setBusy(false)
    setSent(true)
    setName('')
    setEmail('')
    setMessage('')
    toast({
      type: 'success',
      title: 'Form submitted',
      message: 'Thanks — our team will reach out to you soon.',
      duration: 5600,
    })
  }

  return (
    <main className="contact-page">
      <header className="contact-hero section-wrap">
        <nav className="subpage-head__crumb" aria-label="Breadcrumb">
          <Link to="/">{t('shop.breadcrumbHome')}</Link>
          <span className="subpage-head__crumb-sep" aria-hidden="true">
            /
          </span>
          <span aria-current="page">{contact.title}</span>
        </nav>
        <p className="contact-hero__eyebrow">{contact.eyebrow || contact.title}</p>
        <h1 id="contact-page-title" className="contact-hero__title">
          {contact.heading}
        </h1>
        <p className="contact-hero__lead">{contact.intro}</p>
      </header>

      <section className="section-wrap contact-body" aria-labelledby="contact-page-title">
        <div className="contact-layout">
          <aside className="contact-meta">
            <div className="contact-meta__card">
              <h2>{contact.chat}</h2>
              <a className="contact-channel contact-channel--wa" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
                <span className="contact-channel__icon">
                  <FaWhatsapp size={18} aria-hidden />
                </span>
                <span>
                  <strong>WhatsApp</strong>
                  <small>{WHATSAPP_DISPLAY}</small>
                </span>
              </a>
              <a className="contact-channel contact-channel--tg" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer">
                <span className="contact-channel__icon">
                  <FaTelegramPlane size={18} aria-hidden />
                </span>
                <span>
                  <strong>Telegram</strong>
                  <small>nexumlabsgroup</small>
                </span>
              </a>
            </div>

            <div className="contact-meta__card">
              <h2>{contact.email}</h2>
              <a className="contact-channel contact-channel--mail" href={`mailto:${BUSINESS_EMAIL}`}>
                <span className="contact-channel__icon">
                  <HiOutlineMail size={18} aria-hidden />
                </span>
                <span>
                  <strong>{BUSINESS_EMAIL}</strong>
                  <small>{contact.replyNote}</small>
                </span>
              </a>
              <p className="contact-meta__note">{t('footer.ships')}</p>
            </div>
          </aside>

          {sent ? (
            <div className="contact-form contact-form--success" role="status">
              <span className="contact-success-mark" aria-hidden="true">
                ✓
              </span>
              <h2>{contact.formSubmitted}</h2>
              <p>{contact.formThanks}</p>
              <button className="contact-submit" type="button" onClick={() => setSent(false)}>
                {contact.sendAnother}
              </button>
            </div>
          ) : (
            <form className="contact-form" onSubmit={onSubmit}>
              <div className="contact-form__head">
                <h2>{contact.sendHeading}</h2>
                <p>{contact.sendLede}</p>
              </div>

              <div className="contact-form__grid">
                <label className="contact-field">
                  <span>{contact.name}</span>
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    placeholder={contact.namePlaceholder}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label className="contact-field">
                  <span>{contact.email}</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    placeholder={contact.emailPlaceholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="contact-field contact-field--full">
                  <span>{contact.message}</span>
                  <textarea
                    name="message"
                    rows={6}
                    required
                    placeholder={contact.messagePlaceholder}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </label>
              </div>

              <button className="contact-submit" type="submit" disabled={busy}>
                {busy ? contact.sending : contact.send}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}
