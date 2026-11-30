import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n/LocaleContext'

export default function Signup() {
  const t = useT()
  const signUp = t('signUp')

  useDocumentMeta({
    title: `${signUp.title} — ${t('common.brand')}`,
    description: signUp.lede,
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const { user, loading, signUp: authSignUp, configured } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && user) {
    return <Navigate to="/account" replace />
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (password !== confirm) {
      setError(signUp.errors?.validation ?? 'Passwords do not match.')
      return
    }
    if (password.length < 12) {
      setError(signUp.passwordHint)
      return
    }
    setBusy(true)
    const result = await authSignUp({ email, password, fullName })
    setBusy(false)
    if (!result.ok) {
      setError(signUp.errors?.generic ?? result.error)
      return
    }
    if (result.session) {
      navigate('/account', { replace: true })
      return
    }
    setInfo(signUp.successBody)
  }

  return (
    <main id="content" className="content-page section-wrap auth-page">
      <p className="content-eyebrow">{t('common.menuAccount')}</p>
      <h1 className="content-title">{signUp.title}</h1>
      <p className="auth-lead">{signUp.lede}</p>

      {!configured && <p className="auth-banner is-warn">Supabase is not configured.</p>}

      <form className="auth-card" onSubmit={onSubmit}>
        <label className="field">
          <span>{signUp.firstName}</span>
          <input type="text" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </label>
        <label className="field">
          <span>{signUp.email}</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>{signUp.password}</span>
          <input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="micro-note">{signUp.passwordHint}</span>
        </label>
        <label className="field">
          <span>{signUp.password}</span>
          <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>

        {error && <p className="auth-error" role="alert">{error}</p>}
        {info && <p className="auth-banner">{info}</p>}

        <button className="checkout-submit" type="submit" disabled={busy || !configured}>
          {busy ? signUp.busy : signUp.submit}
        </button>

        <p className="auth-links">
          <Link to="/login">{signUp.signInLink}</Link>
        </p>
      </form>
    </main>
  )
}