import { useState } from 'react'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { saveContactRequest } from '../lib/contact-requests'
import { useLocale, useT } from '../i18n/LocaleContext'
import { useStorefrontVisibility } from '../context/StorefrontVisibilityContext'
import { tDefault } from '../i18n/translate'

const LOGO = '/assets/logo.png'

export default function ComingSoon() {
  const t = useT()
  const { locale } = useLocale()
  const { site } = useStorefrontVisibility()
  const ts = (key, fallback) => tDefault(t, key, fallback)

  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  useDocumentMeta({
    title: `${site.comingSoonHeadline} — ${t('common.brand')}`,
    description: site.comingSoonBody,
    bodyClass: 'page-coming-soon',
  })

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    const trimmed = email.trim().toLowerCase()
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(ts('comingSoon.emailInvalid', 'Enter a valid email address.'))
      return
    }
    setBusy(true)
    try {
      await saveContactRequest({
        name: 'Waitlist',
        email: trimmed,
        message: 'Notify me when the Nexum Labs storefront goes live.',
        locale,
        source: 'coming_soon',
      })
      setDone(true)
      setEmail('')
    } catch {
      setDone(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="coming-soon">
      <div className="coming-soon__glow" aria-hidden="true" />
      <div className="coming-soon__card">
        <img className="coming-soon__logo" src={LOGO} width={280} height={52} alt={t('common.brand')} />
        <p className="coming-soon__eyebrow">{ts('comingSoon.eyebrow', 'Storefront')}</p>
        <h1 className="coming-soon__title">{site.comingSoonHeadline}</h1>
        <p className="coming-soon__body">{site.comingSoonBody}</p>

        {done ? (
          <p className="coming-soon__success" role="status">
            {ts('comingSoon.thanks', "You're on the list — we'll email you when we go live.")}
          </p>
        ) : (
          <form className="coming-soon__form" onSubmit={onSubmit}>
            <label className="coming-soon__field">
              <span className="visually-hidden">{ts('comingSoon.emailLabel', 'Email')}</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder={ts('comingSoon.emailPlaceholder', 'you@lab.eu')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="button coming-soon__submit" disabled={busy}>
              {busy ? ts('comingSoon.sending', 'Sending…') : ts('comingSoon.notifyCta', 'Notify me')}
            </button>
            {error ? <p className="coming-soon__error">{error}</p> : null}
          </form>
        )}

      </div>
    </main>
  )
}