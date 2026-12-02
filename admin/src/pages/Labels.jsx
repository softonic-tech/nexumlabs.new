import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingBlock } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../lib/admin-api'
import { formatDate, supabase } from '../lib/supabase'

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
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Status</th>
                <th>Shipment ID</th>
                <th>Parcel</th>
                <th>Tracking</th>
                <th>Created</th>
                <th>Label</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const canOpen =
                  Boolean(row.sendcloud_parcel_id) && String(row.status).toLowerCase() !== 'failed'
                return (
                  <tr key={row.id}>
                    <td>
                      <Link to={`/orders/${row.order_id}`}>{row.order_id}</Link>
                    </td>
                    <td>{row.status}</td>
                    <td>{row.sendcloud_shipment_id || '—'}</td>
                    <td>{row.sendcloud_parcel_id || '—'}</td>
                    <td>
                      {row.tracking_url ? (
                        <a href={row.tracking_url} target="_blank" rel="noreferrer">
                          {row.tracking_number || 'Track'}
                        </a>
                      ) : (
                        row.tracking_number || row.failure_reason || '—'
                      )}
                    </td>
                    <td>{formatDate(row.created_at)}</td>
                    <td>
                      {canOpen ? (
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={busyId === row.id}
                          onClick={() => openLabel(row)}
                        >
                          {busyId === row.id ? 'Opening…' : 'Label PDF'}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
