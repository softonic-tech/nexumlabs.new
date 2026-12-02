import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState, LoadingBlock, SearchInput } from '../components/ui'
import ShortLabel from '../components/ShortLabel'
import { useAuth } from '../context/AuthContext'
import { affiliateRefUrl, savePartnerLogin } from '../lib/affiliate'
import { fmtMoney, supabase } from '../lib/supabase'

function CopyLinkButton({ code }) {
  const [done, setDone] = useState(false)
  const url = affiliateRefUrl(code)
  return (
    <button
      type="button"
      className="copy-btn"
      title={url}
      onClick={async (e) => {
        e.preventDefault()
        e.stopPropagation()
        try {
          await navigator.clipboard.writeText(url)
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        } catch {
          /* ignore */
        }
      }}
    >
      {done ? 'Copied' : 'Copy link'}
    </button>
  )
}

const emptyForm = {
  name: '',
  country: 'ES',
  social_handle: '',
  email: '',
  code: '',
  commission_bps: 1500,
  login_enabled: false,
  notes: '',
  password: '',
}

function codeFromName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

export default function Affiliates() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [rows, setRows] = useState([])
  const [orders, setOrders] = useState([])
  const [q, setQ] = useState('')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    let query = supabase.from('affiliates').select('*').order('created_at', { ascending: false })
    if (!includeDeleted) query = query.is('deleted_at', null)
    const [aff, ord] = await Promise.all([
      query,
      supabase
        .from('orders')
        .select('id, total, status, affiliate_code, created_at')
        .neq('affiliate_code', ''),
    ])
    if (aff.error) setError(aff.error.message)
    setRows(aff.data || [])
    setOrders(ord.data || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [includeDeleted])

  const statsByCode = useMemo(() => {
    const map = new Map()
    for (const order of orders) {
      const code = String(order.affiliate_code || '').toLowerCase()
      if (!code) continue
      const cancelled = order.status === 'Cancelled' || order.status === 'CANCELLED'
      if (cancelled) continue
      const paid =
        order.status === 'Payment received' ||
        order.status === 'PAID' ||
        order.status === 'Processing' ||
        order.status === 'FULFILLING' ||
        order.status === 'Shipped' ||
        order.status === 'Delivered'
      const cur = map.get(code) || { count: 0, revenue: 0, attributed: 0 }
      cur.attributed += 1
      if (paid) {
        cur.count += 1
        cur.revenue += Number(order.total) || 0
      }
      map.set(code, cur)
    }
    return map
  }, [orders])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return rows
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(term) ||
        row.email.toLowerCase().includes(term) ||
        row.code.toLowerCase().includes(term) ||
        row.social_handle.toLowerCase().includes(term),
    )
  }, [rows, q])

  const patch = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const saveNew = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    const code = (form.code.trim() || codeFromName(form.name) || codeFromName(form.social_handle)).toLowerCase()
    const payload = {
      name: form.name.trim(),
      country: form.country.trim().toUpperCase().slice(0, 2) || 'ES',
      social_handle: form.social_handle.trim(),
      email: form.email.trim().toLowerCase(),
      code,
      commission_bps: Math.min(10000, Math.max(0, Number(form.commission_bps) || 0)),
      login_enabled: Boolean(form.login_enabled),
      notes: form.notes.trim(),
    }
    const { data, error: err } = await supabase.from('affiliates').insert(payload).select('id').maybeSingle()
    if (err) {
      setSaving(false)
      setError(err.message)
      return
    }
    if (data?.id && form.login_enabled) {
      try {
        await savePartnerLogin({
          token: session?.access_token,
          id: data.id,
          enabled: true,
          email: payload.email,
          password: form.password,
        })
      } catch (loginErr) {
        setSaving(false)
        setError(loginErr.message || 'Affiliate was created, but the login was not.')
        navigate(`/affiliates/${data.id}`)
        return
      }
    }
    setSaving(false)
    setCreating(false)
    setForm(emptyForm)
    if (data?.id) navigate(`/affiliates/${data.id}`)
    else await load()
  }

  const toggleDashboard = async (row) => {
    setError('')
    try {
      await savePartnerLogin({
        token: session?.access_token,
        id: row.id,
        enabled: !row.login_enabled,
        email: row.email,
      })
      await load()
    } catch (err) {
      setError(err.message || 'Could not update the dashboard')
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Growth</p>
          <h1>Affiliates</h1>
          <p className="page-sub muted">
            Create influencer partners, track attributed orders, and open their dashboard login.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
          <ShortLabel full="+ New affiliate" short="+ New" />
        </button>
      </header>

      <div className="order-filters">
        <SearchInput value={q} onChange={setQ} placeholder="Search name, email, code…" />
        <label className="rate-switch">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
          />
          <span>Show archived</span>
        </label>
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading affiliates…" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No affiliates yet" body="Add an influencer with a tracking code." />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Country</th>
                <th>Handle</th>
                <th>Code</th>
                <th>Invite link</th>
                <th>Orders</th>
                <th>Revenue</th>
                <th>Commission</th>
                <th>Login</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const stats = statsByCode.get(String(row.code).toLowerCase()) || {
                  count: 0,
                  revenue: 0,
                  attributed: 0,
                }
                const commission = (stats.revenue * (Number(row.commission_bps) || 0)) / 10000
                return (
                  <tr key={row.id}>
                    <td>
                      <Link to={`/affiliates/${row.id}`}>{row.name}</Link>
                    </td>
                    <td>{row.country}</td>
                    <td>{row.social_handle || '—'}</td>
                    <td>
                      <code>{row.code}</code>
                    </td>
                    <td>
                      <CopyLinkButton code={row.code} />
                    </td>
                    <td title={`${stats.attributed} attributed · ${stats.count} paid`}>
                      {stats.attributed}
                      {stats.count !== stats.attributed ? (
                        <span className="muted"> ({stats.count} paid)</span>
                      ) : null}
                    </td>
                    <td>{fmtMoney(stats.revenue)}</td>
                    <td>{fmtMoney(commission)}</td>
                    <td>
                      <button
                        type="button"
                        className={row.login_enabled ? 'btn-ghost' : 'btn-primary'}
                        onClick={() => toggleDashboard(row)}
                      >
                        {row.login_enabled ? 'Turn off' : 'Turn on'}
                      </button>
                    </td>
                    <td>{row.deleted_at ? 'Archived' : 'Active'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      {creating && (
        <div className="modal-backdrop" role="presentation" onClick={() => !saving && setCreating(false)}>
          <form className="modal-card modal-wide" onSubmit={saveNew} onClick={(e) => e.stopPropagation()}>
            <h2>New affiliate</h2>
            <div className="form-grid">
              <label className="settings-field">
                <span>Name</span>
                <input value={form.name} onChange={(e) => patch('name', e.target.value)} required />
              </label>
              <label className="settings-field">
                <span>Country</span>
                <input
                  value={form.country}
                  maxLength={2}
                  onChange={(e) => patch('country', e.target.value.toUpperCase())}
                  required
                />
              </label>
              <label className="settings-field">
                <span>Social handle</span>
                <input value={form.social_handle} onChange={(e) => patch('social_handle', e.target.value)} required />
              </label>
              <label className="settings-field">
                <span>Email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => patch('email', e.target.value)}
                  required
                />
              </label>
              <label className="settings-field">
                <span>Tracking code</span>
                <input
                  value={form.code}
                  onChange={(e) => patch('code', e.target.value.toLowerCase())}
                  placeholder="auto from name"
                />
              </label>
              <label className="settings-field">
                <span>Commission %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={(Number(form.commission_bps) || 0) / 100}
                  onChange={(e) => patch('commission_bps', Math.round(Number(e.target.value || 0) * 100))}
                />
              </label>
              <label className="rate-switch">
                <input
                  type="checkbox"
                  checked={form.login_enabled}
                  onChange={(e) => patch('login_enabled', e.target.checked)}
                />
                <span>Create dashboard login</span>
              </label>
              {form.login_enabled ? (
                <label className="settings-field">
                  <span>Password</span>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => patch('password', e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
              ) : null}
            </div>
            <div className="ship-edit-actions">
              <button type="button" className="btn-ghost" disabled={saving} onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving…' : <ShortLabel full="Create affiliate" short="Create" />}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
