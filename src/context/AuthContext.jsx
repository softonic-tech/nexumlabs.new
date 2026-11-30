import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  clearExpiredAuthSession,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase'

const AuthContext = createContext(null)

function siteOrigin() {
  if (typeof window === 'undefined') return ''
  return window.location.origin
}

async function fetchProfile(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('id,email,full_name,phone,shipping,points,created_at')
    .eq('id', userId)
    .maybeSingle()
  if (error) {
    console.error('Profile fetch failed:', error.message)
    return null
  }
  return data
}

async function getMfaRequirement() {
  if (!supabase) return { needsMfa: false }
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error || !data) return { needsMfa: false }
  const needsMfa = data.nextLevel === 'aal2' && data.currentLevel !== 'aal2'
  if (!needsMfa) return { needsMfa: false }

  const { data: factors } = await supabase.auth.mfa.listFactors()
  const totp = factors?.totp?.find((f) => f.status === 'verified') || factors?.totp?.[0]
  if (!totp) return { needsMfa: false }
  return { needsMfa: true, factorId: totp.id }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mfaRequired, setMfaRequired] = useState(false)
  const [mfaFactorId, setMfaFactorId] = useState('')

  const syncProfile = useCallback(async (user) => {
    if (!user) {
      setProfile(null)
      return null
    }
    const row = await fetchProfile(user.id)
    setProfile(row)
    return row
  }, [])

  const syncMfaGate = useCallback(async (user) => {
    if (!user) {
      setMfaRequired(false)
      setMfaFactorId('')
      return { needsMfa: false }
    }
    const mfa = await getMfaRequirement()
    setMfaRequired(Boolean(mfa.needsMfa))
    setMfaFactorId(mfa.factorId || '')
    return mfa
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return undefined
    }

    let mounted = true

    ;(async () => {
      await clearExpiredAuthSession()
      if (!mounted) return
      const { data } = await supabase.auth.getSession()
      if (!mounted) return
      setSession(data.session)
      await syncProfile(data.session?.user)
      await syncMfaGate(data.session?.user)
      if (mounted) setLoading(false)
    })()

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next)
      await syncProfile(next?.user)
      await syncMfaGate(next?.user)
      setLoading(false)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [syncProfile, syncMfaGate])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) return { ok: false, error: error.message }

    const mfa = await syncMfaGate(data.user)
    if (mfa.needsMfa) {
      return { ok: true, needsMfa: true, factorId: mfa.factorId }
    }
    return { ok: true }
  }, [syncMfaGate])

  const sendEmailOtp = useCallback(async (email) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${siteOrigin()}/auth/callback`,
      },
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }, [])

  const verifyEmailOtp = useCallback(async (email, token) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: String(token || '').trim(),
      type: 'email',
    })
    if (error) return { ok: false, error: error.message }

    const mfa = await syncMfaGate(data.user)
    if (mfa.needsMfa) {
      return { ok: true, needsMfa: true, factorId: mfa.factorId }
    }
    return { ok: true }
  }, [syncMfaGate])

  const verifyTotp = useCallback(async (factorId, code) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    })
    if (challengeError) return { ok: false, error: challengeError.message }

    const { data, error } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: String(code || '').trim(),
    })
    if (error) return { ok: false, error: error.message }
    await syncMfaGate(data?.user)
    return { ok: true }
  }, [syncMfaGate])

  const listMfaFactors = useCallback(async () => {
    if (!supabase) return { ok: false, error: 'Auth is not configured.', factors: [] }
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) return { ok: false, error: error.message, factors: [] }
    return { ok: true, factors: data?.totp || [] }
  }, [])

  const enrollTotp = useCallback(async () => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Authenticator app',
    })
    if (error) return { ok: false, error: error.message }
    return {
      ok: true,
      factorId: data.id,
      qrCode: data.totp?.qr_code,
      secret: data.totp?.secret,
      uri: data.totp?.uri,
    }
  }, [])

  const confirmTotpEnrollment = useCallback(async (factorId, code) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    })
    if (challengeError) return { ok: false, error: challengeError.message }

    const { error } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: String(code || '').trim(),
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }, [])

  const unenrollTotp = useCallback(async (factorId) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { error } = await supabase.auth.mfa.unenroll({ factorId })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }, [])

  const resendSignupEmail = useCallback(async (email) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${siteOrigin()}/auth/callback` },
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }, [])

  const completeEmailLink = useCallback(async () => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }

    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const code = params.get('code')
    const tokenHash = params.get('token_hash') || hashParams.get('token_hash')
    const type = params.get('type') || hashParams.get('type') || 'email'

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (error) return { ok: false, error: error.message }
      return { ok: true }
    }

    if (tokenHash) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      })
      if (error) return { ok: false, error: error.message }
      return { ok: true }
    }

    const { data } = await supabase.auth.getSession()
    if (data.session) return { ok: true }
    return { ok: false, error: 'No verification token found in this link.' }
  }, [])

  const signUp = useCallback(async ({ email, password, fullName }) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${siteOrigin()}/auth/callback`,
      },
    })
    if (error) return { ok: false, error: error.message }
    if (data.session) {
      await syncProfile(data.session.user)
      return { ok: true, session: true }
    }
    return {
      ok: true,
      session: false,
      message: 'Check your email to confirm your account, then sign in.',
    }
  }, [syncProfile])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setProfile(null)
  }, [])

  const updateProfile = useCallback(async (patch) => {
    if (!supabase || !session?.user) {
      return { ok: false, error: 'You must be signed in.' }
    }
    const shipping = patch.shipping || profile?.shipping || {}
    const payload = {
      full_name: patch.full_name ?? profile?.full_name ?? '',
      phone: patch.phone ?? profile?.phone ?? '',
      shipping,
      updated_at: new Date().toISOString(),
    }
    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', session.user.id)
      .select('id,email,full_name,phone,shipping,points,created_at')
      .maybeSingle()
    if (error) return { ok: false, error: error.message }
    setProfile(data)
    return { ok: true, profile: data }
  }, [session, profile])

  const resetPassword = useCallback(async (email) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${siteOrigin()}/update-password`,
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }, [])

  const updatePassword = useCallback(async (password) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }, [])

  const refreshProfile = useCallback(async () => {
    return syncProfile(session?.user)
  }, [session, syncProfile])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      mfaRequired,
      mfaFactorId,
      configured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      updateProfile,
      resetPassword,
      updatePassword,
      refreshProfile,
      sendEmailOtp,
      verifyEmailOtp,
      verifyTotp,
      listMfaFactors,
      enrollTotp,
      confirmTotpEnrollment,
      unenrollTotp,
      resendSignupEmail,
      completeEmailLink,
    }),
    [
      session,
      profile,
      loading,
      mfaRequired,
      mfaFactorId,
      signIn,
      signUp,
      signOut,
      updateProfile,
      resetPassword,
      updatePassword,
      refreshProfile,
      sendEmailOtp,
      verifyEmailOtp,
      verifyTotp,
      listMfaFactors,
      enrollTotp,
      confirmTotpEnrollment,
      unenrollTotp,
      resendSignupEmail,
      completeEmailLink,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
