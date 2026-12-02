import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import StatusLabel from '../components/StatusLabel'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../lib/admin-api'
import { sendOrderStatusEmail } from '../lib/email'
import {
  DASHBOARD_ORDER_STATUSES,
  canCreateLabel,
  dashboardStatus,
  nextDashboardStatus,
} from '../lib/order-status'
import { productImageUrl } from '../lib/storage'
import { fmtMoney, formatDate, paymentLabel, statusTone, supabase } from '../lib/supabase'

const COUNTRY_NAMES = {
  ES: 'Spain',
  FR: 'France',
  DE: 'Germany',
  PT: 'Portugal',
  IT: 'Italy',
  NL: 'Netherlands',
  BE: 'Belgium',
  IE: 'Ireland',
  LU: 'Luxembourg',
  AU: 'Australia',
}

function countryLabel(raw) {
  const value = String(raw || '').trim()
  if (!value) return ''
  const code = value.toUpperCase()
  if (COUNTRY_NAMES[code]) return COUNTRY_NAMES[code]
  return /^[A-Za-z]{2}$/.test(value) ? code : value
}

function CopyButton({ value, label = 'Copy' }) {
  const [done, setDone] = useState(false)
  if (!value) return null
  return (
    <button
      type="button"
      className="copy-btn"
      onClick={async (e) => {
        e.preventDefault()
        try {
          await navigator.clipboard.writeText(String(value))
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        } catch {
          /* ignore */
        }
      }}
    >
      {done ? 'Copied' : label}
    </button>
  )
}

