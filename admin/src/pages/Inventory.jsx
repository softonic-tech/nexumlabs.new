import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ShortLabel from '../components/ShortLabel'
import { EmptyState, LoadingBlock, SearchInput } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

const FILTERS = [
  { id: 'all', label: 'All', short: 'All' },
  { id: 'low', label: 'Low stock', short: 'Low' },
  { id: 'out', label: 'Out of stock', short: 'Out' },
]

function stockState(stock, threshold) {
  const onHand = Number(stock) || 0
  const low = Number(threshold) || 5
  if (onHand <= 0) return { code: 'out', label: 'Out', tone: 'danger' }
  if (onHand <= low) return { code: 'low', label: 'Low', tone: 'warn' }
  return { code: 'ok', label: 'OK', tone: 'ok' }
}

export default function Inventory() {
  const { session } = useAuth()
  const [rows, setRows] = useState([])
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [adjusting, setAdjusting] = useState(null)
  const [target, setTarget] = useState(0)
  const [reason, setReason] = useState('STOCK_COUNT')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const withThreshold =
      'id, product_id, variant_key, label, stock, low_stock_threshold, products(id, name, active)'
    const legacy =
      'id, product_id, variant_key, label, stock, products(id, name, active)'
    const noId =
      'product_id, variant_key, label, stock, products(id, name, active)'

    let data = null
    let err = null
    ;({ data, error: err } = await supabase.from('product_variants').select(withThreshold).order('product_id'))
    if (err) {
      ;({ data, error: err } = await supabase.from('product_variants').select(legacy).order('product_id'))
    }
    if (err) {
      ;({ data, error: err } = await supabase.from('product_variants').select(noId).order('product_id'))
    }
    if (err) setError(err.message)
    setRows(
      (data || []).map((row, index) => ({
        ...row,
        id: row.id || `${row.product_id}:${row.variant_key || row.label || index}`,
        low_stock_threshold: row.low_stock_threshold ?? 5,
      })),
    )
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const summary = useMemo(() => {
    let low = 0
    let out = 0
    for (const row of rows) {
      const code = stockState(row.stock, row.low_stock_threshold).code
      if (code === 'low') low += 1
      if (code === 'out') out += 1
    }
    return { all: rows.length, low, out }
  }, [rows])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter((row) => {
      const state = stockState(row.stock, row.low_stock_threshold).code
      if (filter === 'low' && state !== 'low') return false
      if (filter === 'out' && state !== 'out') return false
      if (!term) return true
      const productName = row.products?.name || ''
      return (
        productName.toLowerCase().includes(term) ||
        row.product_id.toLowerCase().includes(term) ||
        (row.label || '').toLowerCase().includes(term) ||
        (row.variant_key || '').toLowerCase().includes(term)
      )
    })
  }, [rows, filter, q])

  const openAdjust = (row) => {
    setAdjusting(row)
    setTarget(Number(row.stock) || 0)
    setReason('STOCK_COUNT')
    setNote('')
  }

  const saveAdjust = async () => {
    if (!adjusting) return
    const onHand = Number(adjusting.stock) || 0
    const next = Math.max(0, Math.floor(Number(target) || 0))
    const delta = next - onHand
    if (delta === 0) {
      setAdjusting(null)
      return
    }
    setBusy(true)
    setError('')
    const reasonText = note.trim() ? `${reason}: ${note.trim()}` : reason
    let updErr = null
    if (adjusting.id && !String(adjusting.id).includes(':')) {
      ;({ error: updErr } = await supabase
        .from('product_variants')
        .update({ stock: next })
        .eq('id', adjusting.id))
    }
    if (updErr || !adjusting.id || String(adjusting.id).includes(':')) {
      ;({ error: updErr } = await supabase
        .from('product_variants')
        .update({ stock: next })
        .eq('product_id', adjusting.product_id)
        .eq('variant_key', adjusting.variant_key))
    }
    if (updErr) {
      setBusy(false)
      setError(updErr.message)
      return
    }
    await supabase.from('inventory_ledger').insert({
      product_id: adjusting.product_id,
      variant_key: adjusting.variant_key || adjusting.label || '',
      movement: 'ADJUSTMENT',
      quantity_delta: delta,
      resulting_on_hand: next,
      reason: reasonText,
      actor_email: session?.user?.email || '',
    })
    setBusy(false)
    setAdjusting(null)
    await load()
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Catalogue</p>
          <h1>Inventory</h1>
          <p className="page-sub muted">Check stock by variant and adjust counts like Nest Inventario.</p>
        </div>
        <button type="button" className="btn-ghost" onClick={load}>
          Refresh
        </button>
      </header>

      <div className="order-summary-strip inventory-summary">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`order-summary-card${filter === item.id ? ' accent' : ''}${item.id === 'out' && summary.out ? ' is-alert' : ''}`}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            <span>
              <ShortLabel full={item.label} short={item.short} />
            </span>
            <strong>{summary[item.id]}</strong>
          </button>
        ))}
      </div>

      <div className="order-filters">
        <SearchInput value={q} onChange={setQ} placeholder="Search product or size…" />
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading inventory…" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No variants match" body="Try another filter or add products first." />
        ) : (
          <ul className="inventory-list">
            {filtered.map((row) => {
              const state = stockState(row.stock, row.low_stock_threshold)
              const onHand = Number(row.stock) || 0
              const threshold = Number(row.low_stock_threshold) || 5
              return (
                <li key={row.id} className={`inventory-row is-${state.code}`}>
                  <div className="inventory-row__main">
                    <Link to={`/products/${row.product_id}`}>{row.products?.name || row.product_id}</Link>
                    <span>{row.label || row.variant_key || 'Default'}</span>
                  </div>
                  <div className="inventory-row__meta">
                    <span className={`status-pill tone-${state.tone}`}>{state.label}</span>
                    <span className="inventory-row__count">
                      <strong>{onHand}</strong>
                      <em>on hand</em>
                    </span>
                    <span className="inventory-row__threshold">Low at {threshold}</span>
                  </div>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => openAdjust(row)}>
                    Adjust
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {adjusting && (
        <div className="modal-backdrop" role="presentation" onClick={() => !busy && setAdjusting(null)}>
          <div className="modal-card" role="dialog" onClick={(e) => e.stopPropagation()}>
            <h2>Adjust stock</h2>
            <p className="muted">
              {adjusting.products?.name || adjusting.product_id} · {adjusting.label || adjusting.variant_key}
            </p>
            <p>
              Current on hand: <strong>{Number(adjusting.stock) || 0}</strong>
            </p>
            <label className="settings-field">
              <span>New count</span>
              <input type="number" min={0} value={target} onChange={(e) => setTarget(e.target.value)} />
            </label>
            <label className="settings-field">
              <span>Reason</span>
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="STOCK_COUNT">Stock count</option>
                <option value="RESTOCK">Restock</option>
                <option value="DAMAGE">Damage</option>
                <option value="CORRECTION">Correction</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="settings-field">
              <span>Note (optional)</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <p className="muted">
              Delta:{' '}
              <strong>
                {(Math.max(0, Math.floor(Number(target) || 0)) - (Number(adjusting.stock) || 0)) >= 0 ? '+' : ''}
                {Math.max(0, Math.floor(Number(target) || 0)) - (Number(adjusting.stock) || 0)}
              </strong>
            </p>
            <div className="ship-edit-actions">
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => setAdjusting(null)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" disabled={busy} onClick={saveAdjust}>
                {busy ? 'Saving…' : <ShortLabel full="Save adjustment" short="Save" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
