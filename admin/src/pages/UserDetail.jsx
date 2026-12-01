import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import StatusLabel from '../components/StatusLabel'
import {
  fmtMoney,
  formatDate,
  formatRelative,
  paymentLabel,
  statusTone,
  supabase,
} from '../lib/supabase'
import { dashboardStatus } from '../lib/order-status'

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

export default function UserDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pointsEdit, setPointsEdit] = useState('')
  const [saving, setSaving] = useState(false)
  const [flash, setFlash] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      setError('')
      const [{ data: profile, error: pErr }, { data: userOrders, error: oErr }] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
          supabase
            .from('orders')
            .select('id, status, total, created_at, payment_method')
            .eq('user_id', id)
            .order('created_at', { ascending: false }),
        ])

      if (!alive) return
      if (pErr || oErr) {
        setError(pErr?.message || oErr?.message)
        setLoading(false)
        return
      }
      if (!profile) {
        setError('User not found')
        setLoading(false)
        return
      }
      setUser(profile)
      setPointsEdit(String(profile.points ?? 0))
      setOrders(userOrders || [])
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [id])

  const savePoints = async (e) => {
    e?.preventDefault?.()
    if (!user || saving) return
    const pts = Math.max(0, Math.floor(Number(pointsEdit) || 0))
    setSaving(true)
    setError('')
    setFlash('')
    const { error: err } = await supabase
      .from('profiles')
      .update({ points: pts })
      .eq('id', user.id)
    setSaving(false)
    if (err) {
      setError(err.message)
      return
    }
    setUser((prev) => ({ ...prev, points: pts }))
    setFlash('Points updated')
    setTimeout(() => setFlash(''), 2200)
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Loading user…</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="page">
        <p className="form-error banner">{error || 'User not found'}</p>
        <button type="button" className="btn-ghost" onClick={() => navigate('/users')}>
          Back to users
        </button>
      </div>
    )
  }

  const ship = user.shipping || {}
  const cityLine = [ship.postcode, ship.suburb || ship.city].filter(Boolean).join(' ')
  const countryName = countryLabel(ship.country || ship.countryCode || ship.state)
  const spent = orders.reduce((sum, o) => sum + Number(o.total || 0), 0)
  const pointsDirty = String(user.points ?? 0) !== String(pointsEdit)

  return (
    <div className="page order-detail-page">
      <header className="page-head order-detail-head">
        <div>
          <Link className="back-link" to="/users">
            ← All users
          </Link>
          <div className="order-title-row">
            <h1>{user.full_name || 'Member'}</h1>
            <CopyButton value={user.email} label="Copy email" />
          </div>
          <p className="page-sub">
            Joined {formatRelative(user.created_at)} · {formatDate(user.created_at)}
          </p>
        </div>
        <div className="head-actions">
          <span className="status-pill lg tone-info">{user.points || 0} pts</span>
        </div>
      </header>

      {error && <p className="form-error banner">{error}</p>}

      <div className="detail-grid order-detail-grid">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>Orders</h2>
              <span className="muted">
                {orders.length} · {fmtMoney(spent)} spent
              </span>
            </div>
            {orders.length === 0 ? (
              <p className="muted">No orders linked to this account yet.</p>
            ) : (
              <div className="order-list">
                {orders.map((o) => (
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
                        <strong>{paymentLabel(o.payment_method)}</strong>
                        <span>{dashboardStatus(o.status).label}</span>
                      </div>
                    </div>
                    <div className="order-row-meta">
                      <span className={`status-pill tone-${statusTone(o.status)}`}>
                        <StatusLabel status={o.status} />
                      </span>
                      <strong className="order-row-total">{fmtMoney(o.total)}</strong>
                      <span className="order-row-chevron" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <h2>Customer</h2>
            <div className="customer-card">
              <div className="customer-avatar" aria-hidden="true">
                {(user.full_name || user.email || '?').charAt(0).toUpperCase()}
              </div>
              <div>
                <strong>{user.full_name || 'Member'}</strong>
                <div className="customer-contact">
                  {user.email ? (
                    <a href={`mailto:${user.email}`}>{user.email}</a>
                  ) : (
                    <span className="muted">No email</span>
                  )}
                  <CopyButton value={user.email} />
                </div>
                {user.phone && (
                  <div className="customer-contact">
                    <a href={`tel:${user.phone}`}>{user.phone}</a>
                    <CopyButton value={user.phone} />
                  </div>
                )}
              </div>
            </div>

            <div className="ship-block">
              <span className="ship-block-label">Ship to</span>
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
            </div>

            <dl className="order-facts">
              <div>
                <dt>Orders</dt>
                <dd>{orders.length.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Spent</dt>
                <dd>{fmtMoney(spent)}</dd>
              </div>
            </dl>
          </section>

          <section className="panel notes-panel">
            <h2>Loyalty points</h2>
            <p className="panel-help">Adjust the member’s storefront points balance.</p>
            <form className="stack-form" onSubmit={savePoints}>
              <label>
                <span>Points</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={pointsEdit}
                  onChange={(e) => setPointsEdit(e.target.value)}
                />
              </label>
              {(pointsDirty || saving) && (
                <div className="order-save-row">
                  <button className="btn-primary" type="submit" disabled={saving}>
                    {saving ? 'Saving…' : 'Update points'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setPointsEdit(String(user.points ?? 0))}
                  >
                    Discard
                  </button>
                </div>
              )}
              {flash && <p className="form-ok">{flash}</p>}
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}
