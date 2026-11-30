import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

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

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const syncProfile = useCallback(async (user) => {
    if (!user) {
      setProfile(null)
      return null
    }
    const row = await fetchProfile(user.id)
    setProfile(row)
    return row
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return undefined
    }

    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      await syncProfile(data.session?.user)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next)
      await syncProfile(next?.user)
      setLoading(false)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [syncProfile])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      return { ok: false, error: 'Auth is not configured. Add Supabase keys to .env.' }
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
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
        emailRedirectTo: `${siteOrigin()}/account`,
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
      configured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      updateProfile,
      resetPassword,
      updatePassword,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      updateProfile,
      resetPassword,
      updatePassword,
      refreshProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
