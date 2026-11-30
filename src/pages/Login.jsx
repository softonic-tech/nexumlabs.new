import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { useT } from '../i18n/LocaleContext'
import AuthShell from '../components/AuthShell'
import AuthPasswordField from '../components/AuthPasswordField'

export default function Login() {
  const t = useT()
  const signIn = t('signIn')
  const { toast } = useFeedback()

  useDocumentMeta({
    title: `${signIn.title} — ${t('common.brand')}`,
    description: signIn.lede,
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/account'
  const {
    user,
    loading,
    mfaRequired,
    mfaFactorId,
    configured,
    signIn: authSignIn,
    sendEmailOtp,
    verifyEmailOtp,
    verifyTotp,
  } = useAuth()

  // Simple default: password. OTP / MFA only when needed.
  const [mode, setMode] = useState('password') // password | otp | mfa
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [factorId, setFactorId] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!mfaRequired) return
    setMode('mfa')
    if (mfaFactorId) setFactorId(mfaFactorId)
  }, [mfaRequired, mfaFactorId])

  if (!loading && user && !mfaRequired) {
    return <Navigate to={next.startsWith('/') ? next : '/account'} replace />
  }

  const finishOk = () => {
    navigate(next.startsWith('/') ? next : '/account', { replace: true })
  }

  const handleMfaIfNeeded = (result) => {
    if (result.needsMfa) {
      setFactorId(result.factorId)
      setCode('')
      setMode('mfa')
      return true
    }
    return false
  }

  const onPasswordSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await authSignIn(email.trim(), password)
    setBusy(false)
    if (!result.ok) {
      const msg = result.error || signIn.errors?.credentials || signIn.errors?.generic
      setError(msg)
      toast({ type: 'error', title: 'Sign-in failed', message: msg })
      return
    }
    if (handleMfaIfNeeded(result)) {
      toast({
        type: 'info',
        title: 'Extra verification needed',
        message: 'Enter the code from your authenticator app.',
      })
      return
    }
    toast({ type: 'success', title: 'Signed in', message: 'Welcome back.' })
    finishOk()
  }

  const onSendOtp = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    toast({ type: 'info', title: 'Sending sign-in code…', duration: 2500 })
    const result = await sendEmailOtp(email.trim())
    setBusy(false)
    if (!result.ok) {
      const msg = result.error || signIn.errors?.generic
      setError(msg)
      toast({ type: 'error', title: 'Could not send code', message: msg })
      return
    }
    setOtpSent(true)
    toast({
      type: 'success',
      title: 'Code requested',
      message: 'If that email has an account, a 6-digit code is on its way. Check spam if needed.',
      duration: 6500,
    })
  }

  const onVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await verifyEmailOtp(email.trim(), code)
    setBusy(false)
    if (!result.ok) {
      const msg = result.error || signIn.errors?.code
      setError(msg)
      toast({ type: 'error', title: 'Invalid code', message: msg })
      return
    }
    if (handleMfaIfNeeded(result)) {
      toast({
        type: 'info',
        title: 'Extra verification needed',
        message: 'Enter the code from your authenticator app.',
      })
      return
    }
    toast({ type: 'success', title: 'Signed in', message: 'Welcome back.' })
    finishOk()
  }

  const onVerifyMfa = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await verifyTotp(factorId, code)
    setBusy(false)
    if (!result.ok) {
      const msg = result.error || signIn.errors?.code
      setError(msg)
      toast({ type: 'error', title: 'Invalid authenticator code', message: msg })
      return
    }
    toast({ type: 'success', title: 'Signed in', message: 'Two-factor verification complete.' })
    finishOk()
  }

  const lead =
    mode === 'mfa'
      ? signIn.twoFactorLede
      : mode === 'otp'
        ? otpSent
          ? signIn.codeLede
          : signIn.emailLede
        : signIn.lede

  return (
    <AuthShell
      eyebrow={t('common.account.signIn')}
      title={mode === 'mfa' ? signIn.totpLabel : signIn.title}
      lead={lead}
      footer={
        mode === 'mfa' ? null : (
          <>
            {signIn.noAccount || "Don't have an account?"}{' '}
            <Link to="/signup">{signIn.createAccount}</Link>
          </>
        )
      }
    >
      {!configured && <p className="auth-banner is-warn">Supabase is not configured.</p>}

      {mode === 'password' && (
        <form className="auth-shell__body" onSubmit={onPasswordSubmit}>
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

          <AuthPasswordField
            label={signIn.password}
            labelExtra={
              <Link to="/forgot-password">{signIn.forgotPassword || 'Forgot password?'}</Link>
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            minLength={6}
            id="login-password"
          />

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button className="auth-submit" type="submit" disabled={busy || !configured}>
            {busy ? signIn.busy : signIn.submit}
          </button>

          <p className="auth-alt-actions">
            <button
              type="button"
              onClick={() => {
                setMode('otp')
                setError('')
                setOtpSent(false)
                setCode('')
              }}
            >
              {signIn.emailCode}
            </button>
          </p>
        </form>
      )}

      {mode === 'otp' && !otpSent && (
        <form className="auth-shell__body" onSubmit={onSendOtp}>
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

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button className="auth-submit" type="submit" disabled={busy || !configured}>
            {busy ? signIn.sendingCode : signIn.continue}
          </button>

          <p className="auth-alt-actions">
            <button
              type="button"
              onClick={() => {
                setMode('password')
                setError('')
              }}
            >
              {signIn.usePassword}
            </button>
          </p>
        </form>
      )}

      {mode === 'otp' && otpSent && (
        <form className="auth-shell__body" onSubmit={onVerifyOtp}>
          <div className="auth-email-chip">
            <span>
              <strong>{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false)
                setCode('')
                setError('')
              }}
            >
              {signIn.changeEmail}
            </button>
          </div>

          <label className="auth-field auth-code-input">
            <span className="auth-field__label">{signIn.codeLabel}</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              minLength={6}
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button className="auth-submit" type="submit" disabled={busy || !configured}>
            {busy ? signIn.busy : signIn.submit}
          </button>

          <p className="auth-alt-actions">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setError('')
                setBusy(true)
                toast({ type: 'info', title: 'Sending another code…', duration: 2500 })
                const result = await sendEmailOtp(email.trim())
                setBusy(false)
                if (!result.ok) {
                  const msg = result.error || signIn.errors?.generic
                  setError(msg)
                  toast({ type: 'error', title: 'Could not resend code', message: msg })
                  return
                }
                toast({
                  type: 'success',
                  title: 'Code resent',
                  message: 'Check your inbox (and spam) for a new 6-digit code.',
                })
              }}
            >
              {signIn.resendCode}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('password')
                setError('')
                setOtpSent(false)
                setCode('')
              }}
            >
              {signIn.usePassword}
            </button>
          </p>
        </form>
      )}

      {mode === 'mfa' && (
        <form className="auth-shell__body" onSubmit={onVerifyMfa}>
          <label className="auth-field auth-code-input">
            <span className="auth-field__label">{signIn.totpLabel}</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              minLength={6}
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button className="auth-submit" type="submit" disabled={busy || !configured}>
            {busy ? signIn.busy : signIn.submit}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
