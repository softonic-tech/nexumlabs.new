import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import { EmptyState, LoadingBlock } from '../components/ui'
import { coaDocumentUrl, uploadCoaDocument } from '../lib/storage'
import { supabase } from '../lib/supabase'

function parsePurityPercent(text) {
  if (text === null || text === undefined || text === '') return ''
  const match = String(text).match(/(\d+(?:\.\d+)?)/)
  return match ? match[1] : ''
}

function normalizeCoaUrl(url) {
  return String(url || '').trim()
}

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
  const [catalogue, setCatalogue] = useState([])
  const [importingId, setImportingId] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    const productCoaSelectFull =
      'id, name, lot, purity, coa_url, coa_verification_key, coa_verification_url, coa_laboratory, active'
    const productCoaSelectLegacy = 'id, name, lot, purity, coa_url, active'

    const [certs, prods, productCoas, variantCoas] = await Promise.all([
      supabase.from('certificates').select('*').order('sort_order').order('created_at', { ascending: false }),
      supabase.from('products').select('id, name').eq('active', true).order('name'),
      supabase
        .from('products')
        .select(productCoaSelectFull)
        .not('coa_url', 'is', null)
        .order('name'),
      supabase
        .from('product_variants')
        .select('product_id, label, coa_url, products(name)')
        .eq('active', true)
        .not('coa_url', 'is', null),
    ])

    if (certs.error) setError(certs.error.message)
    setRows(certs.data || [])
    setProducts(prods.data || [])

    let productRows = productCoas.data || []
    if (productCoas.error) {
      if (productCoas.error.message?.includes('coa_verification')) {
        const fallback = await supabase
          .from('products')
          .select(productCoaSelectLegacy)
          .not('coa_url', 'is', null)
          .order('name')
        productRows = fallback.data || []
        if (fallback.error) setError((prev) => prev || fallback.error.message)
      } else {
        setError((prev) => prev || productCoas.error.message)
      }
    }
    if (variantCoas.error) setError((prev) => prev || variantCoas.error.message)

    const catalogueMap = new Map()
    for (const row of productRows) {
      const coaUrl = normalizeCoaUrl(row.coa_url)
      if (!coaUrl) continue
      catalogueMap.set(row.id, {
        id: row.id,
        source: 'product',
        name: row.name,
        lot: row.lot || '',
        purity: row.purity || '',
        coa_url: coaUrl,
        laboratory: row.coa_laboratory || 'Janoshik',
        verification_key: row.coa_verification_key || '',
        verification_url: row.coa_verification_url || '',
        active: row.active !== false,
      })
    }

    for (const row of variantCoas.data || []) {
      if (catalogueMap.has(row.product_id)) continue
      const coaUrl = normalizeCoaUrl(row.coa_url)
      if (!coaUrl) continue
      catalogueMap.set(row.product_id, {
        id: row.product_id,
        source: 'variant',
        name: row.products?.name || row.label || row.product_id,
        lot: '',
        purity: '',
        coa_url: coaUrl,
        laboratory: 'Janoshik',
        verification_key: '',
        verification_url: '',
        active: true,
      })
    }

    setCatalogue([...catalogueMap.values()].sort((a, b) => a.name.localeCompare(b.name)))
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

  const registeredByProduct = useMemo(() => {
    const map = new Map()
    for (const row of rows) {
      if (row.product_id) map.set(row.product_id, row)
    }
    return map
  }, [rows])

  const importFromCatalogue = async (item) => {
    setImportingId(item.id)
    setError('')
    const existing = registeredByProduct.get(item.id)
    if (existing) {
      setEditing(existing.id)
      setForm({
        sample: existing.sample || item.name,
        product_id: existing.product_id || item.id,
        lot_code: existing.lot_code || item.lot,
        purity_percent: existing.purity_percent ?? parsePurityPercent(item.purity),
        laboratory: existing.laboratory || item.laboratory,
        verification_key: existing.verification_key || item.verification_key,
        verification_url: existing.verification_url || item.verification_url,
        file_url: existing.file_url || item.coa_url,
        published: Boolean(existing.published),
        sort_order: existing.sort_order || 0,
      })
      setImportingId('')
      return
    }

    const payload = {
      sample: item.name,
      product_id: item.id,
      lot_code: item.lot || '',
      purity_percent: parsePurityPercent(item.purity) === '' ? null : Number(parsePurityPercent(item.purity)),
      laboratory: item.laboratory || 'Janoshik',
      verification_key: item.verification_key || '',
      verification_url: item.verification_url || '',
      file_url: item.coa_url,
      published: true,
      sort_order: rows.length,
    }
    const { data, error: err } = await supabase.from('certificates').insert(payload).select('*').single()
    setImportingId('')
    if (err) {
      setError(err.message)
      return
    }
    await load()
    if (data?.id) openEdit(data)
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

      {!loading && (
        <div className="order-summary-strip">
          <article className="order-summary-card">
            <span>In register</span>
            <strong>{rows.length}</strong>
          </article>
          <article className="order-summary-card">
            <span>On products (catalogue)</span>
            <strong>{catalogue.length}</strong>
          </article>
          <article className="order-summary-card">
            <span>Published</span>
            <strong>{rows.filter((row) => row.published).length}</strong>
          </article>
        </div>
      )}

      {catalogue.length > 0 && (
        <section className="panel">
          <header className="panel-head">
            <div>
              <h2 className="panel-title">Existing product COAs</h2>
              <p className="muted panel-sub">
                Same COAs as on your products (seed catalogue). Import to add them to the storefront register.
              </p>
            </div>
          </header>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Lot</th>
                <th>Purity</th>
                <th>Lab</th>
                <th>PDF</th>
                <th>Register</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {catalogue.map((item) => {
                const registered = registeredByProduct.get(item.id)
                return (
                  <tr key={item.id}>
                    <td>
                      <Link to={`/products/${item.id}`}>{item.name}</Link>
                      {item.source === 'variant' && <span className="muted"> (variant COA)</span>}
                    </td>
                    <td>{item.lot || '—'}</td>
                    <td>{item.purity || '—'}</td>
                    <td>{item.laboratory || '—'}</td>
                    <td>
                      <a href={coaDocumentUrl(item.coa_url)} target="_blank" rel="noreferrer">
                        PDF
                      </a>
                    </td>
                    <td>
                      {registered ? (
                        <span className={`status-pill ${registered.published ? 'tone-ok' : 'tone-info'}`}>
                          {registered.published ? 'Published' : 'In register'}
                        </span>
                      ) : (
                        <span className="muted">Not in register</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={importingId === item.id}
                        onClick={() => importFromCatalogue(item)}
                      >
                        {importingId === item.id
                          ? 'Importing…'
                          : registered
                            ? 'Edit register'
                            : 'Import to register'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}

      <section className="panel">
        <header className="panel-head">
          <h2 className="panel-title">Certificate register</h2>
        </header>
        {loading ? (
          <LoadingBlock label="Loading certificates…" />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No certificates in register yet"
            body="Import from product COAs above, or add a COA manually."
            action={
              <button type="button" className="btn-primary" onClick={openNew}>
                Add certificate
              </button>
            }
          />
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
              {rows.map((row) => {
                const productName = products.find((p) => p.id === row.product_id)?.name
                return (
                  <tr key={row.id}>
                    <td>
                      <button type="button" className="linkish" onClick={() => openEdit(row)}>
                        {row.sample}
                      </button>
                    </td>
                    <td>
                      {row.product_id ? (
                        <Link to={`/products/${row.product_id}`}>{productName || row.product_id}</Link>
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
                )
              })}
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
