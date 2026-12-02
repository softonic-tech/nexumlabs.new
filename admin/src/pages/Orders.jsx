import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ShortLabel from '../components/ShortLabel'
import StatusLabel from '../components/StatusLabel'
import { EmptyState, LoadingBlock, SearchInput } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../lib/admin-api'
import { DASHBOARD_ORDER_STATUSES, canCreateLabel, dashboardStatus } from '../lib/order-status'
import {
  fmtMoney,
  formatDate,
  formatRelative,
  paymentLabel,
  statusTone,
  supabase,
} from '../lib/supabase'

const PRINTABLE = new Set(['pending', 'labelled', 'in_transit'])

function activeShipment(order) {
  return (order.shipments || []).find(
    (s) => s.sendcloud_parcel_id && PRINTABLE.has(String(s.status || '').toLowerCase()),
  )
}

export default function Orders() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkFlash, setBulkFlash] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    const columns =
      'id, customer_name, customer_email, customer_phone, status, total, created_at, payment_method, shipping_fee, discount'
    let { data, error: err } = await supabase
      .from('orders')
      .select(
        `${columns}, shipments(id, status, sendcloud_shipment_id, sendcloud_parcel_id, tracking_number)`,
      )
      .order('created_at', { ascending: false })

    if (err) {
      const fallback = await supabase.from('orders').select(columns).order('created_at', { ascending: false })
      data = fallback.data
      err = fallback.error
    }

    if (err) setError(err.message)
    setOrders(data || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const counts = useMemo(() => {
    const map = { all: orders.length }
    DASHBOARD_ORDER_STATUSES.forEach((s) => {
      map[s.code] = 0
    })
    orders.forEach((o) => {
      const code = dashboardStatus(o.status).code
      map[code] = (map[code] || 0) + 1
    })
    return map
  }, [orders])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return orders.filter((o) => {
      if (status !== 'all' && dashboardStatus(o.status).code !== status) return false
      if (!term) return true
      return (
        o.id.toLowerCase().includes(term) ||
        (o.customer_name || '').toLowerCase().includes(term) ||
        (o.customer_email || '').toLowerCase().includes(term) ||
        (o.customer_phone || '').toLowerCase().includes(term)
      )
    })
  }, [orders, q, status])

  const filteredIds = useMemo(() => filtered.map((o) => o.id), [filtered])
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selected.has(id))
  const selectedOrders = useMemo(
    () => orders.filter((o) => selected.has(o.id)),
    [orders, selected],
  )

  const toggleOne = (id, checked) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const toggleAllFiltered = (checked) => {
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of filteredIds) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  const generateLabels = async () => {
    const eligible = selectedOrders.filter((o) => canCreateLabel(o.status))
    if (!eligible.length) {
      setError('Select paid or fulfilling orders to generate labels.')
      return
    }
    const token = session?.access_token
    if (!token) {
      setError('Sign in again to create labels')
      return
    }
    setBulkBusy(true)
    setError('')
    setBulkFlash('')
    try {
      const response = await adminFetch('/api/admin/labels/bulk', {
        method: 'POST',
        token,
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ orderIds: eligible.map((o) => o.id) }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok && response.status !== 202) {
        throw new Error(payload.error || 'Bulk label creation failed')
      }

      const accepted = payload.accepted || []
      const skipped = payload.skipped || []
      const lines = skipped.map((row) => `${row.orderId}: ${row.message || row.reason}`).join('\n')
      setBulkFlash(
        `Prepared ${accepted.length} label(s)${skipped.length ? ` · ${skipped.length} skipped` : ''}.${
          lines ? `\n${lines}` : ''
        }`,
      )
      if (!accepted.length && skipped.length) setError(lines)

      setOrders((prev) =>
        prev.map((order) => {
          const hit = accepted.find((row) => row.orderId === order.id)
          if (!hit?.shipment) return order
          const rest = (order.shipments || []).filter((s) => s.id !== hit.shipment.id)
          return {
            ...order,
            status: dashboardStatus(order.status).code === 'PAID' ? 'Processing' : order.status,
            shipments: [hit.shipment, ...rest],
          }
        }),
      )
      if (accepted.length) setSelected(new Set())
    } catch (err) {
      setError(err.message || 'Bulk label creation failed')
    } finally {
      setBulkBusy(false)
    }
  }

  const printLabels = async () => {
    const ids = selectedOrders.map((o) => o.id)
    if (!ids.length) return
    const token = session?.access_token
    if (!token) {
      setError('Sign in again to print labels')
      return
    }
    setBulkBusy(true)
    setError('')
    try {
      const response = await adminFetch('/api/admin/labels/print', {
        method: 'POST',
        token,
        body: JSON.stringify({ orderIds: ids }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error || 'Could not print labels')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const stamp = new Date().toISOString().slice(0, 10)
      link.href = url
      link.download = `etiquetas-${stamp}.pdf`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      const count = response.headers.get('x-labels-count') || ''
      const skipped = (response.headers.get('x-labels-skipped') || '').split(',').filter(Boolean)
      setBulkFlash(
        `Downloaded ${count || 'merged'} label PDF${skipped.length ? ` · skipped ${skipped.length} without a label` : ''}.`,
      )
    } catch (err) {
      setError(err.message || 'Could not print labels')
    } finally {
      setBulkBusy(false)
    }
  }

  const awaiting = counts.AWAITING_PAYMENT || 0

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Fulfillment</p>
          <h1>Orders</h1>
          <p className="page-sub">
            Track payments, pack vials, and update shipping status.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-ghost" onClick={load} disabled={bulkBusy}>
            Refresh
          </button>
        </div>
      </header>

      <div className="order-summary-strip">
        <article className="order-summary-card">
          <span>Total orders</span>
          <strong>{counts.all}</strong>
        </article>
        <article className={`order-summary-card${awaiting ? ' accent' : ''}`}>
          <span>Needs payment</span>
          <strong>{awaiting}</strong>
        </article>
        <article className="order-summary-card">
          <span>Showing</span>
          <strong>{filtered.length}</strong>
        </article>
      </div>

      <div className="order-filters">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search by order ID, name, email, or phone…"
        />
        <div className="status-chips" role="tablist" aria-label="Filter by status">
          <button
            type="button"
            role="tab"
            aria-selected={status === 'all'}
            className={`status-chip${status === 'all' ? ' active' : ''}`}
            onClick={() => setStatus('all')}
          >
            All <em>{counts.all}</em>
          </button>
          {DASHBOARD_ORDER_STATUSES.map((s) => (
            <button
              key={s.code}
              type="button"
              role="tab"
              aria-selected={status === s.code}
              aria-label={`${s.label} (${counts[s.code] || 0})`}
              title={s.label}
              className={`status-chip tone-${s.tone}${status === s.code ? ' active' : ''}`}
              onClick={() => setStatus(s.code)}
            >
              <span className="lbl-full">{s.label}</span>
              <span className="lbl-short">{s.short}</span>
              <em>{counts[s.code] || 0}</em>
            </button>
          ))}
        </div>
      </div>

      {selected.size > 0 && (
        <div className="orders-bulk-bar">
          <label className="order-row-check">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={(e) => toggleAllFiltered(e.target.checked)}
            />
            <span>Select visible</span>
          </label>
          <span className="bulk-count">{selected.size} selected</span>
          <button type="button" className="btn-primary" disabled={bulkBusy} onClick={generateLabels} aria-label="Generate labels">
            {bulkBusy ? 'Working…' : <ShortLabel full="Generate labels" short="Labels" />}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={bulkBusy || selectedOrders.length === 0}
            onClick={printLabels}
            aria-label="Print labels"
          >
            <ShortLabel full="Print labels" short="Print" />
          </button>
          <button type="button" className="btn-ghost" disabled={bulkBusy} onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}

      {bulkFlash && <p className="form-ok banner">{bulkFlash}</p>}
      {error && <p className="form-error banner">{error}</p>}

      <section className="panel orders-panel">
        {loading ? (
          <LoadingBlock label="Loading orders…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No orders match"
            body={
              orders.length === 0
                ? 'New checkout orders will show up here.'
                : 'Try another status filter or clear the search.'
            }
            action={
              status !== 'all' || q ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setStatus('all')
                    setQ('')
                  }}
                >
                  Clear filters
                </button>
              ) : null
            }
          />
        ) : (
          <div className="order-list">
            {filtered.map((o) => {
              const shipment = activeShipment(o)
              return (
                <article
                  key={o.id}
                  className="order-row"
                  onClick={() => navigate(`/orders/${o.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      navigate(`/orders/${o.id}`)
                    }
                  }}
                  role="link"
                  tabIndex={0}
                >
                  <div
                    className="order-row-check"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(o.id)}
                      onChange={(e) => toggleOne(o.id, e.target.checked)}
                      aria-label={`Select order ${o.id}`}
                    />
                  </div>
                  <div className="order-row-main">
                    <div className="order-row-id">
                      <Link to={`/orders/${o.id}`} onClick={(e) => e.stopPropagation()}>
                        {o.id}
                      </Link>
                      <span className="order-row-when" title={formatDate(o.created_at)}>
                        {formatRelative(o.created_at)}
                      </span>
                    </div>
                    <div className="order-row-customer">
                      <strong>{o.customer_name || 'Guest'}</strong>
                      <span>{o.customer_email || '—'}</span>
                    </div>
                  </div>
                  <div className="order-row-meta">
                    <span className="order-pay-tag">{paymentLabel(o.payment_method)}</span>
                    {shipment && (
                      <span className="order-pay-tag" title="Sendcloud shipment">
                        {shipment.sendcloud_shipment_id || 'Label ready'}
                      </span>
                    )}
                    <span className={`status-pill tone-${statusTone(o.status)}`}>
                      <StatusLabel status={o.status} />
                    </span>
                    <strong className="order-row-total">{fmtMoney(o.total)}</strong>
                    <span className="order-row-chevron" aria-hidden="true">
                      →
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
