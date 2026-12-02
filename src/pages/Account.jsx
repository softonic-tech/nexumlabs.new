import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useAuth } from '../context/AuthContext'
import { useFeedback } from '../context/FeedbackContext'
import { fetchMyOrders } from '../lib/account'
import { money } from '../lib/pricing'
import { useLocale, useT } from '../i18n/LocaleContext'
import { localizeCountries } from '../lib/eu-countries'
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

function orderStatusTone(status) {
  const value = String(status || '').toLowerCase()
  if (/(cancel|fail|refund|void)/.test(value)) return 'is-bad'
  if (/(paid|ship|deliver|complete|process|receiv)/.test(value)) return 'is-good'
  return 'is-wait'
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
  const { locale } = useLocale()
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
        if (!cancelled) setOrdersError(err.message || acct.ordersLoadFailed)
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
      title: acct.mfaStartTitle,
      message: acct.mfaStartMessage,
      confirmLabel: acct.continueLabel,
      cancelLabel: acct.cancelLabel,
    })
    if (!ok) return

    setMfaError('')
    setMfaMsg('')
    setMfaBusy(true)
    toast({ type: 'info', title: acct.mfaPreparing, duration: 2500 })
    const result = await enrollTotp()
    setMfaBusy(false)
    if (!result.ok) {
      setMfaError(result.error)
      toast({ type: 'error', title: acct.mfaStartFailed, message: result.error })
      return
    }
    setEnrollFactorId(result.factorId)
    setEnrollQr(result.qrCode || '')
    setEnrollSecret(result.secret || '')
    setEnrollCode('')
    toast({
      type: 'success',
      title: acct.mfaScanTitle,
      message: acct.mfaScanMessage,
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
      toast({ type: 'error', title: acct.invalidCode, message: result.error })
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
      title: acct.twoFactorOnToast,
      message: acct.twoFactorOnToastDetail,
    })
  }

  const onDisableMfa = async () => {
    if (!verifiedFactor) return
    const ok = await confirm({
      title: acct.twoFactorOffTitle,
      message: acct.twoFactorOffMessage,
      confirmLabel: acct.twoFactorOffConfirm,
      cancelLabel: acct.twoFactorKeep,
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
      toast({ type: 'error', title: acct.twoFactorOffFailed, message: result.error })
      return
    }
    setMfaMsg(acct.twoFactorDisabledMsg)
    await refreshMfa()
    toast({ type: 'success', title: acct.twoFactorOffToast })
  }

  if (loading) {
    return (
      <main id="content" className="content-page section-wrap account-page">
        <AccountPageSkeleton label={acct.loadingAccount} />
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
      toast({ type: 'error', title: acct.profileSaveFailed, message: result.error })
      return
    }
    setSaveMsg(acct.profileSaved)
    toast({ type: 'success', title: acct.profileSaved, message: acct.profileSavedDetail })
  }

  const onSignOut = async () => {
    const ok = await confirm({
      title: acct.signOutTitle,
      message: acct.signOutMessage,
      confirmLabel: acct.signOut,
      cancelLabel: acct.staySignedIn,
      danger: true,
    })
    if (!ok) return
    await signOut()
    toast({ type: 'success', title: acct.signedOut })
    navigate('/', { replace: true })
  }

  const displayName = profile?.full_name || user.email?.split('@')[0] || acct.fallbackName
  const countries = localizeCountries(t)
  const avatar = initials(profile?.full_name, user.email)

  return (
    <main id="content" className="content-page section-wrap account-page">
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

      <header className="account-hero">
        <div className="account-hero__top">
          <div className="account-identity">
            <div className="account-avatar" aria-hidden="true">
              {avatar}
            </div>
            <div className="account-identity__text">
              <p className="account-kicker">{acct.kicker}</p>
              <h1 className="account-name">{displayName}</h1>
              <p className="account-email">{user.email}</p>
            </div>
          </div>

          <div className="account-hero__actions">
            <p className="account-metric">
              <strong>{ordersLoading ? '—' : orders.length}</strong>
              <span>{acct.ordersStat}</span>
            </p>
            <button className="account-hero-signout" type="button" onClick={onSignOut}>
              {acct.signOut}
            </button>
          </div>
        </div>

        <nav className="account-tabs" aria-label={acct.accountSections}>
          <button
            type="button"
            className={activeTab === 'orders' ? 'is-active' : undefined}
            aria-current={activeTab === 'orders' ? 'page' : undefined}
            onClick={() => setTab('orders')}
          >
            {acct.tabOrders}
            {!ordersLoading && orders.length > 0 ? <em>{orders.length}</em> : null}
          </button>
          <button
            type="button"
            className={activeTab === 'profile' ? 'is-active' : undefined}
            aria-current={activeTab === 'profile' ? 'page' : undefined}
            onClick={() => setTab('profile')}
          >
            {acct.tabProfile}
          </button>
          <button
            type="button"
            className={activeTab === 'security' ? 'is-active' : undefined}
            aria-current={activeTab === 'security' ? 'page' : undefined}
            onClick={() => setTab('security')}
          >
            {acct.tabSecurity}
            {verifiedFactor ? <em className="is-on">{acct.twoFactorOn}</em> : null}
          </button>
        </nav>
      </header>

      {activeTab === 'orders' && (
        <section className="account-panel account-panel--solo" aria-labelledby="account-orders-title">
          <div className="account-panel__head">
            <div>
              <h2 id="account-orders-title">{acct.tabOrders}</h2>
              <p className="account-panel__lede">{acct.ordersLede}</p>
            </div>
            <Link className="account-btn-secondary" to="/shop">
              {acct.continueShopping}
            </Link>
          </div>

          {ordersLoading ? <AccountOrdersSkeleton count={3} label={acct.loadingOrders} /> : null}
          {ordersError && (
            <p className="auth-error" role="alert">
              {ordersError}
            </p>
          )}
          {!ordersLoading && !ordersError && orders.length === 0 && (
            <div className="account-empty">
              <strong>{acct.noOrders}</strong>
              <p>{acct.noOrdersBody}</p>
              <Link className="account-btn-primary" to="/shop">
                {acct.browseShop}
              </Link>
            </div>
          )}

          {!ordersLoading && orders.length > 0 ? (
            <ul className="account-orders">
              {orders.map((order) => {
                const items = Array.isArray(order.order_items) ? order.order_items : []
                return (
                  <li key={order.id} className="account-order">
                    <div className="account-order__main">
                      <div className="account-order__id">
                        <strong>{order.id}</strong>
                        <time dateTime={order.created_at}>
                          {new Date(order.created_at).toLocaleDateString(locale, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </time>
                      </div>
                      {items.length > 0 ? (
                        <div className="account-order__items">
                          <div className="account-order__thumbs" aria-hidden="true">
                            {items.slice(0, 3).map((item) =>
                              item.img ? (
                                <img key={item.id} src={item.img} alt="" />
                              ) : (
                                <span key={item.id} />
                              ),
                            )}
                          </div>
                          <ul className="account-order-items">
                            {items.map((item) => (
                              <li key={item.id}>
                                <span>
                                  {item.name}
                                  {item.variant_label ? ` · ${item.variant_label}` : ''} × {item.qty}
                                </span>
                                <span>{money(item.price * item.qty)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div className="account-order__items" />
                      )}
                      <div className="account-order-meta">
                        <em className={orderStatusTone(order.status)}>{order.status}</em>
                        <strong>{money(order.total)}</strong>
                      </div>
                    </div>
                    <Link className="account-link" to={`/order/${order.id}`}>
                      {acct.viewConfirmation}
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </section>
      )}

      {activeTab === 'profile' && (
        <section className="account-panel account-panel--solo" aria-labelledby="account-profile-title">
          <div className="account-panel__head">
            <div>
              <h2 id="account-profile-title">{acct.profileTitle}</h2>
              <p className="account-panel__lede">{acct.profileLede}</p>
            </div>
          </div>

          <form className="account-form" onSubmit={onSave}>
            <div className="account-form__grid">
              <label className="field">
                <span>{acct.fullName}</span>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </label>
              <label className="field">
                <span>{acct.phone}</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label className="field account-form__full">
                <span>{acct.address1}</span>
                <input
                  type="text"
                  value={shipping.line1}
                  onChange={(e) => setShipping((s) => ({ ...s, line1: e.target.value }))}
                />
              </label>
              <label className="field account-form__full">
                <span>
                  {acct.address2} <i>({acct.optional})</i>
                </span>
                <input
                  type="text"
                  value={shipping.line2}
                  onChange={(e) => setShipping((s) => ({ ...s, line2: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>{acct.city}</span>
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
                  {countries.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{acct.postcode}</span>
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
                {saving ? acct.saving : acct.saveProfile}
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
                <h3>{acct.password}</h3>
                <p>{acct.passwordHelp}</p>
              </div>
              <Link className="account-btn-secondary" to="/update-password">
                {acct.changePassword}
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
                    {acct.twoFactorOn} · {verifiedFactor.friendly_name || acct.authenticator}
                  </p>
                )}

                {enrollQr && (
                  <div className="account-mfa-enroll">
                    <img src={enrollQr} alt={acct.qrAlt} width={180} height={180} />
                    {enrollSecret && (
                      <p className="account-muted">
                        {acct.secretLabel}: <code>{enrollSecret}</code>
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
