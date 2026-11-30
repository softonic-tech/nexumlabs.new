import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { useT } from '../i18n/LocaleContext'
import AuthShell from '../components/AuthShell'

export default function ForgotPassword() {
  const t = useT()
  const signIn = t('signIn')
  const { toast } = useFeedback()

  useDocumentMeta({
    title: `${signIn.forgotPassword || 'Forgot password?'} — ${t('common.brand')}`,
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
    toast({
      type: 'info',
      title: 'Sending reset link…',
      message: 'Please wait a moment.',
      duration: 2500,
    })
    const result = await resetPassword(email.trim())
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      toast({
        type: 'error',
        title: 'Could not send reset email',
        message: result.error || 'Try again in a minute.',
      })
      return
    }
    setSent(true)
    toast({
      type: 'success',
      title: 'Reset email requested',
      message: `If an account exists for ${email.trim()}, a reset link is on its way. Check inbox and spam.`,
      duration: 7000,
    })
  }

  return (
    <AuthShell
      eyebrow={t('common.account.signIn')}
      title={signIn.resetTitle || 'Reset password'}
      lead={
        sent
          ? signIn.resetSent || 'If an account exists for that email, a reset link is on its way.'
          : signIn.resetLede || 'We will email you a secure link to choose a new password.'
      }
      footer={
        <>
          <Link to="/login">{signIn.backToSignIn || 'Back to sign in'}</Link>
        </>
      }
    >
      {sent ? (
        <div className="auth-shell__body">
          <p className="auth-banner is-ok" role="status">
            {signIn.resetSent || 'If an account exists for that email, a reset link is on its way.'}
          </p>
          <p className="auth-field__hint">
            Didn’t get it? Check spam, wait a minute, then try again — or contact support if mail never arrives (SMTP must be set in Supabase).
          </p>
          <button
            className="auth-submit"
            type="button"
            disabled={busy || !configured}
            onClick={() => {
              setSent(false)
              setError('')
            }}
          >
            Send again
          </button>
        </div>
      ) : (
        <form className="auth-shell__body" onSubmit={onSubmit}>
          {!configured && <p className="auth-banner is-warn">Supabase is not configured.</p>}

          <label className="auth-field">
            <span className="auth-field__label">{signIn.email}</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="auth-submit" type="submit" disabled={busy || !configured}>
            {busy ? signIn.sendingCode || 'Sending…' : signIn.resetSubmit || 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
