import { useEffect, useMemo, useRef, useState } from 'react'
import {
  trackAddPaymentInfo,
  trackAddShippingInfo,
  trackBeginCheckout,
} from '../lib/data-layer'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useCatalogue } from '../context/CatalogueContext'
import { getAffiliateRef } from '../lib/affiliate'
import {
  calculateTotals,
  fetchShipMethods,
  money,
  quantityVolumePercent,
  SHIP_METHODS,
  unitPriceWithVolume,
} from '../lib/pricing'
import { buildStripePaymentIntentPayload, createStripePaymentIntent } from '../lib/stripe-payments'
import { formatServicePointLocality, formatServicePointStreet } from '../lib/shipping'
import StripeElementsPay, { isStripeElementsConfigured } from '../components/StripeElementsPay'
import ServicePointPicker from '../components/ServicePointPicker'
import OrderDealsSummary from '../components/OrderDealsSummary'
import { bogoFreeQtyForItem } from '../lib/black-month'
import { localizeCountries } from '../lib/eu-countries'
import { useT } from '../i18n/LocaleContext'

const FORM_KEY = 'nexum.checkout.v1'
const LEGACY_FORM_KEY = 'tigerlabz.checkout.v1'

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  line1: '',
  line2: '',
  suburb: '',
  state: 'FR',
  country: 'FR',
  postcode: '',
  notes: '',
}

