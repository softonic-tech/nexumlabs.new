import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { fetchMyOrders } from '../lib/account'
import { money } from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'
import { EU_COUNTRIES } from '../lib/eu-countries'
import { AccountOrdersSkeleton, AccountPageSkeleton } from '../components/Skeleton'

const TABS = ['orders', 'profile', 'security']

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

function mfaTipStorageKey(userId) {
  return `nexum.mfaTip.dismissed.${userId}`
}

function initials(name, email) {
  const fromName = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  if (fromName) return fromName
  return String(email || 'N')[0].toUpperCase()
}

export default function Account() {
  const t = useT()
  const acct = t('common.account')

  useDocumentMeta({
    title: `${acct.dashboard} — ${t('common.brand')}`,
    description: t('signIn.lede'),
    bodyClass: 'page-content page-account',
  })

  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const securityRef = useRef(null)
  const { toast, confirm } = useFeedback()
  const {
    user,
    profile,
    loading,
    mfaRequired,
    signOut,
    updateProfile,
    listMfaFactors,
    enrollTotp,
    confirmTotpEnrollment,
    unenrollTotp,
  } = useAuth()

  const tabParam = params.get('tab')
  const activeTab = TABS.includes(tabParam) ? tabParam : 'orders'

  const setTab = (next) => {
    const nextParams = new URLSearchParams(params)
    if (next === 'orders') nextParams.delete('tab')
    else nextParams.set('tab', next)
    setParams(nextParams, { replace: true })
  }

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [shipping, setShipping] = useState(emptyShipping)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  const [mfaFactors, setMfaFactors] = useState([])
  const [mfaBusy, setMfaBusy] = useState(false)
  const [mfaError, setMfaError] = useState('')
  const [mfaMsg, setMfaMsg] = useState('')
  const [enrollFactorId, setEnrollFactorId] = useState('')
  const [enrollQr, setEnrollQr] = useState('')
  const [enrollSecret, setEnrollSecret] = useState('')
  const [enrollCode, setEnrollCode] = useState('')
  const [showMfaTip, setShowMfaTip] = useState(false)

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

    listMfaFactors().then((result) => {
      if (cancelled || !result.ok) return
      setMfaFactors(result.factors)
      const hasVerified = result.factors.some((f) => f.status === 'verified')
      const dismissed =
        typeof window !== 'undefined' &&
        window.localStorage.getItem(mfaTipStorageKey(user.id)) === '1'
      setShowMfaTip(!hasVerified && !dismissed)
    })

    return () => {
      cancelled = true
    }
  }, [user, listMfaFactors])

  const verifiedFactor = mfaFactors.find((f) => f.status === 'verified')

  const dismissMfaTip = () => {
    if (user?.id) {
      window.localStorage.setItem(mfaTipStorageKey(user.id), '1')
    }
    setShowMfaTip(false)
  }

  const refreshMfa = async () => {
    const result = await listMfaFactors()
    if (result.ok) setMfaFactors(result.factors)
  }

  const onStartMfa = async () => {
    const ok = await confirm({
      title: 'Enable two-factor authentication?',
      message:
        'You’ll scan a QR code with an authenticator app. After that, sign-in will ask for a 6-digit code.',
      confirmLabel: 'Continue',
      cancelLabel: 'Cancel',
    })
    if (!ok) return

    setMfaError('')
    setMfaMsg('')
    setMfaBusy(true)
    toast({ type: 'info', title: 'Preparing authenticator…', duration: 2500 })
    const result = await enrollTotp()
    setMfaBusy(false)
    if (!result.ok) {
      setMfaError(result.error)
      toast({ type: 'error', title: 'Could not start 2FA', message: result.error })
      return
    }
    setEnrollFactorId(result.factorId)
    setEnrollQr(result.qrCode || '')
    setEnrollSecret(result.secret || '')
    setEnrollCode('')
    toast({
      type: 'success',
      title: 'Scan the QR code',
      message: 'Then enter the 6-digit code to finish enabling 2FA.',
    })
  }

  const openSecurityAndEnable = async () => {
    dismissMfaTip()
    setTab('security')
    requestAnimationFrame(() => {
      securityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    if (!verifiedFactor && !enrollFactorId) {
      await onStartMfa()
    }
  }

  const onConfirmMfa = async (e) => {
    e.preventDefault()
    setMfaError('')
    setMfaMsg('')
    setMfaBusy(true)
    const result = await confirmTotpEnrollment(enrollFactorId, enrollCode)
    setMfaBusy(false)
    if (!result.ok) {
      setMfaError(result.error)
      toast({ type: 'error', title: 'Invalid code', message: result.error })
      return
    }
    setEnrollFactorId('')
    setEnrollQr('')
    setEnrollSecret('')
    setEnrollCode('')
    setMfaMsg(acct.twoFactorEnabledMsg)
    setShowMfaTip(false)
    if (user?.id) {
      window.localStorage.setItem(mfaTipStorageKey(user.id), '1')
    }
    await refreshMfa()
    toast({
      type: 'success',
      title: '2FA enabled',
      message: 'You’ll be asked for an authenticator code on your next sign-in.',
    })
  }

  const onDisableMfa = async () => {
    if (!verifiedFactor) return
    const ok = await confirm({
      title: 'Turn off two-factor authentication?',
      message: 'Your account will only need email and password to sign in.',
      confirmLabel: 'Turn off 2FA',
      cancelLabel: 'Keep it on',
      danger: true,
    })
    if (!ok) return

    setMfaError('')
    setMfaMsg('')
    setMfaBusy(true)
    const result = await unenrollTotp(verifiedFactor.id)
    setMfaBusy(false)
    if (!result.ok) {
      setMfaError(result.error)
      toast({ type: 'error', title: 'Could not turn off 2FA', message: result.error })
      return
    }
    setMfaMsg(acct.twoFactorDisabledMsg)
    await refreshMfa()
    toast({ type: 'success', title: '2FA turned off' })
  }

  if (loading) {
    return (
      <main id="content" className="content-page section-wrap account-page">
        <AccountPageSkeleton label="Loading account" />
      </main>
    )
  }

  if (!user || mfaRequired) {
    return <Navigate to="/login?next=/account" replace />
  }

  const onSave = async (e) => {
    e.preventDefault()
    setSaveMsg('')
    setSaveError('')
    setSaving(true)
    const country = (shipping.state || shipping.country || 'DE').trim()
    const result = await updateProfile({
      full_name: fullName.trim(),
      phone: phone.trim(),
      shipping: {
        ...shipping,
        line1: shipping.line1.trim(),
        line2: shipping.line2.trim(),
        suburb: shipping.suburb.trim(),
        postcode: shipping.postcode.trim(),
        state: country,
        country,
      },
    })
    setSaving(false)
    if (!result.ok) {
      setSaveError(result.error)
      toast({ type: 'error', title: 'Could not save profile', message: result.error })
      return
    }
    setSaveMsg('Profile saved.')
    toast({ type: 'success', title: 'Profile saved', message: 'Your details are up to date.' })
  }

  const onSignOut = async () => {
    const ok = await confirm({
      title: 'Sign out?',
      message: 'You can sign back in anytime with your email and password.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay signed in',
      danger: true,
    })
    if (!ok) return
    await signOut()
    toast({ type: 'success', title: 'Signed out' })
    navigate('/', { replace: true })
  }

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'Researcher'
  const avatar = initials(profile?.full_name, user.email)

  return (
    <main id="content" className="content-page section-wrap account-page">
      <header className="account-top">
        <div className="account-identity">
          <div className="account-avatar" aria-hidden="true">
            {avatar}
          </div>
          <div className="account-identity__text">
            <p className="account-kicker">Your account</p>
            <h1 className="account-name">{displayName}</h1>
            <p className="account-email">{user.email}</p>
          </div>
        </div>

        <div className="account-top__aside">
          <div className="account-stat">
            <span>Points</span>
            <strong>{profile?.points ?? 0}</strong>
          </div>
          <div className="account-stat">
            <span>Orders</span>
            <strong>{ordersLoading ? '—' : orders.length}</strong>
          </div>
          <button className="account-signout" type="button" onClick={onSignOut}>
            {acct.signOut}
          </button>
        </div>
      </header>

      {showMfaTip && (
        <aside className="account-mfa-tip" role="status">
          <div className="account-mfa-tip__copy">
            <strong>{acct.mfaTipTitle}</strong>
            <p>{acct.mfaTipBody}</p>
          </div>
          <div className="account-mfa-tip__actions">
            <button type="button" className="account-mfa-tip__primary" onClick={openSecurityAndEnable}>
              {acct.mfaTipEnable}
            </button>
            <button type="button" className="account-mfa-tip__ghost" onClick={dismissMfaTip}>
              {acct.mfaTipDismiss}
            </button>
          </div>
        </aside>
      )}

      <nav className="account-tabs" aria-label="Account sections">
        <button
          type="button"
          className={activeTab === 'orders' ? 'is-active' : undefined}
          aria-current={activeTab === 'orders' ? 'page' : undefined}
          onClick={() => setTab('orders')}
        >
          Orders
          {!ordersLoading && orders.length > 0 ? <em>{orders.length}</em> : null}
        </button>
        <button
          type="button"
          className={activeTab === 'profile' ? 'is-active' : undefined}
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          onClick={() => setTab('profile')}
        >
          Profile
        </button>
        <button
          type="button"
          className={activeTab === 'security' ? 'is-active' : undefined}
          aria-current={activeTab === 'security' ? 'page' : undefined}
          onClick={() => setTab('security')}
        >
          Security
          {verifiedFactor ? <em className="is-on">On</em> : null}
        </button>
      </nav>

      {activeTab === 'orders' && (
        <section className="account-panel account-panel--solo" aria-labelledby="account-orders-title">
          <div className="account-panel__head">
            <div>
              <h2 id="account-orders-title">Orders</h2>
              <p className="account-panel__lede">Orders placed while you were signed in.</p>
            </div>
            <Link className="account-btn-secondary" to="/shop">
              Continue shopping
            </Link>
          </div>

          {ordersLoading ? <AccountOrdersSkeleton count={3} label="Loading orders" /> : null}
          {ordersError && (
            <p className="auth-error" role="alert">
              {ordersError}
            </p>
          )}
          {!ordersLoading && !ordersError && orders.length === 0 && (
            <div className="account-empty">
              <strong>No orders yet</strong>
              <p>When you check out while signed in, your orders show up here.</p>
              <Link className="account-btn-primary" to="/shop">
                Browse the shop
              </Link>
            </div>
          )}

          {!ordersLoading && orders.length > 0 ? (
            <ul className="account-orders">
              {orders.map((order) => (
                <li key={order.id} className="account-order">
                  <div className="account-order-head">
                    <div>
                      <strong>{order.id}</strong>
                      <span>{new Date(order.created_at).toLocaleDateString('en-GB')}</span>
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
                            {item.name} {item.variant_label ? `· ${item.variant_label}` : ''} ×{' '}
                            {item.qty}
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
          ) : null}
        </section>
      )}

      {activeTab === 'profile' && (
        <section className="account-panel account-panel--solo" aria-labelledby="account-profile-title">
          <div className="account-panel__head">
            <div>
              <h2 id="account-profile-title">Profile &amp; shipping</h2>
              <p className="account-panel__lede">Saved for faster checkout next time.</p>
            </div>
          </div>

          <form className="account-form" onSubmit={onSave}>
            <div className="account-form__grid">
              <label className="field">
                <span>Full name</span>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </label>
              <label className="field">
                <span>Phone</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label className="field account-form__full">
                <span>Address line 1</span>
                <input
                  type="text"
                  value={shipping.line1}
                  onChange={(e) => setShipping((s) => ({ ...s, line1: e.target.value }))}
                />
              </label>
              <label className="field account-form__full">
                <span>
                  Address line 2 <i>(optional)</i>
                </span>
                <input
                  type="text"
                  value={shipping.line2}
                  onChange={(e) => setShipping((s) => ({ ...s, line2: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>City / suburb</span>
                <input
                  type="text"
                  value={shipping.suburb}
                  onChange={(e) => setShipping((s) => ({ ...s, suburb: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>{t('checkout.form.country')}</span>
                <select
                  value={shipping.state || shipping.country || ''}
                  onChange={(e) =>
                    setShipping((s) => ({ ...s, state: e.target.value, country: e.target.value }))
                  }
                >
                  <option value="">{t('checkout.form.countryPlaceholder')}</option>
                  {EU_COUNTRIES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Postcode</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={shipping.postcode}
                  onChange={(e) => setShipping((s) => ({ ...s, postcode: e.target.value }))}
                />
              </label>
            </div>

            {saveError && (
              <p className="auth-error" role="alert">
                {saveError}
              </p>
            )}
            {saveMsg && <p className="auth-success-msg">{saveMsg}</p>}

            <div className="account-form__footer">
              <button className="account-btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === 'security' && (
        <section
          className="account-panel account-panel--solo"
          aria-labelledby="account-security-title"
          id="security"
          ref={securityRef}
        >
          <div className="account-panel__head">
            <div>
              <h2 id="account-security-title">{acct.securityTitle}</h2>
              <p className="account-panel__lede">{acct.securityLede}</p>
            </div>
          </div>

          <div className="account-security-list">
            <article className="account-security-card">
              <div className="account-security-card__text">
                <h3>Password</h3>
                <p>Update the password you use to sign in.</p>
              </div>
              <Link className="account-btn-secondary" to="/update-password">
                Change password
              </Link>
            </article>

            <article className="account-security-card">
              <div className="account-security-card__text">
                <h3>
                  {acct.twoFactorTitle}
                  <span className={`account-pill ${verifiedFactor ? 'is-on' : ''}`}>
                    {verifiedFactor ? acct.twoFactorOn : acct.twoFactorOff}
                  </span>
                </h3>
                <p>{acct.twoFactorHelp}</p>
              </div>

              <div className="account-security-card__body">
                {verifiedFactor && !enrollFactorId && (
                  <p className="auth-banner">
                    {acct.twoFactorOn} · {verifiedFactor.friendly_name || 'Authenticator'}
                  </p>
                )}

                {enrollQr && (
                  <div className="account-mfa-enroll">
                    <img src={enrollQr} alt="Authenticator QR code" width={180} height={180} />
                    {enrollSecret && (
                      <p className="account-muted">
                        Secret: <code>{enrollSecret}</code>
                      </p>
                    )}
                    <form className="account-mfa-form" onSubmit={onConfirmMfa}>
                      <label className="field">
                        <span>{acct.twoFactorCode}</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          required
                          minLength={6}
                          maxLength={8}
                          value={enrollCode}
                          onChange={(e) => setEnrollCode(e.target.value.replace(/\s/g, ''))}
                        />
                      </label>
                      <button className="account-btn-primary" type="submit" disabled={mfaBusy}>
                        {mfaBusy ? acct.twoFactorConfirming : acct.twoFactorConfirm}
                      </button>
                    </form>
                  </div>
                )}

                {mfaError && (
                  <p className="auth-error" role="alert">
                    {mfaError}
                  </p>
                )}
                {mfaMsg && <p className="auth-success-msg">{mfaMsg}</p>}

                {!enrollFactorId &&
                  (verifiedFactor ? (
                    <button className="account-signout" type="button" disabled={mfaBusy} onClick={onDisableMfa}>
                      {acct.twoFactorDisable}
                    </button>
                  ) : (
                    <button className="account-btn-primary" type="button" disabled={mfaBusy} onClick={onStartMfa}>
                      {mfaBusy ? acct.twoFactorPreparing : acct.twoFactorEnable}
                    </button>
                  ))}
              </div>
            </article>
          </div>
        </section>
      )}
    </main>
  )
}