export default function OrderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const [order, setOrder] = useState(null)
  const [items, setItems] = useState([])
  const [shipments, setShipments] = useState([])
  const [creatingLabel, setCreatingLabel] = useState(false)
  const [labelFlash, setLabelFlash] = useState('')
  const [adminNotes, setAdminNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingStatus, setSavingStatus] = useState(false)
  const [savingNotes, setSavingNotes] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmAddress, setConfirmAddress] = useState(false)
  const [statusFlash, setStatusFlash] = useState('')
  const [notesFlash, setNotesFlash] = useState('')
  const [shipFlash, setShipFlash] = useState('')
  const [savingShip, setSavingShip] = useState(false)
  const [editingShip, setEditingShip] = useState(false)
  const [shipForm, setShipForm] = useState({
    customer_name: '',
    customer_phone: '',
    line1: '',
    line2: '',
    houseNumber: '',
    suburb: '',
    postcode: '',
    country: '',
    servicePointId: '',
  })
  const [error, setError] = useState('')

  const hydrateShipForm = (ord) => {
    const ship = ord?.shipping || {}
    setShipForm({
      customer_name: ord?.customer_name || '',
      customer_phone: ord?.customer_phone || ship.phone || '',
      line1: ship.line1 || ship.address || '',
      line2: ship.line2 || '',
      houseNumber: ship.houseNumber || '',
      suburb: ship.suburb || ship.city || '',
      postcode: ship.postcode || '',
      country: ship.country || ship.countryCode || ship.state || '',
      servicePointId: ship.servicePointId || '',
    })
  }

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      const [{ data: ord, error: oErr }, { data: lines, error: iErr }, ships] =
        await Promise.all([
          supabase.from('orders').select('*').eq('id', id).maybeSingle(),
          supabase.from('order_items').select('*').eq('order_id', id),
          supabase
            .from('shipments')
            .select('*')
            .eq('order_id', id)
            .order('created_at', { ascending: false }),
        ])

      if (!alive) return
      if (oErr || iErr) {
        setError(oErr?.message || iErr?.message)
        setLoading(false)
        return
      }
      if (!ord) {
        setError('Order not found')
        setLoading(false)
        return
      }
      setOrder(ord)
      setAdminNotes(ord.admin_notes || '')
      hydrateShipForm(ord)
      setEditingShip(false)
      setItems(lines || [])
      setShipments(ships.error ? [] : ships.data || [])
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [id])

  const setOrderStatus = async (nextCode) => {
    const nextStatus = dashboardStatus(nextCode)
    if (!order || nextStatus.db === order.status || savingStatus) return
    setSavingStatus(true)
    setError('')
    setStatusFlash('')

    const { error: err } = await supabase
      .from('orders')
      .update({ status: nextStatus.db })
      .eq('id', id)
    if (err) {
      setSavingStatus(false)
      setError(err.message)
      return
    }

    const updatedOrder = { ...order, status: nextStatus.db }
    setOrder(updatedOrder)

    let emailed = false
    let emailError = ''
    if (nextStatus.code !== 'AWAITING_PAYMENT') {
      try {
        const result = await sendOrderStatusEmail(updatedOrder, nextStatus.db)
        emailed = Boolean(result.success && !result.skipped)
        emailError = result.error || ''
        if (!result.success && !result.skipped) {
          console.warn('[order-email]', result.error)
        }
      } catch (e) {
        emailError = e?.message || 'Email send failed'
        console.warn('[order-email]', emailError)
      }
    }

    setSavingStatus(false)
    if (nextStatus.code === 'AWAITING_PAYMENT') {
      setStatusFlash(`Status set to ${nextStatus.label}`)
    } else if (emailed) {
      setStatusFlash(`Status set to ${nextStatus.label} — customer emailed`)
    } else {
      setStatusFlash(
        `Status set to ${nextStatus.label} — email could not be sent${emailError ? ` (${emailError})` : ''}`,
      )
    }
    setTimeout(() => setStatusFlash(''), 4200)
  }

  const saveNotes = async (e) => {
    e?.preventDefault?.()
    if (!order || savingNotes) return
    setSavingNotes(true)
    setError('')
    setNotesFlash('')
    const { error: err } = await supabase
      .from('orders')
      .update({ admin_notes: adminNotes })
      .eq('id', id)
    setSavingNotes(false)
    if (err) {
      setError(err.message)
      return
    }
    setOrder((prev) => ({ ...prev, admin_notes: adminNotes }))
    setNotesFlash('Notes saved')
    setTimeout(() => setNotesFlash(''), 2200)
  }

  const deleteOrder = async () => {
    if (!order || deleting) return
    setDeleting(true)
    setError('')
    const { error: err } = await supabase.from('orders').delete().eq('id', id)
    if (err) {
      setDeleting(false)
      setConfirmDelete(false)
      setError(err.message)
      return
    }
    navigate('/orders')
  }

  const patchShipField = (key, value) => {
    setShipForm((prev) => ({ ...prev, [key]: value }))
  }

  const persistShipAddress = async () => {
    if (!order || savingShip) return
    setSavingShip(true)
    setError('')
    setShipFlash('')
    const nextShipping = {
      ...(order.shipping || {}),
      line1: shipForm.line1.trim(),
      address: shipForm.line1.trim(),
      line2: shipForm.line2.trim(),
      houseNumber: shipForm.houseNumber.trim(),
      suburb: shipForm.suburb.trim(),
      city: shipForm.suburb.trim(),
      postcode: shipForm.postcode.trim(),
      country: ship.country || ship.countryCode || ship.state || '',
      countryCode: ship.countryCode || (String(ship.country || '').trim().length === 2 ? String(ship.country).trim().toUpperCase() : ship.countryCode || ''),
      servicePointId: shipForm.servicePointId.trim() || order.shipping?.servicePointId || null,
    }
    const { error: err } = await supabase
      .from('orders')
      .update({
        customer_name: shipForm.customer_name.trim(),
        customer_phone: shipForm.customer_phone.trim(),
        shipping: nextShipping,
      })
      .eq('id', id)
    setSavingShip(false)
    setConfirmAddress(false)
    if (err) {
      setError(err.message)
      return
    }
    const updated = {
      ...order,
      customer_name: shipForm.customer_name.trim(),
      customer_phone: shipForm.customer_phone.trim(),
      shipping: nextShipping,
    }
    setOrder(updated)
    hydrateShipForm(updated)
    setEditingShip(false)
    setShipFlash('Delivery address saved')
    setTimeout(() => setShipFlash(''), 2500)
  }

  const requestSaveShip = () => {
    if (!order || savingShip) return
    const active = shipments.some((row) =>
      ['pending', 'labelled', 'in_transit'].includes(String(row.status || '').toLowerCase()),
    )
    const code = dashboardStatus(order.status).code
    if (code !== 'PAID' && code !== 'FULFILLING') {
      setError('Address can be corrected only while the order is paid or fulfilling.')
      return
    }
    if (active) {
      setError('Cancel the existing label before changing the address.')
      return
    }
    persistShipAddress()
  }

  const createLabel = async () => {
    if (!order || creatingLabel) return
    setCreatingLabel(true)
    setError('')
    setLabelFlash('')
    try {
      const token = session?.access_token
      if (!token) throw new Error('Sign in again to create a label')
      const response = await adminFetch(`/api/admin/orders/${encodeURIComponent(id)}/labels`, {
        method: 'POST',
        token,
        body: JSON.stringify({}),
      })
      const payload = await response.json().catch(() => ({}))
      if (payload.shipment) {
        setShipments((prev) => [
          payload.shipment,
          ...prev.filter((row) => row.id !== payload.shipment.id),
        ])
      }
      if (!response.ok) throw new Error(payload.error || 'Label creation failed')
      if (dashboardStatus(order.status).code === 'PAID') {
        setOrder((prev) => ({ ...prev, status: 'Processing' }))
      }
      setLabelFlash(
        payload.reused
          ? `Shipment ${payload.shipment?.sendcloud_shipment_id || ''} already exists`
          : `Label created · shipment ${payload.shipment?.sendcloud_shipment_id || ''}`,
      )
    } catch (err) {
      setError(err.message || 'Label creation failed')
    } finally {
      setCreatingLabel(false)
    }
  }

  const downloadLabel = async (shipmentId) => {
    const token = session?.access_token
    if (!token) {
      setError('Sign in again to download the label')
      return
    }
    const response = await adminFetch(`/api/admin/shipments/${shipmentId}/label`, { token })
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}))
      setError(payload.error || 'Could not download the label')
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const notesDirty = order && adminNotes !== (order.admin_notes || '')
  const next = order ? nextDashboardStatus(order.status) : null
  const ship = order?.shipping || {}
  const phone = order?.customer_phone || ship.phone || ''
  const cityLine = [ship.postcode, ship.suburb || ship.city].filter(Boolean).join(' ')
  const countryName = countryLabel(ship.country || ship.countryCode || ship.state)
  const current = order ? dashboardStatus(order.status) : null
  const hasActiveLabel = shipments.some((row) =>
    ['pending', 'labelled', 'in_transit'].includes(String(row.status || '').toLowerCase()),
  )
  const statusCode = order ? dashboardStatus(order.status).code : ''
  const canEditAddress = (statusCode === 'PAID' || statusCode === 'FULFILLING') && !hasActiveLabel
  const showCreateLabel = Boolean(order && canCreateLabel(order.status) && !hasActiveLabel)

  const ACTION_LABELS = {
    PAID: ['Mark paid', 'Paid'],
    FULFILLING: ['Mark as preparing', 'Preparing'],
    SHIPPED: ['Mark as shipped', 'Shipped'],
    DELIVERED: ['Mark as received', 'Received'],
  }

  const pipeline = useMemo(
    () => ['AWAITING_PAYMENT', 'PAID', 'FULFILLING', 'SHIPPED', 'DELIVERED'],
    [],
  )

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Loading order…</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="page">
        <p className="form-error banner">{error || 'Order not found'}</p>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => navigate('/orders')}
        >
          Back to orders
        </button>
      </div>
    )
  }

  const activeIdx = pipeline.indexOf(current.code)
  const isCancelled = current.code === 'CANCELLED'

  return (
    <div className="page order-detail-page">
      <header className="page-head order-detail-head">
        <div>
          <Link className="back-link" to="/orders">
            ← All orders
          </Link>
          <div className="order-title-row">
            <h1>{order.id}</h1>
            <CopyButton value={order.id} label="Copy ID" />
          </div>
          <p className="page-sub">
            Placed {formatDate(order.created_at)} ·{' '}
            {paymentLabel(order.payment_method)}
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="btn-danger"
            disabled={deleting}
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete order"
          >
            <ShortLabel full="Delete order" short="Delete" />
          </button>
          <span className={`status-pill lg tone-${statusTone(order.status)}`}>
            <StatusLabel status={order.status} />
          </span>
        </div>
      </header>

      {order.status === 'Awaiting payment' && (
        <div className="order-alert warn">
          <div>
            <strong>Waiting on PayID transfer</strong>
            <p>
              Customer should use order ID <code>{order.id}</code> as the
              transfer reference.
            </p>
          </div>
        </div>
      )}

      <div className="detail-grid order-detail-grid">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>Items</h2>
              <span className="muted">
                {items.reduce((n, i) => n + (i.qty || 0), 0)} units
              </span>
            </div>
            <ul className="order-item-list">
              {items.map((item) => (
                <li key={item.id} className="order-item">
                  <div className="order-item-img">
                    {item.img ? (
                      <img src={productImageUrl(item.img)} alt="" />
                    ) : (
                      <span className="order-item-fallback" aria-hidden="true">
                        {(item.name || '?').charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="order-item-copy">
                    <strong>{item.name}</strong>
                    <span>{item.variant_label || 'Standard'}</span>
                  </div>
                  <div className="order-item-qty">×{item.qty}</div>
                  <div className="order-item-price">
                    <strong>
                      {Number(item.price) === 0
                        ? 'FREE'
                        : fmtMoney(item.price * item.qty)}
                    </strong>
                    <span>
                      {Number(item.price) === 0
                        ? 'Gift'
                        : `${fmtMoney(item.price)} each`}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="totals-box">
              <div>
                <span>Subtotal</span>
                <strong>{fmtMoney(order.subtotal)}</strong>
              </div>
              <div>
                <span>Shipping</span>
                <strong>{fmtMoney(order.shipping_fee)}</strong>
              </div>
              {Number(order.discount) > 0 && (
                <div>
                  <span>Discount</span>
                  <strong>−{fmtMoney(order.discount)}</strong>
                </div>
              )}
              <div className="total">
                <span>Total due</span>
                <strong>{fmtMoney(order.total)}</strong>
              </div>
              {order.points_earned > 0 && (
                <div>
                  <span>Points earned</span>
                  <strong>{order.points_earned}</strong>
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Shipment &amp; label</h2>
              {creatingLabel && <span className="muted">Creating…</span>}
            </div>
            {showCreateLabel && (
              <div className="label-form">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={creatingLabel}
                  onClick={createLabel}
                >
                  {creatingLabel ? (
                    <ShortLabel full="Creating label…" short="Creating…" />
                  ) : (
                    <ShortLabel full="Create label" short="Label" />
                  )}
                </button>
                <p className="muted label-note">
                  {order.shipping?.shippingOptionCode
                    ? `Option ${order.shipping.shippingOptionCode}. `
                    : 'Option comes from the shipping method. '}
                  The pickup point must be that same carrier.
                </p>
              </div>
            )}
            {!canCreateLabel(order.status) && !hasActiveLabel && (
              <p className="muted">Mark the order paid before creating a label.</p>
            )}
            {labelFlash && <p className="form-ok">{labelFlash}</p>}
            {shipments.length > 0 && (
              <ul className="shipment-list">
                {shipments.map((row) => (
                  <li key={row.id}>
                    <div>
                      <strong>{row.status}</strong>
                      <span>Shipment {row.sendcloud_shipment_id || '—'}</span>
                      {row.sendcloud_parcel_id && <span>Parcel {row.sendcloud_parcel_id}</span>}
                      {row.tracking_number && <span>Tracking {row.tracking_number}</span>}
                      {row.failure_reason && <span className="form-error">{row.failure_reason}</span>}
                    </div>
                    <div className="shipment-actions">
                      {row.tracking_url && (
                        <a href={row.tracking_url} target="_blank" rel="noreferrer">
                          Track
                        </a>
                      )}
                      {row.sendcloud_parcel_id && row.status !== 'failed' && (
                        <button type="button" className="btn-ghost" onClick={() => downloadLabel(row.id)} aria-label="Print label">
                          <ShortLabel full="Label PDF" short="Print" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel notes-panel">
            <h2>Internal notes</h2>
            <p className="panel-help">
              Private — payment refs, tracking, pack notes. Not shown to the customer.
            </p>
            <form className="stack-form" onSubmit={saveNotes}>
              <textarea
                rows={4}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Pack notes, carrier reference, payment ref…"
              />
              {(notesDirty || savingNotes) && (
                <div className="order-save-row">
                  <button className="btn-primary" type="submit" disabled={savingNotes}>
                    {savingNotes ? 'Saving…' : <ShortLabel full="Save notes" short="Save" />}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setAdminNotes(order.admin_notes || '')}
                  >
                    Discard
                  </button>
                </div>
              )}
              {notesFlash && <p className="form-ok">{notesFlash}</p>}
            </form>
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <h2>Customer</h2>
            <div className="customer-card">
              <div className="customer-avatar" aria-hidden="true">
                {(order.customer_name || order.customer_email || '?')
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div>
                <strong>{order.customer_name || 'Guest'}</strong>
                <div className="customer-contact">
                  {order.customer_email ? (
                    <a href={`mailto:${order.customer_email}`}>
                      {order.customer_email}
                    </a>
                  ) : (
                    <span className="muted">No email</span>
                  )}
                  <CopyButton value={order.customer_email} />
                </div>
                {phone && (
                  <div className="customer-contact">
                    <a href={`tel:${phone}`}>{phone}</a>
                    <CopyButton value={phone} />
                  </div>
                )}
              </div>
            </div>

            <div className="ship-block">
              <div className="panel-head" style={{ marginBottom: 8 }}>
                <span className="ship-block-label">Ship to</span>
                {!editingShip ? (
                  canEditAddress ? (
                    <button type="button" className="btn-ghost" onClick={() => setEditingShip(true)}>
                      Edit address
                    </button>
                  ) : (
                    <span className="muted">
                      {hasActiveLabel
                        ? 'Address locked — a label already exists'
                        : 'Address can be edited on paid or fulfilling orders'}
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      hydrateShipForm(order)
                      setEditingShip(false)
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>

              {editingShip ? (
                <form
                  className="ship-edit-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    requestSaveShip()
                  }}
                >
                  <div className="ship-edit-grid">
                    <label>
                      Customer name
                      <input
                        value={shipForm.customer_name}
                        onChange={(e) => patchShipField('customer_name', e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        value={shipForm.customer_phone}
                        onChange={(e) => patchShipField('customer_phone', e.target.value)}
                      />
                    </label>
                    <label>
                      Address line 1
                      <input
                        value={shipForm.line1}
                        onChange={(e) => patchShipField('line1', e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      House number
                      <input
                        value={shipForm.houseNumber}
                        onChange={(e) => patchShipField('houseNumber', e.target.value)}
                      />
                    </label>
                    <label>
                      Address line 2
                      <input
                        value={shipForm.line2}
                        onChange={(e) => patchShipField('line2', e.target.value)}
                      />
                    </label>
                    <label>
                      City / suburb
                      <input
                        value={shipForm.suburb}
                        onChange={(e) => patchShipField('suburb', e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Postcode
                      <input
                        value={shipForm.postcode}
                        onChange={(e) => patchShipField('postcode', e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Country
                      <input value={shipForm.country} readOnly />
                    </label>
                    {ship.servicePointId || ship.servicePointName ? (
                      <label className="span-2">
                        Service point ID
                        <input
                          value={shipForm.servicePointId}
                          onChange={(e) => patchShipField('servicePointId', e.target.value)}
                        />
                      </label>
                    ) : null}
                  </div>
                  <div className="ship-edit-actions">
                    <button type="submit" className="btn-primary" disabled={savingShip}>
                      {savingShip ? 'Saving…' : <ShortLabel full="Save address" short="Save" />}
                    </button>
                    {hasActiveLabel && (
                      <span className="muted">An active label already used the previous address.</span>
                    )}
                  </div>
                </form>
              ) : (
                <>
                  <p>
                    {[ship.line1, ship.line2].filter(Boolean).join(', ') || '—'}
                    {cityLine && (
                      <>
                        <br />
                        {cityLine}
                      </>
                    )}
                    {countryName && (
                      <>
                        <br />
                        {countryName}
                      </>
                    )}
                  </p>
                  {(ship.method || ship.servicePointName) && (
                    <dl className="ship-meta">
                      {ship.method && (
                        <div>
                          <dt>Method</dt>
                          <dd>{ship.methodLabel || ship.method}</dd>
                        </div>
                      )}
                      {ship.servicePointName && (
                        <div>
                          <dt>Pickup</dt>
                          <dd>{ship.servicePointName}</dd>
                        </div>
                      )}
                    </dl>
                  )}
                </>
              )}
              {shipFlash && <p className="form-ok">{shipFlash}</p>}
            </div>

            <dl className="order-facts">
              <div>
                <dt>Payment</dt>
                <dd>{paymentLabel(order.payment_method)}</dd>
              </div>
              <div>
                <dt>Affiliate</dt>
                <dd>
                  {order.affiliate_code ? (
                    <>
                      <code>{order.affiliate_code}</code>
                      <CopyButton value={order.affiliate_code} />
                    </>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Refunded</dt>
                <dd>{fmtMoney(order.refunded_total)}</dd>
              </div>
              {order.stripe_payment_intent_id && (
                <div className="span-2">
                  <dt>Stripe</dt>
                  <dd>
                    {order.stripe_payment_intent_id}
                    <CopyButton value={order.stripe_payment_intent_id} />
                  </dd>
                </div>
              )}
              {order.notes && (
                <div className="span-2">
                  <dt>Customer note</dt>
                  <dd>{order.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="panel status-panel">
            <div className="panel-head">
              <h2>Status</h2>
              {savingStatus && <span className="muted">Updating…</span>}
            </div>

            {next && !isCancelled && (
              <button
                type="button"
                className="btn-primary status-next-btn"
                disabled={savingStatus}
                onClick={() => setOrderStatus(next.code)}
              >
                {ACTION_LABELS[next.code] ? (
                  <ShortLabel full={ACTION_LABELS[next.code][0]} short={ACTION_LABELS[next.code][1]} />
                ) : (
                  <ShortLabel full={`Mark as ${next.label}`} short={next.short || next.label} />
                )}
              </button>
            )}

            <div className="status-picker" role="radiogroup" aria-label="Order status">
              {pipeline.map((code) => {
                const s = DASHBOARD_ORDER_STATUSES.find((item) => item.code === code)
                if (!s) return null
                const active = current.code === s.code
                const stepIdx = pipeline.indexOf(s.code)
                const reached = !isCancelled && activeIdx >= 0 && stepIdx <= activeIdx
                return (
                  <button
                    key={s.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={savingStatus || active}
                    className={`status-option tone-${s.tone}${active ? ' active' : ''}${reached && !active ? ' reached' : ''}`}
                    onClick={() => setOrderStatus(s.code)}
                  >
                    <span className="status-option-check" aria-hidden="true" />
                    <span className="status-option-label">{s.label}</span>
                  </button>
                )
              })}
            </div>

            <label className="status-other">
              <span>Other status</span>
              <select
                value={pipeline.includes(current.code) ? '' : current.code}
                onChange={(e) => {
                  if (e.target.value) setOrderStatus(e.target.value)
                }}
                disabled={savingStatus}
              >
                <option value="">Choose…</option>
                {DASHBOARD_ORDER_STATUSES.filter((s) => !pipeline.includes(s.code)).map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            {statusFlash && <p className="form-ok status-flash">{statusFlash}</p>}
            {error && <p className="form-error">{error}</p>}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        danger
        busy={deleting}
        title="Delete this order?"
        message={`Order ${order.id} and all of its line items will be permanently removed. This cannot be undone.`}
        confirmLabel={<ShortLabel full="Delete order" short="Delete" />}
        cancelLabel="Keep order"
        onCancel={() => {
          if (!deleting) setConfirmDelete(false)
        }}
        onConfirm={deleteOrder}
      />

      <ConfirmDialog
        open={confirmAddress}
        busy={savingShip}
        title="Update address with an active label?"
        message="This order already has an active Sendcloud shipment. Saving only updates the order record — regenerate a label if the carrier needs the corrected address."
        confirmLabel={<ShortLabel full="Save address" short="Save" />}
        cancelLabel="Cancel"
        onCancel={() => {
          if (!savingShip) setConfirmAddress(false)
        }}
        onConfirm={persistShipAddress}
      />
    </div>
  )
}
