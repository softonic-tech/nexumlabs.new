import { useEffect, useMemo, useState } from 'react'
import ShortLabel from '../components/ShortLabel'
import { EmptyState, LoadingBlock, SearchInput } from '../components/ui'
import { formatDate, supabase } from '../lib/supabase'

function sourceLabel(source) {
  if (source === 'account+orders') return 'Account + orders'
  if (source === 'account') return 'Account'
  if (source === 'orders') return 'Orders'
  return source || '—'
}

function normalizeEmail(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
}

function downloadCsv(rows) {
  const header = ['email', 'name', 'source', 'orders', 'last_order_at']
  const escape = (value) => {
    const text = String(value ?? '')
    if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
    return text
  }
  const lines = [
    header.join(','),
    ...rows.map((row) =>
      [row.email, row.name, row.source, row.orders, row.last_order_at || '']
        .map(escape)
        .join(','),
    ),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `nexum-marketing-emails-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function MarketingEmails() {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [source, setSource] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const [{ data: profiles, error: pErr }, { data: orders, error: oErr }] = await Promise.all([
      supabase.from('profiles').select('email, full_name, created_at'),
      supabase
        .from('orders')
        .select('customer_email, customer_name, created_at, status')
        .order('created_at', { ascending: false }),
    ])
    if (pErr || oErr) {
      setError(pErr?.message || oErr?.message || 'Failed to load emails')
      setRows([])
      setLoading(false)
      return
    }

    const map = new Map()
    for (const profile of profiles || []) {
      const email = normalizeEmail(profile.email)
      if (!email || !email.includes('@')) continue
      map.set(email, {
        email,
        name: profile.full_name || '',
        source: 'account',
        orders: 0,
        last_order_at: null,
      })
    }
    for (const order of orders || []) {
      const email = normalizeEmail(order.customer_email)
      if (!email || !email.includes('@')) continue
      const existing = map.get(email)
      if (existing) {
        existing.orders += 1
        if (!existing.last_order_at || order.created_at > existing.last_order_at) {
          existing.last_order_at = order.created_at
        }
        if (!existing.name && order.customer_name) existing.name = order.customer_name
        if (existing.source === 'account') existing.source = 'account+orders'
        continue
      }
      map.set(email, {
        email,
        name: order.customer_name || '',
        source: 'orders',
        orders: 1,
        last_order_at: order.created_at,
      })
    }

    setRows(
      [...map.values()].sort((a, b) => a.email.localeCompare(b.email)),
    )
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter((row) => {
      if (source === 'accounts' && !row.source.includes('account')) return false
      if (source === 'orders' && row.orders < 1) return false
      if (!term) return true
      return (
        row.email.includes(term) ||
        String(row.name || '')
          .toLowerCase()
          .includes(term)
      )
    })
  }, [rows, q, source])

  const copyEmails = async () => {
    const text = filtered.map((row) => row.email).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Could not copy to clipboard')
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Marketing</p>
          <h1>Email list</h1>
          <p className="page-sub">
            Unique customer emails from accounts and orders — export for campaigns.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-ghost" onClick={load} disabled={loading}>
            Refresh
          </button>
          <button type="button" className="btn-ghost" onClick={copyEmails} disabled={!filtered.length} aria-label="Copy emails">
            {copied ? 'Copied' : <ShortLabel full="Copy emails" short="Copy" />}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => downloadCsv(filtered)}
            disabled={!filtered.length}
            aria-label="Export CSV"
          >
            <ShortLabel full="Export CSV" short="CSV" />
          </button>
        </div>
      </header>

      <div className="order-summary-strip">
        <article className="order-summary-card">
          <span>Unique emails</span>
          <strong>{rows.length}</strong>
        </article>
        <article className="order-summary-card">
          <span>Showing</span>
          <strong>{filtered.length}</strong>
        </article>
        <article className="order-summary-card">
          <span>With orders</span>
          <strong>{rows.filter((row) => row.orders > 0).length}</strong>
        </article>
      </div>

      <div className="order-filters">
        <SearchInput value={q} onChange={setQ} placeholder="Search email or name…" />
        <div className="status-chips" role="tablist" aria-label="Filter source">
          {[
            { id: 'all', label: 'All' },
            { id: 'accounts', label: 'Accounts' },
            { id: 'orders', label: 'Ordered' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={source === item.id}
              className={`status-chip${source === item.id ? ' active' : ''}`}
              onClick={() => setSource(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading emails…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No emails found"
            body="Customer emails appear after signup or checkout."
          />
        ) : (
          <ul className="people-list">
            {filtered.map((row) => (
              <li key={row.email} className="people-row">
                <div className="people-row__main">
                  <a href={`mailto:${row.email}`}>{row.email}</a>
                  <span>{row.name || 'No name'}</span>
                </div>
                <div className="people-row__meta">
                  <span className="status-pill">{sourceLabel(row.source)}</span>
                  <span>
                    <strong>{row.orders}</strong> order{row.orders === 1 ? '' : 's'}
                  </span>
                  <span>{row.last_order_at ? formatDate(row.last_order_at) : 'No orders yet'}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
