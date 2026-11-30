import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n/LocaleContext'

export default function UpdatePassword() {
  const t = useT()
  useDocumentMeta({
    title: `${t('signIn.password')} — ${t('common.brand')}`,
    description: t('signUp.passwordHint'),
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const { user, loading, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && !user) {
    return <Navigate to="/login?next=/update-password" replace />
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    navigate('/account', { replace: true })
  }

  return (
    <main id="content" className="content-page section-wrap auth-page">
      <p className="content-eyebrow">ACCOUNT</p>
      <h1 className="content-title">New password</h1>
      <p className="auth-lead">{t('signUp.passwordHint')}</p>

      <form className="auth-card" onSubmit={onSubmit}>
        <label className="field">
          <span>New password</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Confirm password</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>

        {error && <p className="auth-error" role="alert">{error}</p>}

        <button className="checkout-submit" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Update password'}
        </button>

        <p className="auth-links">
          <Link to="/account">Cancel</Link>
        </p>
      </form>
    </main>
  )
}
