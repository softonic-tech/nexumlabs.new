import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import { LoadingBlock } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { affiliateRefUrl, savePartnerLogin } from '../lib/affiliate'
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

export default function AffiliateDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const [row, setRow] = useState(null)
  const [orders, setOrders] = useState([])
  const [links, setLinks] = useState([])
  const [clicks, setClicks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [saving, setSaving] = useState(false)
  const [slug, setSlug] = useState('')
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [dashboardOn, setDashboardOn] = useState(false)
  const [password, setPassword] = useState('')
  const [loginSaving, setLoginSaving] = useState(false)

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    if (!silent) setError('')
    const { data, error: err } = await supabase.from('affiliates').select('*').eq('id', id).maybeSingle()
    if (err || !data) {
      setError(err?.message || 'Affiliate not found')
      setLoading(false)
      return
    }
    setRow(data)
    setDashboardOn(Boolean(data.login_enabled))
    const [ord, lnk] = await Promise.all([
      supabase
        .from('orders')
        .select('id, total, status, affiliate_code, created_at, customer_email')
        .ilike('affiliate_code', data.code)
        .order('created_at', { ascending: false }),
      supabase.from('affiliate_links').select('*').eq('affiliate_id', id).is('deleted_at', null),
    ])
    setOrders(ord.data || [])
    setLinks(lnk.data || [])
    if ((lnk.data || []).length) {
      const { data: clickRows } = await supabase
        .from('affiliate_link_clicks')
        .select('id, link_id, created_at')
        .in(
          'link_id',
          lnk.data.map((item) => item.id),
        )
      setClicks(clickRows || [])
    } else {
      setClicks([])
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [id])

  const paidOrders = useMemo(
    () =>
      orders.filter((order) =>
        ['Payment received', 'PAID', 'Processing', 'FULFILLING', 'Shipped', 'Delivered'].includes(order.status),
      ),
    [orders],
  )
  const isPaidStatus = (status) =>
    ['Payment received', 'PAID', 'Processing', 'FULFILLING', 'Shipped', 'Delivered'].includes(status)
  const revenue = paidOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  const commission = (revenue * (Number(row?.commission_bps) || 0)) / 10000
  const clickCount = (linkId) => clicks.filter((click) => click.link_id === linkId).length
  const shareUrl = affiliateRefUrl(row?.code)

  const patch = (key, value) => setRow((prev) => ({ ...prev, [key]: value }))

  const save = async (e) => {
    e.preventDefault()
    if (!row) return
    setSaving(true)
    setError('')
    setOk('')
    const loginEnabled = Boolean(row.login_enabled)
    const { data: saved, error: err } = await supabase
      .from('affiliates')
      .update({
        name: row.name.trim(),
        country: String(row.country || 'ES').toUpperCase().slice(0, 2),
        social_handle: row.social_handle.trim(),
        email: row.email.trim().toLowerCase(),
        code: String(row.code || '').trim().toLowerCase(),
        commission_bps: Math.min(10000, Math.max(0, Number(row.commission_bps) || 0)),
        login_enabled: loginEnabled,
        notes: row.notes || '',
      })
      .eq('id', id)
      .select('login_enabled')
      .maybeSingle()
    setSaving(false)
    if (err) setError(err.message)
    else if (Boolean(saved?.login_enabled) !== loginEnabled) {
      setError('Partner login did not save. Check that the affiliates table has a login_enabled column.')
    } else {
      setOk('Profile saved')
      await load()
    }
  }

  const saveLogin = async (e) => {
    e.preventDefault()
    if (!row) return
    if (dashboardOn && password.trim().length > 0 && password.trim().length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (dashboardOn && !row.login_enabled && password.trim().length < 8) {
      setError('Enter a new password (8+ characters) when turning the dashboard on.')
      return
    }
    const token = session?.access_token
    if (!token) {
      setError('Sign in again to manage partner logins.')
      return
    }
    setLoginSaving(true)
    setError('')
    setOk('')
    try {
      const result = await savePartnerLogin({
        token,
        id,
        enabled: dashboardOn,
        email: row.email,
        password,
      })
      setPassword('')
      setOk(
        result.auth === 'created'
          ? 'Login created. They can sign in on the admin login page.'
          : result.auth === 'password-updated'
            ? 'Password updated. Their dashboard is on.'
            : result.login_enabled
              ? 'Dashboard is on.'
              : 'Dashboard is off. Their password was left as it is.',
      )
      await load({ silent: true })
    } catch (err) {
      setError(err.message || 'Could not save partner login')
    } finally {
      setLoginSaving(false)
    }
  }

  const addLink = async (e) => {
    e.preventDefault()
    const value = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
    if (value.length < 2) {
      setError('Slug must be at least 2 characters')
      return
    }
    const { error: err } = await supabase.from('affiliate_links').insert({
      affiliate_id: id,
      slug: value,
    })
    if (err) setError(err.message)
    else {
      setSlug('')
      await load()
    }
  }

  const removeLink = async (linkId) => {
    await supabase.from('affiliate_links').update({ deleted_at: new Date().toISOString() }).eq('id', linkId)
    await load()
  }

  const archive = async () => {
    setSaving(true)
    await supabase.from('affiliates').update({ deleted_at: new Date().toISOString(), login_enabled: false }).eq('id', id)
    setSaving(false)
    setConfirmArchive(false)
    navigate('/affiliates')
  }

  if (loading) {
    return (
      <div className="page">
        <LoadingBlock label="Loading affiliate…" />
      </div>
    )
  }

  if (!row) {
    return (
      <div className="page">
        <p className="form-error banner">{error || 'Not found'}</p>
        <Link to="/affiliates">Back</Link>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">
            <Link to="/affiliates">Affiliates</Link>
          </p>
          <h1>{row.name}</h1>
          <p className="page-sub muted">
            Code <code>{row.code}</code> · {row.social_handle}
          </p>
        </div>
        <button type="button" className="btn-danger" onClick={() => setConfirmArchive(true)}>
          Archive
        </button>
      </header>

      {error && <p className="form-error banner">{error}</p>}
      {ok && <p className="form-ok banner">{ok}</p>}

      <div className="overview-stats">
        <div className="stat-card overview-stat">
          <span>Attributed orders</span>
          <strong>{orders.length}</strong>
          <em>All statuses</em>
        </div>
        <div className="stat-card overview-stat">
          <span>Paid orders</span>
          <strong>{paidOrders.length}</strong>
        </div>
        <div className="stat-card overview-stat">
          <span>Paid revenue</span>
          <strong>{fmtMoney(revenue)}</strong>
        </div>
        <div className="stat-card overview-stat">
          <span>Commission ({(Number(row.commission_bps) || 0) / 100}%)</span>
          <strong>{fmtMoney(commission)}</strong>
          <em>On paid only</em>
        </div>
      </div>

      <section className="panel affiliate-share-panel">
        <div className="affiliate-share-head">
          <h2>Invite / share link</h2>
          <span className="affiliate-code-pill">
            ref=<code>{row.code}</code>
          </span>
        </div>
        <p className="panel-help">
          Send this URL to the influencer. Anyone who opens it and checks out is attributed to this code.
        </p>
        <div className="affiliate-share-box">
          <label className="affiliate-share-field">
            <span className="affiliate-share-label">Referral URL</span>
            <input
              className="affiliate-share-input"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              aria-label="Affiliate referral URL"
            />
          </label>
          <div className="affiliate-share-actions">
            <CopyButton value={shareUrl} label="Copy link" />
            <a className="btn-ghost affiliate-share-open" href={shareUrl} target="_blank" rel="noreferrer">
              Open in new tab
            </a>
          </div>
        </div>
      </section>

      <form className="panel" onSubmit={saveLogin}>
        <h2>Partner login</h2>
        <p className="panel-help">
          {dashboardOn ? 'Dashboard is on.' : 'Dashboard is off.'} Partners sign in on the{' '}
          <strong>admin</strong> login — not the shop sign-in page.
        </p>
        <p className="panel-help">
          URL:{' '}
          <a href={`${window.location.origin}/login`} className="partner-login-url">
            {window.location.origin}/login
          </a>
          {' '}
          → then <code>/partner</code> dashboard.
        </p>
        <div className="form-grid">
          <label className="settings-field">
            <span>Login email</span>
            <input
              type="email"
              value={row.email}
              onChange={(e) => patch('email', e.target.value)}
              required
              autoComplete="off"
            />
          </label>
          <label className="settings-field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={row.login_enabled ? 'Leave blank to keep the current password' : 'At least 8 characters'}
              autoComplete="new-password"
            />
          </label>
          <label className="rate-switch partner-dashboard-switch span-2">
            <input
              type="checkbox"
              checked={dashboardOn}
              onChange={(e) => setDashboardOn(e.target.checked)}
            />
            <span>{dashboardOn ? 'Dashboard enabled' : 'Dashboard disabled'}</span>
          </label>
        </div>
        <button type="submit" className="btn-primary partner-login-save" disabled={loginSaving}>
          {loginSaving ? (
            <ShortLabel full="Saving login…" short="Saving…" />
          ) : dashboardOn ? (
            <ShortLabel full="Save login" short="Save" />
          ) : (
            <ShortLabel full="Turn dashboard off" short="Turn off" />
          )}
        </button>
      </form>

      <div className="detail-grid">
        <form className="panel" onSubmit={save}>
          <h2>Profile</h2>
          <div className="form-grid">
            <label className="settings-field">
              <span>Name</span>
              <input value={row.name} onChange={(e) => patch('name', e.target.value)} required />
            </label>
            <label className="settings-field">
              <span>Country</span>
              <input value={row.country} maxLength={2} onChange={(e) => patch('country', e.target.value)} />
            </label>
            <label className="settings-field">
              <span>Social handle</span>
              <input value={row.social_handle} onChange={(e) => patch('social_handle', e.target.value)} />
            </label>
            <label className="settings-field">
              <span>Email</span>
              <input type="email" value={row.email} onChange={(e) => patch('email', e.target.value)} required />
            </label>
            <label className="settings-field">
              <span>Tracking code</span>
              <input value={row.code} onChange={(e) => patch('code', e.target.value.toLowerCase())} required />
            </label>
            <label className="settings-field">
              <span>Commission %</span>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={(Number(row.commission_bps) || 0) / 100}
                onChange={(e) => patch('commission_bps', Math.round(Number(e.target.value || 0) * 100))}
              />
            </label>
          </div>
          <div className="profile-form-actions">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>

        <section className="panel vanity-links-panel">
          <h2>Vanity links</h2>
          <p className="panel-help">
            Optional short slugs for tracking clicks. Sales attribution still uses your main{' '}
            <code>?ref={row.code}</code> invite link.
          </p>
          <form className="vanity-add-box" onSubmit={addLink}>
            <span className="affiliate-share-label">New slug</span>
            <div className="vanity-add-row">
              <span className="vanity-slug-prefix" aria-hidden="true">
                /
              </span>
              <input
                className="vanity-slug-input"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="influencer-name"
                aria-label="Vanity slug"
              />
              <button type="submit" className="btn-primary vanity-add-btn">
                Add link
              </button>
            </div>
          </form>
          {links.length === 0 ? (
            <p className="vanity-empty muted">No vanity slugs yet — add one to track extra placements.</p>
          ) : (
            <ul className="vanity-link-list">
              {links.map((link) => (
                <li key={link.id} className="vanity-link-card">
                  <div className="vanity-link-main">
                    <code className="vanity-slug">/{link.slug}</code>
                    <span className="vanity-clicks">{clickCount(link.id)} clicks</span>
                  </div>
                  <div className="vanity-link-actions">
                    <CopyButton value={shareUrl} label="Copy ref" />
                    <button type="button" className="btn-ghost" onClick={() => removeLink(link.id)}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Attributed orders</h2>
        </div>
        {orders.length === 0 ? (
          <p className="muted">
            No orders with code <code>{row.code}</code> yet. Open the invite link on the storefront, place an order,
            then refresh this page.
          </p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Status</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Commission</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link to={`/orders/${order.id}`}>{order.id}</Link>
                  </td>
                  <td>{order.status}</td>
                  <td>{order.customer_email}</td>
                  <td>{fmtMoney(order.total)}</td>
                  <td>
                    {isPaidStatus(order.status)
                      ? fmtMoney((Number(order.total) * (Number(row.commission_bps) || 0)) / 10000)
                      : '—'}
                  </td>
                  <td>{formatDate(order.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ConfirmDialog
        open={confirmArchive}
        danger
        busy={saving}
        title="Archive this affiliate?"
        message="They disappear from the active list and partner login is turned off."
        confirmLabel="Archive"
        onCancel={() => !saving && setConfirmArchive(false)}
        onConfirm={archive}
      />
    </div>
  )
}
