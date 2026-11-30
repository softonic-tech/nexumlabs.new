import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { useT } from '../i18n/LocaleContext'
import AuthShell from '../components/AuthShell'
import AuthPasswordField from '../components/AuthPasswordField'

export default function Signup() {
  const t = useT()
  const signUp = t('signUp')
  const { toast } = useFeedback()

  useDocumentMeta({
    title: `${signUp.title} — ${t('common.brand')}`,
    description: signUp.lede,
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const { user, loading, signUp: authSignUp, resendSignupEmail, configured } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [awaitingVerify, setAwaitingVerify] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!loading && user) {
    return <Navigate to="/account" replace />
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (password !== confirm) {
      setError(signUp.errors?.passwordMismatch || 'Passwords do not match.')
      toast({ type: 'error', title: 'Passwords do not match' })
      return
    }
    if (password.length < 12) {
      setError(signUp.passwordHint)
      toast({ type: 'warn', title: 'Password too short', message: signUp.passwordHint })
      return
    }
    setBusy(true)
    toast({ type: 'info', title: 'Creating your account…', duration: 2500 })
    const result = await authSignUp({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.error || signUp.errors?.generic)
      toast({
        type: 'error',
        title: 'Could not create account',
        message: result.error || signUp.errors?.generic,
      })
      return
    }
    if (result.session) {
      toast({
        type: 'success',
        title: 'Account created',
        message: 'You’re signed in. Welcome to your account.',
      })
      navigate('/account', { replace: true })
      return
    }
    setAwaitingVerify(true)
    setInfo(signUp.successBody)
    toast({
      type: 'success',
      title: 'Check your inbox',
      message: 'We requested a confirmation email. If mail isn’t configured in Supabase, you can still sign in after an admin confirms the user.',
      duration: 8000,
    })
  }

  const onResend = async () => {
    setError('')
    setBusy(true)
    toast({ type: 'info', title: 'Resending confirmation…', duration: 2500 })
    const result = await resendSignupEmail(email)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      toast({ type: 'error', title: 'Could not resend email', message: result.error })
      return
    }
    setInfo(signUp.successBody)
    toast({
      type: 'success',
      title: 'Confirmation email resent',
      message: 'Check inbox and spam. If nothing arrives, Supabase email/SMTP may not be set up yet.',
      duration: 7000,
    })
  }

  return (
    <AuthShell
      eyebrow={t('common.account.signIn')}
      title={awaitingVerify ? signUp.successTitle : signUp.title}
      lead={awaitingVerify ? signUp.successBody : signUp.lede}
      footer={
        awaitingVerify ? (
          <>
            {signUp.successNext || 'After confirming, sign in to open your profile.'}{' '}
            <Link to="/login">{signUp.signInLink}</Link>
          </>
        ) : (
          <>
            {signUp.haveAccount} <Link to="/login">{signUp.signInLink}</Link>
          </>
        )
      }
    >
      {!configured && <p className="auth-banner is-warn">Supabase is not configured.</p>}

      {awaitingVerify ? (
        <div className="auth-shell__body">
          {info && <p className="auth-banner is-ok">{info}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <Link className="auth-submit" to="/login" style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}>
            {signUp.signInLink}
          </Link>
          <p className="auth-alt-actions">
            <button type="button" disabled={busy || !configured} onClick={onResend}>
              {busy ? signUp.busy : signUp.resendVerify || 'Resend confirmation email'}
            </button>
          </p>
        </div>
      ) : (
        <form className="auth-shell__body" onSubmit={onSubmit}>
          <label className="auth-field">
            <span className="auth-field__label">{signUp.firstName}</span>
            <input
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>

          <label className="auth-field">
            <span className="auth-field__label">{signUp.email}</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <AuthPasswordField
            label={signUp.password}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            hint={signUp.passwordHint}
            id="signup-password"
          />

          <AuthPasswordField
            label={signUp.confirmPassword || 'Confirm password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            id="signup-confirm"
          />

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="auth-submit" type="submit" disabled={busy || !configured}>
            {busy ? signUp.busy : signUp.submit}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
