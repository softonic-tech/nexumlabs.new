import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ShortLabel from '../components/ShortLabel'
import { LoadingBlock } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../lib/admin-api'
import { formatDate, supabase } from '../lib/supabase'

function shipmentTone(status) {
  const value = String(status || '').toLowerCase()
  if (value === 'failed' || value === 'cancelled') return 'danger'
  if (value === 'delivered' || value === 'in_transit') return 'ok'
  if (value === 'labelled' || value === 'pending') return 'info'
  return ''
}

export default function Labels() {
  const { session } = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const { data, error: err } = await supabase
        .from('shipments')
        .select(
          'id, order_id, status, sendcloud_shipment_id, sendcloud_parcel_id, tracking_number, tracking_url, failure_reason, created_at',
        )
        .order('created_at', { ascending: false })
        .limit(40)
      if (!alive) return
      if (err) setError(err.message)
      setRows(data || [])
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [])

  const openLabel = async (shipment) => {
    if (!shipment?.sendcloud_parcel_id || String(shipment.status).toLowerCase() === 'failed') return
    const token = session?.access_token
    if (!token) {
      setError('Sign in again to open the label')
      return
    }
    setBusyId(shipment.id)
    setError('')
    try {
      const response = await adminFetch(`/api/admin/shipments/${shipment.id}/label`, { token })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error || 'Could not download the label')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      setError(err.message || 'Could not download the label')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Fulfilment</p>
          <h1>Labels &amp; tracking</h1>
          <p className="page-sub muted">
            Sendcloud shipment IDs created from paid orders. Open an order to buy a new label.
          </p>
        </div>
        <div className="head-actions">
          <Link className="btn-primary" to="/orders">
            Orders
          </Link>
        </div>
      </header>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading shipments…" />
        ) : rows.length === 0 ? (
          <p className="muted">No labels yet. Open a paid order and choose Create label.</p>
        ) : (
          <ul className="label-list">
            {rows.map((row) => {
              const canOpen =
                Boolean(row.sendcloud_parcel_id) && String(row.status).toLowerCase() !== 'failed'
              return (
                <li key={row.id} className="label-card">
                  <div className="label-card__top">
                    <div className="label-card__order">
                      <Link to={`/orders/${row.order_id}`}>{row.order_id}</Link>
                      <span>{formatDate(row.created_at)}</span>
                    </div>
                    <span className={`status-pill tone-${shipmentTone(row.status)}`}>{row.status || '—'}</span>
                  </div>
                  <dl className="label-card__facts">
                    <div>
                      <dt>Shipment</dt>
                      <dd>{row.sendcloud_shipment_id || '—'}</dd>
                    </div>
                    <div>
                      <dt>Parcel</dt>
                      <dd>{row.sendcloud_parcel_id || '—'}</dd>
                    </div>
                    <div>
                      <dt>Tracking</dt>
                      <dd>
                        {row.tracking_url ? (
                          <a href={row.tracking_url} target="_blank" rel="noreferrer">
                            {row.tracking_number || 'Track'}
                          </a>
                        ) : (
                          row.tracking_number || '—'
                        )}
                      </dd>
                    </div>
                  </dl>
                  {row.failure_reason ? <p className="form-error">{row.failure_reason}</p> : null}
                  {canOpen ? (
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={busyId === row.id}
                      onClick={() => openLabel(row)}
                      aria-label="Open label PDF"
                    >
                      {busyId === row.id ? 'Opening…' : <ShortLabel full="Label PDF" short="PDF" />}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
