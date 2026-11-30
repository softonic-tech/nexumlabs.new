import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { useT } from '../i18n/LocaleContext'
import AuthShell from '../components/AuthShell'
import AuthPasswordField from '../components/AuthPasswordField'

export default function UpdatePassword() {
  const t = useT()
  const signUp = t('signUp')
  const signIn = t('signIn')
  const { toast, confirm } = useFeedback()

  useDocumentMeta({
    title: `${signIn.newPasswordTitle || 'New password'} — ${t('common.brand')}`,
    description: signUp.passwordHint,
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const { user, loading, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && !user) {
    return <Navigate to="/login?next=/update-password" replace />
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (password !== confirmPass) {
      setError(signUp.errors?.passwordMismatch || 'Passwords do not match.')
      toast({ type: 'error', title: 'Passwords do not match' })
      return
    }
    if (password.length < 6) {
      setError(signUp.passwordHint)
      toast({ type: 'warn', title: 'Password too short', message: signUp.passwordHint })
      return
    }

    const ok = await confirm({
      title: 'Update your password?',
      message: 'You’ll use this new password the next time you sign in.',
      confirmLabel: 'Yes, update password',
      cancelLabel: 'Cancel',
    })
    if (!ok) return

    setBusy(true)
    toast({ type: 'info', title: 'Updating password…', duration: 2000 })
    const result = await updatePassword(password)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      toast({ type: 'error', title: 'Password not updated', message: result.error })
      return
    }
    toast({
      type: 'success',
      title: 'Password updated',
      message: 'Your new password is saved. Redirecting to your account…',
    })
    navigate('/account?tab=security', { replace: true })
  }

  return (
    <AuthShell
      eyebrow={t('common.account.signIn')}
      title={signIn.newPasswordTitle || 'New password'}
      lead={signUp.passwordHint}
      footer={<Link to="/account?tab=security">{t('common.account.dashboard')}</Link>}
    >
      <form className="auth-shell__body" onSubmit={onSubmit}>
        <AuthPasswordField
          label={signIn.newPasswordLabel || 'New password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={6}
          id="update-password"
        />
        <AuthPasswordField
          label={signUp.confirmPassword || 'Confirm password'}
          value={confirmPass}
          onChange={(e) => setConfirmPass(e.target.value)}
          autoComplete="new-password"
          minLength={6}
          id="update-confirm"
        />

        {error && <p className="auth-error" role="alert">{error}</p>}

        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'Saving…' : signIn.updatePassword || 'Update password'}
        </button>
      </form>
    </AuthShell>
  )
}
