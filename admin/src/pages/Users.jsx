import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, LoadingBlock, SearchInput } from '../components/ui'
import { fmtMoney, supabase } from '../lib/supabase'

export default function Users() {
  const navigate = useNavigate()
  const [users, setUsers] = useState([])
  const [orderStats, setOrderStats] = useState({})
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    const [{ data: profiles, error: pErr }, { data: orders, error: oErr }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('orders').select('id, user_id, total, status'),
      ])

    if (pErr || oErr) {
      setError(pErr?.message || oErr?.message)
      setUsers([])
      setLoading(false)
      return
    }

    const stats = {}
    ;(orders || []).forEach((o) => {
      if (!o.user_id) return
      if (!stats[o.user_id]) {
        stats[o.user_id] = { count: 0, spent: 0 }
      }
      stats[o.user_id].count += 1
      stats[o.user_id].spent += Number(o.total || 0)
    })

    setOrderStats(stats)
    setUsers(profiles || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return users
    return users.filter(
      (u) =>
        (u.email || '').toLowerCase().includes(term) ||
        (u.full_name || '').toLowerCase().includes(term) ||
        (u.phone || '').toLowerCase().includes(term),
    )
  }, [users, q])

  const totalPoints = useMemo(
    () => users.reduce((sum, u) => sum + Number(u.points || 0), 0),
    [users],
  )

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Customers</p>
          <h1>Users</h1>
          <p className="page-sub">
            Storefront accounts, points, and shipping profiles.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-ghost" onClick={load}>
            Refresh
          </button>
        </div>
      </header>

      <div className="order-summary-strip">
        <article className="order-summary-card">
          <span>Members</span>
          <strong>{users.length}</strong>
        </article>
        <article className="order-summary-card">
          <span>Loyalty points</span>
          <strong>{totalPoints.toLocaleString()}</strong>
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
          placeholder="Search name, email, or phone…"
        />
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel orders-panel">
        {loading ? (
          <LoadingBlock label="Loading users…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No users found"
            body={
              users.length === 0
                ? 'Customer accounts appear here after signup.'
                : 'Try a different search.'
            }
            action={
              q ? (
                <button type="button" className="btn-ghost" onClick={() => setQ('')}>
                  Clear search
                </button>
              ) : null
            }
          />
        ) : (
          <div className="order-list">
            {filtered.map((u) => {
              const stats = orderStats[u.id] || { count: 0, spent: 0 }
              return (
                <article
                  key={u.id}
                  className="order-row user-order-row"
                  onClick={() => navigate(`/users/${u.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      navigate(`/users/${u.id}`)
                    }
                  }}
                  role="link"
                  tabIndex={0}
                >
                  <div className="order-row-main">
                    <div className="user-avatar" aria-hidden="true">
                      {(u.full_name || u.email || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="order-row-customer">
                      <strong>{u.full_name || 'Member'}</strong>
                      <span>{u.email || '—'}</span>
                    </div>
                  </div>
                  <div className="order-row-meta">
                    <span className="order-pay-tag">{u.points || 0} pts</span>
                    <span className="order-pay-tag">
                      {stats.count} order{stats.count === 1 ? '' : 's'}
                    </span>
                    <strong className="order-row-total">{fmtMoney(stats.spent)}</strong>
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
