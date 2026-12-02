import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import { EmptyState, LoadingBlock } from '../components/ui'
import { coaDocumentUrl, uploadCoaDocument } from '../lib/storage'
import { supabase } from '../lib/supabase'

const emptyForm = {
  sample: '',
  product_id: '',
  lot_code: '',
  purity_percent: '',
  laboratory: 'Janoshik',
  verification_key: '',
  verification_url: '',
  file_url: '',
  published: false,
  sort_order: 0,
}

export default function Certificates() {
  const [rows, setRows] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState('')
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const [certs, prods] = await Promise.all([
      supabase.from('certificates').select('*').order('sort_order').order('created_at', { ascending: false }),
      supabase.from('products').select('id, name').eq('active', true).order('name'),
    ])
    if (certs.error) setError(certs.error.message)
    setRows(certs.data || [])
    setProducts(prods.data || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const openNew = () => {
    setEditing('new')
    setForm(emptyForm)
  }

  const openEdit = (row) => {
    setEditing(row.id)
    setForm({
      sample: row.sample || '',
      product_id: row.product_id || '',
      lot_code: row.lot_code || '',
      purity_percent: row.purity_percent ?? '',
      laboratory: row.laboratory || '',
      verification_key: row.verification_key || '',
      verification_url: row.verification_url || '',
      file_url: row.file_url || '',
      published: Boolean(row.published),
      sort_order: row.sort_order || 0,
    })
  }

  const patch = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const onUpload = async (file) => {
    if (!file) return
    setSaving(true)
    const result = await uploadCoaDocument(file, { productId: form.product_id || 'certificates' })
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    patch('file_url', result.publicUrl)
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = {
      sample: form.sample.trim(),
      product_id: form.product_id || null,
      lot_code: form.lot_code.trim(),
      purity_percent: form.purity_percent === '' ? null : Number(form.purity_percent),
      laboratory: form.laboratory.trim(),
      verification_key: form.verification_key.trim(),
      verification_url: form.verification_url.trim(),
      file_url: form.file_url.trim(),
      published: Boolean(form.published),
      sort_order: Math.max(0, Number(form.sort_order) || 0),
    }
    const query =
      editing === 'new'
        ? supabase.from('certificates').insert(payload)
        : supabase.from('certificates').update(payload).eq('id', editing)
    const { error: err } = await query
    setSaving(false)
    if (err) {
      setError(err.message)
      return
    }
    setEditing(null)
    await load()
  }

  const togglePublished = async (row, published) => {
    const { error: err } = await supabase.from('certificates').update({ published }).eq('id', row.id)
    if (err) setError(err.message)
    else setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, published } : item)))
  }

  const confirmDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    const { error: err } = await supabase.from('certificates').delete().eq('id', deleteId)
    setDeleting(false)
    setDeleteId('')
    if (err) setError(err.message)
    else await load()
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Quality</p>
          <h1>Certificates</h1>
          <p className="page-sub muted">
            COAs published on the store certificates page. Same idea as Nest Certificados.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openNew}>
          <ShortLabel full="+ New certificate" short="+ New" />
        </button>
      </header>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel">
        {loading ? (
          <LoadingBlock label="Loading certificates…" />
        ) : rows.length === 0 ? (
          <EmptyState title="No certificates yet" body="Add a COA with sample, lot, purity, and PDF." action={
            <button type="button" className="btn-primary" onClick={openNew}>Add certificate</button>
          } />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Sample</th>
                <th>Product</th>
                <th>Lot</th>
                <th>Purity</th>
                <th>Lab</th>
                <th>PDF</th>
                <th>Order</th>
                <th>Published</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <button type="button" className="linkish" onClick={() => openEdit(row)}>
                      {row.sample}
                    </button>
                  </td>
                  <td>
                    {row.product_id ? (
                      <Link to={`/products/${row.product_id}`}>{row.product_id}</Link>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{row.lot_code || '—'}</td>
                  <td>{row.purity_percent != null ? `${row.purity_percent}%` : '—'}</td>
                  <td>{row.laboratory || '—'}</td>
                  <td>
                    {row.file_url ? (
                      <a href={coaDocumentUrl(row.file_url)} target="_blank" rel="noreferrer">
                        PDF
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{row.sort_order}</td>
                  <td>
                    <label className="rate-switch">
                      <input
                        type="checkbox"
                        checked={Boolean(row.published)}
                        onChange={(e) => togglePublished(row, e.target.checked)}
                      />
                      <span>{row.published ? 'On' : 'Off'}</span>
                    </label>
                  </td>
                  <td>
                    <button type="button" className="btn-ghost" onClick={() => setDeleteId(row.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {editing && (
        <div className="modal-backdrop" role="presentation" onClick={() => !saving && setEditing(null)}>
          <form className="modal-card modal-wide" onSubmit={save} onClick={(e) => e.stopPropagation()}>
            <h2>{editing === 'new' ? 'New certificate' : 'Edit certificate'}</h2>
            <div className="form-grid">
              <label className="settings-field">
                <span>Sample</span>
                <input value={form.sample} onChange={(e) => patch('sample', e.target.value)} required />
              </label>
              <label className="settings-field">
                <span>Product</span>
                <select value={form.product_id} onChange={(e) => patch('product_id', e.target.value)}>
                  <option value="">None</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="settings-field">
                <span>Lot</span>
                <input value={form.lot_code} onChange={(e) => patch('lot_code', e.target.value)} />
              </label>
              <label className="settings-field">
                <span>Purity %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.purity_percent}
                  onChange={(e) => patch('purity_percent', e.target.value)}
                />
              </label>
              <label className="settings-field">
                <span>Laboratory</span>
                <input value={form.laboratory} onChange={(e) => patch('laboratory', e.target.value)} />
              </label>
              <label className="settings-field">
                <span>Sort order</span>
                <input
                  type="number"
                  min={0}
                  value={form.sort_order}
                  onChange={(e) => patch('sort_order', e.target.value)}
                />
              </label>
              <label className="settings-field">
                <span>Verification key</span>
                <input value={form.verification_key} onChange={(e) => patch('verification_key', e.target.value)} />
              </label>
              <label className="settings-field span-2">
                <span>Verification URL</span>
                <input
                  type="url"
                  value={form.verification_url}
                  onChange={(e) => patch('verification_url', e.target.value)}
                  placeholder="https://"
                />
              </label>
              <label className="settings-field span-2">
                <span>COA PDF</span>
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => onUpload(e.target.files?.[0])} />
                {form.file_url ? (
                  <a href={coaDocumentUrl(form.file_url)} target="_blank" rel="noreferrer">
                    View current PDF
                  </a>
                ) : null}
              </label>
              <label className="rate-switch">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => patch('published', e.target.checked)}
                />
                <span>Published on storefront</span>
              </label>
            </div>
            <div className="ship-edit-actions">
              <button type="button" className="btn-ghost" disabled={saving} onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving…' : <ShortLabel full="Save certificate" short="Save" />}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        danger
        busy={deleting}
        title="Delete certificate?"
        message="This removes the certificate from the admin list and the storefront."
        confirmLabel="Delete"
        onCancel={() => !deleting && setDeleteId('')}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
