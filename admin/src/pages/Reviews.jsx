import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import {
  EmptyState,
  LoadingBlock,
  SearchInput,
  SelectField,
  Stars,
} from '../components/ui'
import { formatDate, formatRelative, supabase } from '../lib/supabase'

const EMPTY_DRAFT = {
  id: '',
  product_id: '',
  user_id: '',
  user_name: '',
  rating: '5',
  body: '',
}

export default function Reviews() {
  const [reviews, setReviews] = useState([])
  const [products, setProducts] = useState({})
  const [productOptions, setProductOptions] = useState([])
  const [personas, setPersonas] = useState([])
  const [q, setQ] = useState('')
  const [rating, setRating] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const [{ data: rows, error: rErr }, { data: prods, error: pErr }] =
      await Promise.all([
        supabase
          .from('reviews')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('products').select('id, name').eq('active', true).order('name'),
      ])
    if (rErr || pErr) {
      setError(rErr?.message || pErr?.message)
      setReviews([])
      setLoading(false)
      return
    }
    const map = {}
    ;(prods || []).forEach((p) => {
      map[p.id] = p.name
    })
    setProducts(map)
    setProductOptions((prods || []).map((p) => ({ value: p.id, label: `${p.name} (${p.id})` })))
    setReviews(rows || [])

    const { data: profileRows } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .or('email.ilike.seed.reviewer%,email.ilike.%@nexumlabs.invalid')
      .order('full_name')

    const fromReviews = new Map()
    for (const row of rows || []) {
      if (row.user_id && !fromReviews.has(row.user_id)) {
        fromReviews.set(row.user_id, {
          id: row.user_id,
          full_name: row.user_name || 'Customer',
        })
      }
    }
    for (const p of profileRows || []) {
      fromReviews.set(p.id, { id: p.id, full_name: p.full_name || p.email })
    }
    setPersonas([...fromReviews.values()])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return reviews.filter((r) => {
      if (rating !== 'all' && String(r.rating) !== rating) return false
      if (!term) return true
      const pname = (products[r.product_id] || '').toLowerCase()
      return (
        (r.user_name || '').toLowerCase().includes(term) ||
        (r.body || '').toLowerCase().includes(term) ||
        pname.includes(term) ||
        (r.product_id || '').toLowerCase().includes(term)
      )
    })
  }, [reviews, q, rating, products])

  const avg =
    reviews.length === 0
      ? 0
      : reviews.reduce((s, r) => s + (r.rating || 0), 0) / reviews.length

  const openCreate = () => {
    setDraft({
      ...EMPTY_DRAFT,
      product_id: productOptions[0]?.value || '',
      user_id: personas[0]?.id || '',
      user_name: personas[0]?.full_name || '',
    })
    setEditorOpen(true)
  }

  const openEdit = (row) => {
    setDraft({
      id: row.id,
      product_id: row.product_id,
      user_id: row.user_id,
      user_name: row.user_name || '',
      rating: String(row.rating || 5),
      body: row.body || '',
    })
    setEditorOpen(true)
  }

  const closeEditor = () => {
    if (saving) return
    setEditorOpen(false)
    setDraft(EMPTY_DRAFT)
  }

  const saveDraft = async (e) => {
    e.preventDefault()
    if (saving) return
    const productId = draft.product_id.trim()
    const userId = draft.user_id.trim()
    const userName = draft.user_name.trim()
    const body = draft.body.trim()
    const ratingNum = Math.min(5, Math.max(1, Number(draft.rating) || 5))
    if (!productId || !userId || !userName || !body) {
      setError('Product, reviewer, name, and review text are required.')
      return
    }
    setSaving(true)
    setError('')
    let err
    if (draft.id) {
      ;({ error: err } = await supabase
        .from('reviews')
        .update({
          user_name: userName,
          rating: ratingNum,
          body,
        })
        .eq('id', draft.id))
    } else {
      ;({ error: err } = await supabase.from('reviews').upsert(
        {
          product_id: productId,
          user_id: userId,
          user_name: userName,
          rating: ratingNum,
          body,
        },
        { onConflict: 'product_id,user_id' },
      ))
    }
    setSaving(false)
    if (err) {
      setError(err.message)
      return
    }
    closeEditor()
    await load()
  }

  const remove = async () => {
    if (!pendingDelete || deleting) return
    setDeleting(true)
    setBusyId(pendingDelete.id)
    setError('')
    const { error: err } = await supabase
      .from('reviews')
      .delete()
      .eq('id', pendingDelete.id)
    setDeleting(false)
    setBusyId('')
    if (err) {
      setError(err.message)
      return
    }
    setReviews((prev) => prev.filter((r) => r.id !== pendingDelete.id))
    setPendingDelete(null)
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Feedback</p>
          <h1>Reviews</h1>
          <p className="page-sub">
            Edit storefront reviews stored in Supabase. Run{' '}
            <code>npm run seed:reviews</code> to seed demo reviews.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-primary" onClick={openCreate} disabled={!productOptions.length}>
            Add review
          </button>
          <button type="button" className="btn-ghost" onClick={load}>
            Refresh
          </button>
        </div>
      </header>

      <div className="order-summary-strip">
        <article className="order-summary-card">
          <span>Total reviews</span>
          <strong>{reviews.length}</strong>
        </article>
        <article className="order-summary-card accent">
          <span>Average rating</span>
          <strong>{avg ? avg.toFixed(1) : '—'}</strong>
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
          placeholder="Search reviewer, product, or text…"
        />
        <SelectField
          label="Rating"
          value={rating}
          onChange={setRating}
          options={[
            { value: 'all', label: 'All ratings' },
            { value: '5', label: '5 stars' },
            { value: '4', label: '4 stars' },
            { value: '3', label: '3 stars' },
            { value: '2', label: '2 stars' },
            { value: '1', label: '1 star' },
          ]}
        />
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading reviews…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No reviews match"
            body={
              reviews.length === 0
                ? 'Seed reviews with npm run seed:reviews, or add one above.'
                : 'Try another rating filter or clear search.'
            }
          />
        ) : (
          <div className="review-admin-list">
            {filtered.map((r) => (
              <article key={r.id} className="review-admin-card">
                <div className="review-admin-top">
                  <div>
                    <Stars value={r.rating} />
                    <h3>{products[r.product_id] || r.product_id}</h3>
                    <p className="muted">
                      {r.user_name || 'Customer'} ·{' '}
                      <span title={formatDate(r.created_at)}>
                        {formatRelative(r.created_at)}
                      </span>
                    </p>
                  </div>
                  <div className="review-admin-actions">
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => openEdit(r)}
                    >
                      Edit
                    </button>
                    <Link
                      className="btn-ghost btn-sm"
                      to={`/products/${r.product_id}`}
                    >
                      Product
                    </Link>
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
                <p className="review-admin-body">{r.body || '—'}</p>
                {r.order_id && (
                  <p className="muted tiny">
                    Order{' '}
                    <Link to={`/orders/${r.order_id}`}>{r.order_id}</Link>
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        danger
        busy={deleting}
        title="Delete this review?"
        message={
          pendingDelete
            ? `Remove the review from ${pendingDelete.user_name || 'this customer'}? This cannot be undone.`
            : ''
        }
        confirmLabel={<ShortLabel full="Delete review" short="Delete" />}
        cancelLabel="Keep review"
        onCancel={() => {
          if (!deleting) setPendingDelete(null)
        }}
        onConfirm={remove}
      />

      {editorOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeEditor}
        >
          <form
            className="modal-card modal-wide review-editor"
            onSubmit={saveDraft}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="review-editor-title">{draft.id ? 'Edit review' : 'Add review'}</h2>
            <div className="form-grid">
              {!draft.id ? (
                <>
                  <SelectField
                    label="Product"
                    value={draft.product_id}
                    onChange={(v) => setDraft((d) => ({ ...d, product_id: v }))}
                    options={productOptions}
                  />
                  <SelectField
                    label="Reviewer account"
                    value={draft.user_id}
                    onChange={(v) => {
                      const persona = personas.find((p) => p.id === v)
                      setDraft((d) => ({
                        ...d,
                        user_id: v,
                        user_name: persona?.full_name || d.user_name,
                      }))
                    }}
                    options={personas.map((p) => ({
                      value: p.id,
                      label: p.full_name,
                    }))}
                    placeholder="Choose reviewer"
                  />
                </>
              ) : (
                <p className="muted">
                  Product: <strong>{products[draft.product_id] || draft.product_id}</strong>
                </p>
              )}
              <label className="settings-field">
                <span>Display name</span>
                <input
                  value={draft.user_name}
                  onChange={(e) => setDraft((d) => ({ ...d, user_name: e.target.value }))}
                  required
                />
              </label>
              <SelectField
                label="Rating"
                value={draft.rating}
                onChange={(v) => setDraft((d) => ({ ...d, rating: v }))}
                options={['5', '4', '3', '2', '1'].map((n) => ({ value: n, label: `${n} stars` }))}
              />
              <label className="settings-field settings-field--full">
                <span>Review text</span>
                <textarea
                  rows={5}
                  value={draft.body}
                  onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                  required
                />
              </label>
            </div>
            <div className="ship-edit-actions">
              <button type="button" className="btn-ghost" onClick={closeEditor} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Add review'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}