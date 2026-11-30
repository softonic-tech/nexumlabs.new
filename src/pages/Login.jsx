import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n/LocaleContext'

export default function Login() {
  const t = useT()
  const signIn = t('signIn')

  useDocumentMeta({
    title: `${signIn.title} — ${t('common.brand')}`,
    description: signIn.lede,
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/account'
  const { user, loading, signIn: authSignIn, configured } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && user) {
    return <Navigate to={next.startsWith('/') ? next : '/account'} replace />
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await authSignIn(email, password)
    setBusy(false)
    if (!result.ok) {
      setError(signIn.errors?.generic ?? result.error)
      return
    }
    navigate(next.startsWith('/') ? next : '/account', { replace: true })
  }

  return (
    <main id="content" className="content-page section-wrap auth-page">
      <p className="content-eyebrow">{t('common.menuAccount')}</p>
      <h1 className="content-title">{signIn.title}</h1>
      <p className="auth-lead">{signIn.lede}</p>

      {!configured && (
        <p className="auth-banner is-warn">Supabase is not configured.</p>
      )}

      <form className="auth-card" onSubmit={onSubmit}>
        <label className="field">
          <span>{signIn.email}</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          <span>{signIn.password}</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <p className="auth-error" role="alert">{error}</p>}

        <button className="checkout-submit" type="submit" disabled={busy || !configured}>
          {busy ? signIn.busy : signIn.submit}
        </button>

        <p className="auth-links">
          <Link to="/forgot-password">{signIn.usePassword}</Link>
          <Link to="/signup">{signIn.createAccount}</Link>
        </p>
      </form>
    </main>
  )
}