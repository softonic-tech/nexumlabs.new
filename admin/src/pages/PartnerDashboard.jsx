import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingBlock } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { adminFetch } from '../lib/admin-api'
import { affiliateRefUrl } from '../lib/affiliate'
import { fmtMoney, formatDate, supabase } from '../lib/supabase'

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

export default function PartnerDashboard() {
  const { session, logout } = useAuth()
  const [affiliate, setAffiliate] = useState(null)
  const [orders, setOrders] = useState([])
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const token = session?.access_token
      if (!token) {
        setLoading(false)
        return
      }
      const response = await adminFetch('/api/partner/me', { token }).catch(() => null)
      const body = response ? await response.json().catch(() => ({})) : {}
      if (!alive) return
      if (response?.ok && body.affiliate) {
        setAffiliate(body.affiliate)
        setOrders(body.orders || [])
        setLinks(body.links || [])
        setLoading(false)
        return
      }

      const email = String(session.user?.email || '').trim().toLowerCase()
      const { data, error: err } = await supabase
        .from('affiliates')
        .select('*')
        .eq('email', email)
        .is('deleted_at', null)
        .eq('login_enabled', true)
        .maybeSingle()
      if (!alive) return
      if (err || !data) {
        setError(
          body.error ||
            err?.message ||
            'No partner access for this account. Turn on partner login, save, and use a Supabase user with this email.',
        )
        setLoading(false)
        return
      }
      setAffiliate(data)
      const [ord, lnk] = await Promise.all([
        supabase
          .from('orders')
          .select('id, total, status, created_at')
          .eq('affiliate_code', data.code)
          .order('created_at', { ascending: false }),
        supabase.from('affiliate_links').select('slug').eq('affiliate_id', data.id).is('deleted_at', null),
      ])
      if (!alive) return
      setOrders(ord.data || [])
      setLinks(lnk.data || [])
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [session])

  const paid = useMemo(
    () =>
      orders.filter((order) =>
        ['Payment received', 'PAID', 'Processing', 'FULFILLING', 'Shipped', 'Delivered'].includes(order.status),
      ),
    [orders],
  )
  const revenue = paid.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  const commission = (revenue * (Number(affiliate?.commission_bps) || 0)) / 10000

  if (loading) {
    return (
      <div className="page partner-page">
        <LoadingBlock label="Loading partner dashboard…" />
      </div>
    )
  }

  return (
    <div className="page partner-page">
      <header className="page-head">
        <div>
          <p className="kicker">Partner</p>
          <h1>{affiliate?.name || 'Partner dashboard'}</h1>
          <p className="page-sub muted">{session?.user?.email}</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      {error && <p className="form-error banner">{error}</p>}
      {!affiliate ? (
        <p className="muted">
          Admin users can open <Link to="/affiliates">Affiliates</Link> instead.
        </p>
      ) : (
        <>
          <div className="overview-stats">
            <div className="stat-card overview-stat">
              <span>Your code</span>
              <strong>
                <code>{affiliate.code}</code>
              </strong>
            </div>
            <div className="stat-card overview-stat">
              <span>Paid orders</span>
              <strong>{paid.length}</strong>
            </div>
            <div className="stat-card overview-stat">
              <span>Revenue</span>
              <strong>{fmtMoney(revenue)}</strong>
            </div>
            <div className="stat-card overview-stat">
              <span>Commission</span>
              <strong>{fmtMoney(commission)}</strong>
              <em>{(Number(affiliate.commission_bps) || 0) / 100}%</em>
            </div>
          </div>

          <section className="panel affiliate-share-panel">
            <div className="affiliate-share-head">
              <h2>Your invite link</h2>
              <span className="affiliate-code-pill">
                ref=<code>{affiliate.code}</code>
              </span>
            </div>
            <p className="panel-help">Share this with your audience. Orders from this link count toward your commission.</p>
            <div className="affiliate-share-box">
              <label className="affiliate-share-field">
                <span className="affiliate-share-label">Referral URL</span>
                <input
                  className="affiliate-share-input"
                  readOnly
                  value={affiliateRefUrl(affiliate.code)}
                  onFocus={(e) => e.target.select()}
                  aria-label="Your referral URL"
                />
              </label>
              <div className="affiliate-share-actions">
                <CopyButton value={affiliateRefUrl(affiliate.code)} label="Copy link" />
              </div>
            </div>
          </section>

          {links.length > 0 && (
            <section className="panel">
              <h2>Vanity slugs</h2>
              <ul className="plain-list">
                {links.map((link) => (
                  <li key={link.slug}>
                    <code>/{link.slug}</code>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel">
            <h2>Recent attributed orders</h2>
            {paid.length === 0 ? (
              <p className="muted">No paid orders yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Total</th>
                    <th>Your cut</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {paid.slice(0, 40).map((order) => (
                    <tr key={order.id}>
                      <td>{order.id}</td>
                      <td>{fmtMoney(order.total)}</td>
                      <td>{fmtMoney((Number(order.total) * (Number(affiliate.commission_bps) || 0)) / 10000)}</td>
                      <td>{formatDate(order.created_at)}</td>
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
