import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { money } from '../lib/pricing'
import { readStripeSession } from '../lib/stripe-checkout'
import { BUSINESS_EMAIL, whatsappHref } from '../lib/brand'
import { useT } from '../i18n/LocaleContext'
import { countryName } from '../lib/eu-countries'
import { trackPurchase } from '../lib/data-layer'

function CopyValue({ label, value, copyLabel, copiedLabel }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="pay-row">
      <span className="pay-label">{label}</span>
      <span className="pay-value">{value}</span>
      <button type="button" onClick={copy} aria-label={`Copy ${label}`}>
        {copied ? copiedLabel : copyLabel}
      </button>
    </div>
  )
}

function countryLabel(code, t) {
  return countryName(t, code)
}

export default function OrderConfirmation() {
  const { orderId } = useParams()
  const t = useT()
  const processing = t('checkout.processing')
  const confirm = t('checkout.confirm')
  const formCopy = t('checkout.form')
  const labels = confirm?.labels ?? {}

  const [params] = useSearchParams()
  const sessionId = params.get('session_id') || ''
  const redirectStatus = params.get('redirect_status') || ''
  const paidFlag = params.get('paid') === '1' || redirectStatus === 'succeeded'
  const [order, setOrder] = useState(null)
  const [paid, setPaid] = useState(paidFlag)
  const [checking, setChecking] = useState(Boolean(sessionId) && !paidFlag)

  const firstName = order?.name?.split(' ')?.[0]

  useDocumentMeta({
    title: `${processing.reference} ${orderId} — ${t('common.brand')}`,
    description: processing.paid?.body ?? t('meta.description'),
    bodyClass: 'page-content page-checkout',
  })

  useEffect(() => {
    try {
      const raw =
        sessionStorage.getItem('nexum.lastOrder') ?? sessionStorage.getItem('tigerlabz.lastOrder')
      const parsed = raw ? JSON.parse(raw) : null
      if (parsed?.orderId === orderId) setOrder(parsed)
    } catch {
      setOrder(null)
    }
  }, [orderId])

  useEffect(() => {
    if (!paid || !order?.orderId) return
    trackPurchase({
      transactionId: order.orderId,
      value: order.totals?.grandTotal ?? order.totals?.total,
      shipping: order.totals?.shipping ?? order.totals?.shippingFee ?? 0,
      coupon: order.totals?.promoCode || '',
      items: order.items || [],
      userId: order.userId || '',
      paymentStatus: paid ? 'paid' : 'pending',
      customer: {
        email: order.email,
        phone: order.phone,
        name: order.name,
        shipping: order.shipping,
        orderId: order.orderId,
        userId: order.userId || '',
      },
    })
  }, [paid, order])

  useEffect(() => {
    if (paidFlag) {
      setPaid(true)
      setChecking(false)
      return undefined
    }
    if (!sessionId) return undefined
    let active = true
    readStripeSession(sessionId)
      .then((result) => {
        if (active) setPaid(Boolean(result.paid))
      })
      .catch(() => {
        if (active) setPaid(false)
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [sessionId, paidFlag])

  const emailTail = order?.emailSent
    ? t('checkout.confirm.emailSent', { email: order.email })
    : order?.email
      ? order.emailError
        ? t('checkout.confirm.emailFailedDetail', { detail: order.emailError })
        : confirm.emailFailed
      : confirm.savePage

  const shipCountry = order?.shipping?.country || order?.shipping?.state

  return (
    <main id="content" className="content-page section-wrap confirm-page">
      <div className="confirm-hero">
        <span className={`confirm-check${paid ? ' is-paid' : ''}`} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="m5 12 5 5L20 7" />
          </svg>
        </span>
        <p className="content-eyebrow">{confirm.eyebrow}</p>
        <h1 className="content-title">
          {firstName ? t('checkout.confirm.titleWithName', { name: firstName }) : confirm.title}
        </h1>
        <p className="lead">
          {t('checkout.confirm.referenceLead', { orderId })}
          {emailTail}
        </p>
        <div className="confirm-status-pill">
          {checking ? 'Checking payment…' : paid ? 'Payment received' : 'Awaiting payment'}
        </div>
      </div>

      <div className="confirm-layout">
        <div className="confirm-main">
          <section className="confirm-block">
            <h2>{checking ? confirm.loadingPayment : paid ? processing.paid?.title : confirm.payHeading}</h2>
            <p className="confirm-block__text">
              {checking ? confirm.loadingPayment : paid ? processing.paid?.body : confirm.payIntro}
            </p>
            <CopyValue
              label={labels.reference}
              value={orderId}
              copyLabel={confirm.copy}
              copiedLabel={confirm.copied}
            />
          </section>

          <section className="confirm-block">
            <h2>{confirm.nextHeading}</h2>
            <ol className="confirm-steps">
              <li>{confirm.step1}</li>
              <li>{confirm.step2}</li>
              <li>{processing.paid?.body}</li>
            </ol>
            <div className="confirm-help">
              <a href={whatsappHref(t('whatsapp.order'))} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
              <Link to="/contact">{t('contact.title')}</Link>
              <a href={`mailto:${BUSINESS_EMAIL}`}>{BUSINESS_EMAIL}</a>
            </div>
          </section>
        </div>

        {order && (
          <aside className="confirm-summary">
            <h2>{formCopy.summaryHeading}</h2>
            <ul className="summary-lines">
              {order.items.map((item) => (
                <li key={item.id}>
                  <span className="summary-info">
                    <strong>{item.compound}</strong>
                    <span>
                      {item.size} · ×{item.qty}
                    </span>
                  </span>
                  <span className="summary-price">
                    {item.isFree ? t('cart.free') : money(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="cart-totals">
              <div>
                <dt>{formCopy.subtotal}</dt>
                <dd>{money(order.totals.subtotal)}</dd>
              </div>
              {order.totals.discount > 0 && (
                <div className="is-discount">
                  <dt>
                    {formCopy.discount} ({order.totals.discountPercent}%)
                  </dt>
                  <dd>−{money(order.totals.discount)}</dd>
                </div>
              )}
              <div>
                <dt>{formCopy.shipping}</dt>
                <dd>
                  {order.totals.shippingFee === 0 ? formCopy.shippingFree : money(order.totals.shippingFee)}
                </dd>
              </div>
              <div className="cart-grand">
                <dt>{formCopy.total}</dt>
                <dd>{money(order.totals.total)}</dd>
              </div>
            </dl>
            {order.shipping?.methodLabel && (
              <p className="checkout-hint">{order.shipping.methodLabel}</p>
            )}
            <div className="confirm-ship">
              <h3>{confirm.shippingTo}</h3>
              <p>
                {order.name}
                <br />
                {[order.shipping.line1, order.shipping.line2].filter(Boolean).join(', ')}
                <br />
                {[order.shipping.suburb, order.shipping.postcode].filter(Boolean).join(' ')}
                <br />
                {countryLabel(shipCountry, t)}
              </p>
            </div>
          </aside>
        )}
      </div>

      <div className="confirm-footer-actions">
        <Link className="confirm-cta" to="/shop">
          {confirm.backCatalogue}
        </Link>
        <Link className="confirm-cta-secondary" to="/account">
          View account
        </Link>
      </div>
    </main>
  )
}
