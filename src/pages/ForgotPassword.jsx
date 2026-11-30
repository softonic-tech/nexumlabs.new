import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n/LocaleContext'

export default function ForgotPassword() {
  const t = useT()
  useDocumentMeta({
    title: `${t('signIn.title')} — ${t('common.brand')}`,
    description: t('signIn.lede'),
    bodyClass: 'page-content page-auth',
  })

  const { resetPassword, configured } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await resetPassword(email)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setSent(true)
  }

  return (
    <main id="content" className="content-page section-wrap auth-page">
      <p className="content-eyebrow">ACCOUNT</p>
      <h1 className="content-title">Reset password</h1>
      <p className="auth-lead">We will email you a secure link to choose a new password.</p>

      {sent ? (
        <div className="auth-card auth-success">
          <p>If an account exists for that email, a reset link is on its way.</p>
          <p className="auth-links">
            <Link to="/login">Back to sign in</Link>
          </p>
        </div>
      ) : (
        <form className="auth-card" onSubmit={onSubmit}>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="checkout-submit" type="submit" disabled={busy || !configured}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>

          <p className="auth-links">
            <Link to="/login">Back to sign in</Link>
          </p>
        </form>
      )}
    </main>
  )
}
