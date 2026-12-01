import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import StatusLabel from '../components/StatusLabel'
import { LoadingBlock } from '../components/ui'
import { fmtMoney, ORDER_STATUSES, statusTone, supabase } from '../lib/supabase'

const CHART_DAYS = 14

const STATUS_COLOR = {
  'Awaiting payment': '#e0a24a',
  'Payment received': '#2b2fd9',
  Processing: '#5256ff',
  Shipped: '#3aa36a',
  Delivered: '#1f7a45',
  Cancelled: '#d9756a',
}

function slicePath(cx, cy, r, start, sweep) {
  const point = (deg) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
  }
  if (sweep >= 359.99) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`
  }
  const [x1, y1] = point(start)
  const [x2, y2] = point(start + sweep)
  const large = sweep > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
}

function dayKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function lastDays(count) {
  const days = []
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(start)
    date.setDate(start.getDate() - i)
    days.push(date)
  }
  return days
}

function shortDay(date) {
  return date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })
}

export default function Overview() {
  const [orders, setOrders] = useState([])
  const [productCount, setProductCount] = useState(0)
  const [userCount, setUserCount] = useState(0)
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [ordersRes, productsRes, usersRes, recentRes] = await Promise.all([
        supabase.from('orders').select('id, total, status, created_at'),
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase
          .from('orders')
          .select('id, customer_name, total, status, created_at')
          .order('created_at', { ascending: false })
          .limit(6),
      ])

      if (!alive) return

      const failed = ordersRes.error || productsRes.error || usersRes.error || recentRes.error
      if (failed) {
        setError(failed.message || 'Could not load overview.')
        setLoading(false)
        return
      }

      setOrders(ordersRes.data || [])
      setProductCount(productsRes.count || 0)
      setUserCount(usersRes.count || 0)
      setRecent(recentRes.data || [])
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [])

  const days = useMemo(() => lastDays(CHART_DAYS), [])

  const daily = useMemo(() => {
    const buckets = new Map(days.map((date) => [dayKey(date), { date, count: 0, total: 0 }]))
    for (const order of orders) {
      if (!order.created_at) continue
      const key = dayKey(new Date(order.created_at))
      const bucket = buckets.get(key)
      if (!bucket) continue
      bucket.count += 1
      bucket.total += Number(order.total || 0)
    }
    return days.map((date) => buckets.get(dayKey(date)))
  }, [days, orders])

  const maxDaily = Math.max(1, ...daily.map((day) => day.count))
  const periodOrders = daily.reduce((sum, day) => sum + day.count, 0)
  const periodValue = daily.reduce((sum, day) => sum + day.total, 0)
  const orderValue = orders.reduce((sum, order) => sum + Number(order.total || 0), 0)

  const byStatus = useMemo(() => {
    const counts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]))
    for (const order of orders) {
      if (counts[order.status] !== undefined) counts[order.status] += 1
      else counts[order.status || 'Other'] = (counts[order.status || 'Other'] || 0) + 1
    }
    return Object.entries(counts).filter(([, count]) => count > 0)
  }, [orders])
  const statusTotal = byStatus.reduce((sum, [, count]) => sum + count, 0)
  let statusAngle = 0
  const statusSlices = byStatus.map(([status, count]) => {
    const sweep = statusTotal === 0 ? 0 : (count / statusTotal) * 360
    const start = statusAngle
    statusAngle += sweep
    return { status, count, start, sweep }
  })

  return (
    <div className="page overview-page">
      <header className="page-head">
        <div>
          <p className="kicker">Dashboard</p>
          <h1>Overview</h1>
          <p className="page-sub muted">Orders, products, and users at a glance.</p>
        </div>
      </header>

      {loading ? (
        <LoadingBlock label="Loading overview…" />
      ) : error ? (
        <p className="muted">{error}</p>
      ) : (
        <>
          <div className="overview-stats">
            <Link to="/orders" className="stat-card overview-stat">
              <span>Orders</span>
              <strong>{orders.length}</strong>
              <em>{fmtMoney(orderValue)} total</em>
            </Link>
            <Link to="/products" className="stat-card overview-stat">
              <span>Products</span>
              <strong>{productCount}</strong>
              <em>In the catalogue</em>
            </Link>
            <Link to="/users" className="stat-card overview-stat">
              <span>Users</span>
              <strong>{userCount}</strong>
              <em>Registered accounts</em>
            </Link>
          </div>

          <div className="overview-charts">
            <section className="panel">
              <div className="panel-head">
                <h2>Orders · last {CHART_DAYS} days</h2>
                <span className="muted">
                  {periodOrders} orders · {fmtMoney(periodValue)}
                </span>
              </div>
              <div className="bar-chart" role="img" aria-label="Orders per day for the last 14 days">
                {daily.map((day) => {
                  const height = day.count === 0 ? 6 : Math.max(12, (day.count / maxDaily) * 100)
                  return (
                    <div key={dayKey(day.date)} className="bar-col">
                      <span className="bar-value">{day.count || ''}</span>
                      <div className="bar-track">
                        <div
                          className={`bar-fill${day.count === 0 ? ' is-empty' : ''}`}
                          style={{ height: `${height}%` }}
                          title={`${shortDay(day.date)}: ${day.count} orders, ${fmtMoney(day.total)}`}
                        />
                      </div>
                      <span className="bar-label">{shortDay(day.date)}</span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Orders by status</h2>
                <Link to="/orders">View all</Link>
              </div>
              {statusSlices.length === 0 ? (
                <p className="muted">No orders yet. This fills in as soon as one is placed.</p>
              ) : (
                <div className="status-pie">
                  <svg viewBox="0 0 160 160" role="img" aria-label="Orders by status">
                    {statusSlices.map((slice) => (
                      <path
                        key={slice.status}
                        d={slicePath(80, 80, 72, slice.start, slice.sweep)}
                        fill={STATUS_COLOR[slice.status] || '#8b90a0'}
                      >
                        <title>
                          {slice.status}: {slice.count}
                        </title>
                      </path>
                    ))}
                  </svg>
                  <ul className="status-legend">
                    {statusSlices.map((slice) => (
                      <li key={slice.status}>
                        <span
                          className="status-swatch"
                          style={{ background: STATUS_COLOR[slice.status] || '#8b90a0' }}
                        />
                        <span className={`status-pill tone-${statusTone(slice.status)}`}>
                          <StatusLabel status={slice.status} />
                        </span>
                        <strong>{slice.count}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          <section className="panel">
            <div className="panel-head">
              <h2>Recent orders</h2>
              <Link to="/orders">View all</Link>
            </div>
            {recent.length === 0 ? (
              <p className="muted">No orders yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link to={`/orders/${order.id}`}>{order.id}</Link>
                      </td>
                      <td>{order.customer_name || '—'}</td>
                      <td>
                        <span className={`status-pill tone-${statusTone(order.status)}`}>
                          <StatusLabel status={order.status} />
                        </span>
                      </td>
                      <td>{fmtMoney(order.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  )
}
