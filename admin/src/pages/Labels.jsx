import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingBlock } from '../components/ui'
import { formatDate, supabase } from '../lib/supabase'

export default function Labels() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading shipments…" />
        ) : error ? (
          <p className="form-error">{error}</p>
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
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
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
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