function readForm() {
  try {
    let raw = sessionStorage.getItem(FORM_KEY)
    if (!raw) raw = sessionStorage.getItem(LEGACY_FORM_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? { ...EMPTY_FORM, ...parsed } : EMPTY_FORM
  } catch {
    return EMPTY_FORM
  }
}

function validate(form, validation) {
  const errors = {}
  if (!form.name.trim()) errors.name = validation.name
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = validation.email
  const digits = form.phone.replace(/\D/g, '')
  if (digits.length < 8) errors.phone = validation.phone
  if (!form.line1.trim()) errors.line1 = validation.line1
  if (!form.suburb.trim()) errors.suburb = validation.suburb
  if (!form.country) errors.country = validation.country
  if (!form.postcode.trim()) errors.postcode = validation.postcode
  return errors
}

function CountrySelect({ value, onChange, invalid, placeholder }) {
  const t = useT()
  const countries = localizeCountries(t)
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const selected = countries.find((s) => s.value === value)

  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`tlz-select${open ? ' is-open' : ''}${invalid ? ' is-invalid' : ''}${value ? ' has-value' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="tlz-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {selected ? (
          <span className="tlz-select-value">
            <strong>{selected.value}</strong>
            <span>{selected.label}</span>
          </span>
        ) : (
          <span className="tlz-select-placeholder">{placeholder}</span>
        )}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul className="tlz-select-menu" role="listbox">
          {countries.map((s) => (
            <li key={s.value}>
              <button
                type="button"
                role="option"
                aria-selected={value === s.value}
                className={`tlz-select-option${value === s.value ? ' is-active' : ''}`}
                onClick={() => {
                  onChange(s.value)
                  setOpen(false)
                }}
              >
                <strong>{s.value}</strong>
                <span>{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Checkout() {
  const t = useT()
  const formCopy = t('checkout.form')
  const flow = t('checkout.flow')
  const cart = t('cart')
  const validation = flow?.validation ?? {}
  const [params] = useSearchParams()
  const cancelled = params.get('cancelled') === '1'

  useDocumentMeta({
    title: `${formCopy.title} — ${t('common.brand')}`,
    description: flow.lead || formCopy.heading,
    bodyClass: 'page-content page-checkout',
  })

  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { categoryLabels } = useCatalogue()
  const { items, promoCode, applyPromo, removePromo, clearCart } = useCart()

  const [form, setForm] = useState(readForm)
  const [errors, setErrors] = useState({})
  const [shipMethods, setShipMethods] = useState(SHIP_METHODS)
  const [shipMethodId, setShipMethodId] = useState(SHIP_METHODS[0]?.id || 'pickup')
  const [legalAck, setLegalAck] = useState(true)
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [prefilled, setPrefilled] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [pendingOrderId, setPendingOrderId] = useState('')
  const [servicePoint, setServicePoint] = useState(null)
  const checkoutTrackedRef = useRef(false)
  const paymentInfoTrackedRef = useRef(false)

  useEffect(() => {
    if (!items.length || checkoutTrackedRef.current) return
    checkoutTrackedRef.current = true
    trackBeginCheckout(items, { ...calculateTotals(items, promoCode), promoCode })
  }, [items, promoCode])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
        const url = base ? `${base}/api/shipping/quote` : '/api/shipping/quote'
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ countryCode: form.country || 'ES' }),
        })
        const payload = await response.json().catch(() => ({}))
        if (!alive) return
        const quoted = Array.isArray(payload?.rates) ? payload.rates : []
        const methods = payload?.destinationServed === false
          ? []
          : quoted.length
            ? quoted.map((rate) => ({
                id: rate.id,
                name: rate.name,
                eta: rate.eta || '',
                price: Math.max(0, Number(rate.price) || 0),
                deliveryType: rate.deliveryType || 'SERVICE_POINT',
              }))
            : await fetchShipMethods()
        if (!alive) return
        setShipMethods(methods.length ? methods : SHIP_METHODS)
        setShipMethodId((prev) => (methods.some((method) => method.id === prev) ? prev : (methods[0] || SHIP_METHODS[0]).id))
        setSubmitError(payload?.destinationServed === false ? 'Shipping is not available for this country.' : '')
      } catch {
        const methods = await fetchShipMethods()
        if (!alive) return
        setShipMethods(methods)
      }
    })()
    return () => {
      alive = false
    }
  }, [form.country])

  const totals = useMemo(
    () => calculateTotals(items, promoCode, shipMethodId, shipMethods),
    [items, promoCode, shipMethodId, shipMethods],
  )

  useEffect(() => {
    if (!clientSecret || paymentInfoTrackedRef.current || !items.length) return
    paymentInfoTrackedRef.current = true
    trackAddPaymentInfo(items, { ...totals, promoCode }, 'card', form)
  }, [clientSecret, items, totals, promoCode, form])

  // Drop the chosen point when method or destination changes (same as nexumlabs).
  useEffect(() => {
    setServicePoint(null)
  }, [shipMethodId, form.country, form.postcode, form.suburb])

  const stripeLabels = useMemo(
    () => ({
      cardDetails: flow.cardDetails || 'Card details',
      payNow: flow.payNow || 'Pay {amount}',
      processing: flow.processingPayment || flow.submitting || 'Processing…',
      cardError: flow.cardError || 'Check your card details and try again.',
      paymentFailed: flow.paymentFailed || flow.orderFailed || 'Payment failed.',
      secureNote: flow.elementsNote || flow.stripeNote,
      publishableMissing: flow.stripeMissing || 'Card payment is not set up yet.',
    }),
    [flow],
  )

  useEffect(() => {
    if (items.length === 0 && !submitted && !clientSecret) navigate('/', { replace: true })
  }, [items.length, submitted, clientSecret, navigate])

  useEffect(() => {
    if (!user || !profile || prefilled) return
    const ship = profile.shipping || {}
    setForm((prev) => ({
      ...prev,
      name: prev.name || profile.full_name || '',
      email: prev.email || profile.email || user.email || '',
      phone: prev.phone || profile.phone || '',
      line1: prev.line1 || ship.line1 || '',
      line2: prev.line2 || ship.line2 || '',
      suburb: prev.suburb || ship.suburb || '',
      country: prev.country || ship.country || ship.state || 'FR',
      state: prev.state || ship.state || ship.country || 'FR',
      postcode: prev.postcode || ship.postcode || '',
    }))
    setPrefilled(true)
  }, [user, profile, prefilled])

  useEffect(() => {
    try {
      sessionStorage.setItem(FORM_KEY, JSON.stringify(form))
    } catch {
      /* ignore */
    }
  }, [form])

  const update = (field) => (e) => {
    const { value } = e.target
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  const setCountry = (value) => {
    setForm((prev) => ({ ...prev, country: value, state: value }))
    setErrors((prev) => (prev.country ? { ...prev, country: undefined } : prev))
  }

  const onApplyPromo = (e) => {
    e.preventDefault()
    const result = applyPromo(codeInput)
    if (result.ok) {
      setCodeInput('')
      setCodeError('')
    } else {
      setCodeError(
        result.error === 'volumeDiscountActive' ? cart.discount?.volumeDiscountActive : result.error,
      )
    }
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (clientSecret || busy) return
    setSubmitError('')
    const found = validate(form, validation)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      document.querySelector('.field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    if (!legalAck) {
      setSubmitError(flow.ackRequired)
      return
    }

    if (!servicePoint?.id) {
      setSubmitError(
        formCopy.errors?.servicePointRequired ||
          formCopy.servicePoint?.submitHint ||
          'Choose a pickup point to continue.',
      )
      return
    }

    if (!isStripeElementsConfigured()) {
      setSubmitError(flow.stripeMissing || 'Card payment is not set up yet.')
      return
    }

    setBusy(true)
    try {
      const pointAddress = [
        formatServicePointStreet(servicePoint),
        formatServicePointLocality(servicePoint),
        servicePoint.countryCode,
      ]
        .filter(Boolean)
        .join(', ')

      const shipping = {
        line1: form.line1.trim(),
        line2: form.line2.trim(),
        suburb: form.suburb.trim(),
        state: form.country,
        postcode: form.postcode.trim(),
        country: form.country,
        method: totals.shipMethod.id,
        methodLabel: totals.shipMethod.name,
        servicePointId: servicePoint.id,
        servicePointName: servicePoint.name,
        servicePointAddress: pointAddress,
      }

      const notesWithPoint = [
        form.notes.trim(),
        `Pickup: ${servicePoint.name}`,
        pointAddress,
        `SendCloud point #${servicePoint.id}`,
      ]
        .filter(Boolean)
        .join(' · ')

      // Pepnova flow: one API call creates pending order + PaymentIntent (total only to Stripe).
      const intent = await createStripePaymentIntent(
        buildStripePaymentIntentPayload({
          form: { ...form, notes: notesWithPoint },
          items,
          totals,
          userId: user?.id || null,
          currency: 'eur',
          affiliateCode: getAffiliateRef() || null,
          servicePoint: servicePoint
            ? {
                id: servicePoint.id,
                name: servicePoint.name,
                formattedAddress: pointAddress,
              }
            : null,
        }),
      )

      const orderId = intent.order_id || intent.order_number
      sessionStorage.setItem(
        'nexum.lastOrder',
        JSON.stringify({
          orderId,
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          name: form.name.trim(),
          shipping,
          userId: user?.id || null,
          items: items.flatMap((i) => {
            const paid = {
              id: i.id,
              compound: i.compound,
              size: i.size,
              qty: i.qty,
              price: i.price,
              category: i.category || '',
              categoryLabel: i.categoryLabel || '',
              isFree: false,
            }
            const freeQty = bogoFreeQtyForItem(i, i.qty)
            if (!freeQty) return [paid]
            return [
              paid,
              {
                ...paid,
                id: `${i.id}-bogo`,
                qty: freeQty,
                price: 0,
                isFree: true,
              },
            ]
          }),
          totals,
          paymentMethod: 'stripe',
          paymentIntentId: intent.payment_intent_id,
        }),
      )

      setPendingOrderId(orderId)
      setClientSecret(intent.client_secret)
      setSubmitted(true)
      trackAddShippingInfo(
        items,
        { ...totals, promoCode },
        totals.shipMethod?.name || shipping.methodLabel || '',
        { ...form, shipping },
      )
    } catch (err) {
      setSubmitError(err.message || flow.orderFailed)
    } finally {
      setBusy(false)
    }
  }

  const onPaymentSuccess = async () => {
    sessionStorage.removeItem(FORM_KEY)
    clearCart()
    navigate(`/order/${encodeURIComponent(pendingOrderId)}?paid=1`, { replace: true })
  }

  if (items.length === 0 && !clientSecret) return null

  return (
    <main id="content" className="content-page section-wrap checkout-page">
      <header className="checkout-hero">
        <p className="content-eyebrow">{flow.eyebrow}</p>
        <h1 className="content-title">{flow.title}</h1>
        <p className="checkout-lead">{flow.lead}</p>
        <ol className="checkout-steps" aria-label="Checkout progress">
          <li className={clientSecret ? 'is-done' : 'is-current'}>
            <span>1</span> Details
          </li>
          <li className={clientSecret ? 'is-current' : ''}>
            <span>2</span> Payment
          </li>
          <li>
            <span>3</span> Confirmed
          </li>
        </ol>
      </header>
      {cancelled ? <p className="checkout-error">{flow.cancelled}</p> : null}

      <form className="checkout-layout" onSubmit={onSubmit}>
        <div className="checkout-form">
          <section className="checkout-block">
            <h2>{flow.cartHeading}</h2>
            <ul className="checkout-lines">
              {items.flatMap((item) => {
                const volumePct = promoCode ? 0 : quantityVolumePercent(item.qty)
                const unit = promoCode ? item.price : unitPriceWithVolume(item.price, item.qty)
                const lineTotal = unit * item.qty
                const listTotal = item.price * item.qty
                const freeQty = bogoFreeQtyForItem(item, item.qty)
                const paidLine = (
                  <li key={item.id}>
                    <span className="summary-thumb">
                      <img src={item.image} alt="" width="56" height="84" loading="lazy" />
                    </span>
                    <span className="summary-info">
                      <span className="summary-cat">{categoryLabels[item.category]}</span>
                      <strong>{item.compound}</strong>
                      <span>
                        {item.size} · ×{item.qty}
                        {volumePct > 0
                          ? ` · ${t('shop.pdpExtraOff', { pct: volumePct })}`
                          : ''}
                      </span>
                    </span>
                    <span className="summary-price">
                      {listTotal > lineTotal ? (
                        <s className="summary-price-was" aria-hidden="true">
                          {money(listTotal)}
                        </s>
                      ) : null}
                      {money(lineTotal)}
                    </span>
                  </li>
                )
                if (!freeQty) return [paidLine]
                return [
                  paidLine,
                  <li key={`${item.id}-bogo`}>
                    <span className="summary-thumb">
                      <img src={item.image} alt="" width="56" height="84" loading="lazy" />
                    </span>
                    <span className="summary-info">
                      <span className="summary-cat">{categoryLabels[item.category]}</span>
                      <strong>{item.compound}</strong>
                      <span>
                        {item.size} · ×{freeQty}
                      </span>
                    </span>
                    <span className="summary-price">{cart.free}</span>
                  </li>,
                ]
              })}
            </ul>
          </section>

          <section className="checkout-block">
            <h2>{formCopy.contactHeading}</h2>
            <div className="field-row">
              <label className="field">
                <span>{flow.fullName}</span>
                <input type="text" value={form.name} onChange={update('name')} autoComplete="name" required />
                {errors.name && <em className="field-error">{errors.name}</em>}
              </label>
              <label className="field">
                <span>{formCopy.email}</span>
                <input type="email" value={form.email} onChange={update('email')} autoComplete="email" required />
                {errors.email && <em className="field-error">{errors.email}</em>}
              </label>
            </div>
            <label className="field">
              <span>{formCopy.phone}</span>
              <input type="tel" value={form.phone} onChange={update('phone')} autoComplete="tel" placeholder="+32 …" required />
              {errors.phone && <em className="field-error">{errors.phone}</em>}
            </label>
          </section>

          <section className="checkout-block">
            <h2>{formCopy.addressHeading}</h2>
            <label className="field">
              <span>{formCopy.line1}</span>
              <input type="text" value={form.line1} onChange={update('line1')} autoComplete="address-line1" required />
              {errors.line1 && <em className="field-error">{errors.line1}</em>}
            </label>
            <label className="field">
              <span>
                {formCopy.line2} <i>({formCopy.optional})</i>
              </span>
              <input type="text" value={form.line2} onChange={update('line2')} autoComplete="address-line2" />
            </label>
            <div className="field-row checkout-geo">
              <label className="field">
                <span>{formCopy.city}</span>
                <input type="text" value={form.suburb} onChange={update('suburb')} autoComplete="address-level2" required />
                {errors.suburb && <em className="field-error">{errors.suburb}</em>}
              </label>
              <div className="field">
                <span>{formCopy.country}</span>
                <CountrySelect
                  value={form.country}
                  invalid={Boolean(errors.country)}
                  onChange={setCountry}
                  placeholder={formCopy.countryPlaceholder}
                />
                {errors.country && <em className="field-error">{errors.country}</em>}
              </div>
              <label className="field field-sm">
                <span>{formCopy.postalCode}</span>
                <input
                  type="text"
                  maxLength={12}
                  value={form.postcode}
                  onChange={(e) => {
                    const value = e.target.value.slice(0, 12)
                    setForm((prev) => ({ ...prev, postcode: value }))
                    setErrors((prev) => (prev.postcode ? { ...prev, postcode: undefined } : prev))
                  }}
                  autoComplete="postal-code"
                  required
                />
                {errors.postcode && <em className="field-error">{errors.postcode}</em>}
              </label>
            </div>
            <p className="checkout-hint">{t('footer.ships')}</p>
          </section>

          <section className="checkout-block">
            <h2>{flow.deliveryHeading}</h2>
            {totals.freeShipping ? (
              <p className="cart-ship-hint is-active">{flow.freeShippingOnOrder}</p>
            ) : null}
            <div className="ship-method-list">
              {shipMethods.map((method) => (
                <label key={method.id} className={`ship-method${shipMethodId === method.id ? ' is-on' : ''}`}>
                  <input
                    type="radio"
                    name="shipMethod"
                    checked={shipMethodId === method.id}
                    onChange={() => setShipMethodId(method.id)}
                  />
                  <span>
                    <strong>{method.name}</strong>
                    <small>{method.eta}</small>
                  </span>
                  <em>{totals.freeShipping ? formCopy.shippingFree : money(method.price)}</em>
                </label>
              ))}
            </div>

            <ServicePointPicker
              rateId={shipMethodId}
              countryCode={form.country}
              postalCode={form.postcode}
              city={form.suburb}
              selectedId={servicePoint?.id || null}
              onSelect={setServicePoint}
            />
          </section>

          <section className="checkout-block">
            <label className="checkout-ack">
              <input type="checkbox" checked={legalAck} onChange={(e) => setLegalAck(e.target.checked)} />
              <span>{flow.ackLabel}</span>
            </label>
          </section>

          {submitError ? <p className="checkout-error">{submitError}</p> : null}

          {!clientSecret ? (
            <>
              <div className="checkout-actions">
                <Link className="checkout-back" to="/">{flow.keepBrowsing}</Link>
                <button className="checkout-submit" type="submit" disabled={busy || !legalAck}>
                  {busy
                    ? flow.preparingCard || flow.submitting
                    : t('checkout.flow.continueToCard', { total: money(totals.total) })}
                </button>
              </div>
              <p className="micro-note">{flow.elementsNote || flow.stripeNote}</p>
            </>
          ) : (
            <section className="checkout-block checkout-stripe-block">
              <h2>{flow.cardHeading}</h2>
              <p className="checkout-hint">
                {t('checkout.flow.orderReady', { orderId: pendingOrderId })}
              </p>
              <StripeElementsPay
                clientSecret={clientSecret}
                amount={totals.total}
                returnUrl={`${window.location.origin}/order/${encodeURIComponent(pendingOrderId)}?paid=1`}
                onSuccess={onPaymentSuccess}
                labels={stripeLabels}
              />
            </section>
          )}
        </div>

        <aside className="checkout-summary">
          <h2>{formCopy.summaryHeading}</h2>
          <OrderDealsSummary items={items} totals={totals} className="order-deals--checkout" />
          {promoCode ? (
            <div className="cart-promo-applied">
              <span>{t('cart.discount.applied', { code: promoCode })}</span>
              <button type="button" onClick={removePromo}>{cart.discount.remove}</button>
            </div>
          ) : (
            <div className="cart-promo">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={cart.discount.placeholder}
                aria-label={cart.discount.label}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    onApplyPromo(e)
                  }
                }}
              />
              <button type="button" onClick={onApplyPromo}>{cart.discount.apply}</button>
            </div>
          )}
          {codeError ? <p className="cart-error">{codeError}</p> : null}
          <dl className="cart-totals">
            <div>
              <dt>{formCopy.subtotal}</dt>
              <dd>{money(totals.subtotal)}</dd>
            </div>
            {totals.discount > 0 ? (
              <div className="is-discount">
                <dt>
                  {totals.appliedSource === 'volume' ? t('shop.volumeSavings') : cart.discount.label} ({totals.discountPercent}%)
                </dt>
                <dd>−{money(totals.discount)}</dd>
              </div>
            ) : null}
            <div>
              <dt>{formCopy.shipping}</dt>
              <dd>{totals.shippingFee === 0 ? formCopy.shippingFree : money(totals.shippingFee)}</dd>
            </div>
            <div className="cart-grand">
              <dt>{formCopy.total}</dt>
              <dd>{money(totals.total)}</dd>
            </div>
          </dl>
        </aside>
      </form>
    </main>
  )
}
