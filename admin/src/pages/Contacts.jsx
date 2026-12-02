import { useEffect, useMemo, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import {
  EmptyState,
  LoadingBlock,
  SearchInput,
  SelectField,
} from '../components/ui'
import { formatDate, formatRelative, supabase } from '../lib/supabase'

const STATUSES = [
  { value: 'all', label: 'All statuses' },
  { value: 'new', label: 'New' },
  { value: 'read', label: 'Read' },
  { value: 'replied', label: 'Replied' },
  { value: 'archived', label: 'Archived' },
]

function statusTone(status) {
  switch (status) {
    case 'new':
      return 'warn'
    case 'read':
      return 'info'
    case 'replied':
      return 'ok'
    case 'archived':
      return ''
    default:
      return ''
  }
}

export default function Contacts() {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase
      .from('contact_requests')
      .select('*')
      .order('created_at', { ascending: false })
    if (err) {
      setError(err.message)
      setRows([])
      setLoading(false)
      return
    }
    setRows(data || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter((r) => {
      if (status !== 'all' && r.status !== status) return false
      if (!term) return true
      return (
        (r.name || '').toLowerCase().includes(term) ||
        (r.email || '').toLowerCase().includes(term) ||
        (r.message || '').toLowerCase().includes(term)
      )
    })
  }, [rows, q, status])

  const counts = useMemo(() => {
    const next = { new: 0, read: 0, replied: 0, archived: 0 }
    for (const r of rows) {
      if (next[r.status] != null) next[r.status] += 1
    }
    return next
  }, [rows])

  const setRowStatus = async (id, nextStatus) => {
    setBusyId(id)
    setError('')
    const { error: err } = await supabase
      .from('contact_requests')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id)
    setBusyId('')
    if (err) {
      setError(err.message)
      return
    }
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)),
    )
  }

  const remove = async () => {
    if (!pendingDelete || deleting) return
    setDeleting(true)
    setBusyId(pendingDelete.id)
    setError('')
    const { error: err } = await supabase
      .from('contact_requests')
      .delete()
      .eq('id', pendingDelete.id)
    setDeleting(false)
    setBusyId('')
    if (err) {
      setError(err.message)
      return
    }
    setRows((prev) => prev.filter((r) => r.id !== pendingDelete.id))
    setPendingDelete(null)
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Inbox</p>
          <h1>Contact requests</h1>
          <p className="page-sub">
            Messages submitted from the storefront contact form.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-ghost" onClick={load}>
            Refresh
          </button>
        </div>
      </header>

      <div className="order-summary-strip">
        <article className="order-summary-card accent">
          <span>New</span>
          <strong>{counts.new}</strong>
        </article>
        <article className="order-summary-card">
          <span>Total</span>
          <strong>{rows.length}</strong>
        </article>
        <article className="order-summary-card">
          <span>Showing</span>
          <strong>{filtered.length}</strong>
        </article>
      </div>

      <div className="toolbar reviews-toolbar">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search name, email, or message…"
        />
        <SelectField
          label="Status"
          value={status}
          onChange={setStatus}
          options={STATUSES}
        />
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading contact requests…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No contact requests"
            body={
              rows.length === 0
                ? 'When someone submits the contact form on the storefront, it will show up here.'
                : 'Try another status filter or clear search.'
            }
          />
        ) : (
          <div className="review-admin-list">
            {filtered.map((r) => (
              <article
                key={r.id}
                className={`review-admin-card contact-request-card${r.status === 'new' ? ' is-new' : ''}`}
              >
                <div className="review-admin-top">
                  <div>
                    <span className={`status-pill tone-${statusTone(r.status)}`}>
                      {r.status}
                    </span>
                    <h3>{r.name || '—'}</h3>
                    <p className="muted">
                      <a href={`mailto:${encodeURIComponent(r.email)}`}>{r.email}</a>
                      {' · '}
                      <span title={formatDate(r.created_at)}>
                        {formatRelative(r.created_at)}
                      </span>
                    </p>
                  </div>
                  <div className="review-admin-actions">
                    {r.status === 'new' && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        disabled={busyId === r.id}
                        onClick={() => setRowStatus(r.id, 'read')}
                      >
                        Mark read
                      </button>
                    )}
                    {r.status !== 'replied' && r.status !== 'archived' && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        disabled={busyId === r.id}
                        onClick={() => setRowStatus(r.id, 'replied')}
                      >
                        Mark replied
                      </button>
                    )}
                    {r.status !== 'archived' && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        disabled={busyId === r.id}
                        onClick={() => setRowStatus(r.id, 'archived')}
                      >
                        Archive
                      </button>
                    )}
                    <a
                      className="btn-ghost btn-sm"
                      href={`mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(`Re: your message to Nexum Labs`)}`}
                    >
                      Reply
                    </a>
                    <button
                      type="button"
                      className="btn-danger btn-sm"
                      disabled={busyId === r.id}
                      onClick={() => setPendingDelete(r)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p className="review-admin-body">{r.message || '—'}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        danger
        busy={deleting}
        title="Delete this contact request?"
        message={
          pendingDelete
            ? `Remove the message from ${pendingDelete.name || pendingDelete.email}? This cannot be undone.`
            : ''
        }
        confirmLabel={<ShortLabel full="Delete request" short="Delete" />}
        cancelLabel={<ShortLabel full="Keep request" short="Keep" />}
        onCancel={() => {
          if (!deleting) setPendingDelete(null)
        }}
        onConfirm={remove}
      />
    </div>
  )
}
