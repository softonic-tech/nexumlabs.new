import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { useT } from '../i18n/LocaleContext'
import AuthShell from '../components/AuthShell'

export default function AuthCallback() {
  const t = useT()
  const copy = t('verifyEmail') || {}
  const { toast } = useFeedback()

  useDocumentMeta({
    title: `${copy.title || 'Confirm email'} — ${t('common.brand')}`,
    description: copy.working || 'Confirming your email…',
    bodyClass: 'page-content page-auth',
  })

  const navigate = useNavigate()
  const { completeEmailLink, configured } = useAuth()
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!configured) {
        setError('Supabase is not configured.')
        toast({ type: 'error', title: 'Auth is not configured' })
        return
      }
      const result = await completeEmailLink()
      if (cancelled) return
      if (!result.ok) {
        setError(result.error || copy.error || 'Verification failed.')
        toast({
          type: 'error',
          title: 'Link expired or invalid',
          message: result.error || copy.error,
        })
        return
      }
      setDone(true)
      toast({
        type: 'success',
        title: 'Email confirmed',
        message: 'Taking you to your account…',
      })
      navigate('/account', { replace: true })
    })()
    return () => {
      cancelled = true
    }
  }, [completeEmailLink, configured, copy.error, navigate, toast])

  return (
    <AuthShell
      eyebrow={t('common.account.signIn')}
      title={copy.title || 'Confirm email'}
      lead={
        error
          ? undefined
          : done
            ? copy.success || 'Email confirmed. Redirecting…'
            : copy.working || 'Confirming your email…'
      }
      footer={
        error ? (
          <>
            <Link to="/login">{t('signUp.signInLink')}</Link>
            {' · '}
            <Link to="/signup">{t('signIn.createAccount')}</Link>
          </>
        ) : null
      }
    >
      {error ? (
        <p className="auth-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="auth-banner">{done ? copy.success : copy.working}</p>
      )}
    </AuthShell>
  )
}
