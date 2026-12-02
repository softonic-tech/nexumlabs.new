import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { adminFetch } from '../lib/admin-api'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isPartner, setIsPartner] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const checkAccess = useCallback(async (user, accessToken) => {
    if (!user) {
      setIsAdmin(false)
      setIsPartner(false)
      return { admin: false, partner: false }
    }

    const email = String(user.email || '').trim().toLowerCase()
    const [{ data: adminRow }, { data: affiliateRow }] = await Promise.all([
      supabase.from('admin_users').select('id').eq('email', user.email).maybeSingle(),
      supabase
        .from('affiliates')
        .select('id')
        .eq('email', email)
        .eq('login_enabled', true)
        .is('deleted_at', null)
        .maybeSingle(),
    ])

    let partner = Boolean(affiliateRow)
    if (!partner && accessToken) {
      try {
        const response = await adminFetch('/api/partner/me', { token: accessToken })
        partner = response.ok
      } catch {
        partner = false
      }
    }

    const admin = Boolean(adminRow)
    setIsAdmin(admin)
    setIsPartner(partner)
    return { admin, partner }
  }, [])

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      await checkAccess(data.session?.user, data.session?.access_token)
      if (mounted) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      // Don't query Supabase inside this callback — it deadlocks the auth lock
      // and the partner lookup comes back empty.
      setTimeout(() => {
        checkAccess(next?.user, next?.access_token).finally(() => {
          if (mounted) setLoading(false)
        })
      }, 0)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [checkAccess])

  const login = useCallback(
    async (email, password) => {
      setError('')
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (authErr) {
        setError(authErr.message)
        return { ok: false, error: authErr.message }
      }
      const access = await checkAccess(data.user, data.session?.access_token)
      if (!access.admin && !access.partner) {
        await supabase.auth.signOut()
        const msg = 'This account is not authorised for admin or partner access.'
        setError(msg)
        return { ok: false, error: msg }
      }
      return { ok: true, isAdmin: access.admin, isPartner: access.partner }
    },
    [checkAccess],
  )

  const logout = useCallback(async () => {
    await supabase.auth.signOut()
    setIsAdmin(false)
    setIsPartner(false)
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      isAdmin,
      isPartner,
      loading,
      error,
      login,
      logout,
      setError,
    }),
    [session, isAdmin, isPartner, loading, error, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
