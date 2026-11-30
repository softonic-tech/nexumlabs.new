import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { fetchMyOrders } from '../lib/account'
import { money } from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'
import { EU_COUNTRIES } from '../lib/eu-countries'

function emptyShipping() {
  return {
    line1: '',
    line2: '',
    suburb: '',
    state: 'DE',
    postcode: '',
    country: 'DE',
  }
}

export default function Account() {
  const t = useT()
  useDocumentMeta({
    title: `${t('common.account.dashboard')} — ${t('common.brand')}`,
    description: t('signIn.lede'),
    bodyClass: 'page-content page-account',
  })

  const navigate = useNavigate()
  const { user, profile, loading, signOut, updateProfile } = useAuth()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [shipping, setShipping] = useState(emptyShipping)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState('')

  useEffect(() => {
    if (!profile) return
    setFullName(profile.full_name || '')
    setPhone(profile.phone || '')
    setShipping({ ...emptyShipping(), ...(profile.shipping || {}) })
  }, [profile])

  useEffect(() => {
    if (!user) return undefined
    let cancelled = false
    setOrdersLoading(true)
    fetchMyOrders()
      .then((rows) => {
        if (!cancelled) {
          setOrders(rows)
          setOrdersError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setOrdersError(err.message || 'Could not load orders.')
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  if (loading) {
    return (
      <main id="content" className="content-page section-wrap account-page">
        <p className="auth-lead">Loading account…</p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login?next=/account" replace />
  }

  const onSave = async (e) => {
    e.preventDefault()
    setSaveMsg('')
    setSaveError('')
    setSaving(true)
    const result = await updateProfile({
      full_name: fullName.trim(),
      phone: phone.trim(),
      shipping: {
        ...shipping,
        line1: shipping.line1.trim(),
        line2: shipping.line2.trim(),
        suburb: shipping.suburb.trim(),
        postcode: shipping.postcode.trim(),
        country: 'Australia',
      },
    })
    setSaving(false)
    if (!result.ok) {
      setSaveError(result.error)
      return
    }
    setSaveMsg('Profile saved.')
  }

  const onSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'Researcher'

  return (
    <main id="content" className="content-page section-wrap account-page">
      <div className="account-hero">
        <div>
          <p className="content-eyebrow">DASHBOARD</p>
          <h1 className="content-title">Welcome, {displayName}</h1>
          <p className="auth-lead">{user.email}</p>
        </div>
        <div className="account-points">
          <span>Research points</span>
          <strong>{profile?.points ?? 0}</strong>
        </div>
      </div>

      <div className="account-grid">
        <section className="account-panel">
          <h2>Profile &amp; dispatch</h2>
          <form onSubmit={onSave}>
            <label className="field">
              <span>Full name</span>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </label>
            <label className="field">
              <span>Phone</span>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="field">
              <span>Address line 1</span>
              <input
                type="text"
                value={shipping.line1}
                onChange={(e) => setShipping((s) => ({ ...s, line1: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>Address line 2 <i>(optional)</i></span>
              <input
                type="text"
                value={shipping.line2}
                onChange={(e) => setShipping((s) => ({ ...s, line2: e.target.value }))}
              />
            </label>
            <div className="field-row">
              <label className="field">
                <span>Suburb</span>
                <input
                  type="text"
                  value={shipping.suburb}
                  onChange={(e) => setShipping((s) => ({ ...s, suburb: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>{t('checkout.form.country')}</span>
                <select
                  value={shipping.state}
                  onChange={(e) => setShipping((s) => ({ ...s, state: e.target.value, country: e.target.value }))}
                >
                  <option value="">{t('checkout.form.countryPlaceholder')}</option>
                  {EU_COUNTRIES.map((st) => (
                    <option key={st.value} value={st.value}>{st.label}</option>
                  ))}
                </select>
              </label>
              <label className="field field-sm">
                <span>Postcode</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={shipping.postcode}
                  onChange={(e) => setShipping((s) => ({ ...s, postcode: e.target.value }))}
                />
              </label>
            </div>

            {saveError && <p className="auth-error" role="alert">{saveError}</p>}
            {saveMsg && <p className="auth-success-msg">{saveMsg}</p>}

            <button className="checkout-submit" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </form>

          <div className="account-actions">
            <Link className="account-link" to="/update-password">Change password</Link>
            <button className="account-signout" type="button" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </section>

        <section className="account-panel">
          <h2>Order history</h2>
          {ordersLoading && <p className="account-muted">Loading orders…</p>}
          {ordersError && <p className="auth-error" role="alert">{ordersError}</p>}
          {!ordersLoading && !ordersError && orders.length === 0 && (
            <p className="account-muted">
              No linked orders yet.{' '}
              <Link to="/">Browse the catalogue</Link> and check out while signed in.
            </p>
          )}
          <ul className="account-orders">
            {orders.map((order) => (
              <li key={order.id} className="account-order">
                <div className="account-order-head">
                  <div>
                    <strong>{order.id}</strong>
                    <span>{new Date(order.created_at).toLocaleDateString('en-AU')}</span>
                  </div>
                  <div className="account-order-meta">
                    <em>{order.status}</em>
                    <strong>{money(order.total)}</strong>
                  </div>
                </div>
                {Array.isArray(order.order_items) && order.order_items.length > 0 && (
                  <ul className="account-order-items">
                    {order.order_items.map((item) => (
                      <li key={item.id}>
                        <span>
                          {item.name} {item.variant_label ? `· ${item.variant_label}` : ''} × {item.qty}
                        </span>
                        <span>{money(item.price * item.qty)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link className="account-link" to={`/order/${order.id}`}>
                  View confirmation
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
