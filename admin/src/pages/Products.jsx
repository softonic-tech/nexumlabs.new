import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import ShortLabel from '../components/ShortLabel'
import { EmptyState, LoadingBlock, SearchInput } from '../components/ui'
import { productImageUrl } from '../lib/storage'
import { fmtMoney, supabase } from '../lib/supabase'

export default function Products() {
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [variants, setVariants] = useState([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    const [{ data: prods, error: pErr }, { data: vars, error: vErr }] =
      await Promise.all([
        supabase
          .from('products')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabase.from('product_variants').select('*'),
      ])
    if (pErr || vErr) setError(pErr?.message || vErr?.message)
    setProducts(prods || [])
    setVariants(vars || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const variantMap = useMemo(() => {
    const map = {}
    variants.forEach((v) => {
      if (!map[v.product_id]) map[v.product_id] = []
      map[v.product_id].push(v)
    })
    Object.values(map).forEach((list) =>
      list.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    )
    return map
  }, [variants])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return products
    return products.filter(
      (p) =>
        p.id.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        (p.cat || '').toLowerCase().includes(term) ||
        (p.category_label || '').toLowerCase().includes(term),
    )
  }, [products, q])

  const activeCount = useMemo(
    () => products.filter((p) => p.active).length,
    [products],
  )

  const toggleActive = async (product) => {
    const { error: err } = await supabase
      .from('products')
      .update({ active: !product.active })
      .eq('id', product.id)
    if (err) {
      setError(err.message)
      return
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, active: !p.active } : p,
      ),
    )
  }

  const deleteProduct = async () => {
    if (!pendingDelete || deleting) return
    setDeleting(true)
    setError('')
    const { error: err } = await supabase
      .from('products')
      .delete()
      .eq('id', pendingDelete.id)
    setDeleting(false)
    if (err) {
      setError(err.message)
      setPendingDelete(null)
      return
    }
    setProducts((prev) => prev.filter((p) => p.id !== pendingDelete.id))
    setVariants((prev) => prev.filter((v) => v.product_id !== pendingDelete.id))
    setPendingDelete(null)
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">Catalog</p>
          <h1>Products</h1>
          <p className="page-sub">Add, edit, hide, or remove storefront products.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn-ghost" onClick={load}>
            Refresh
          </button>
          <Link className="btn-primary" to="/products/new" aria-label="Add product">
            <ShortLabel full="Add product" short="Add" />
          </Link>
        </div>
      </header>

      <div className="order-summary-strip">
        <article className="order-summary-card">
          <span>Products</span>
          <strong>{products.length}</strong>
        </article>
        <article className="order-summary-card">
          <span>Active</span>
          <strong>{activeCount}</strong>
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
          placeholder="Search by name, id, or category…"
        />
      </div>

      {error && <p className="form-error banner">{error}</p>}

      <section className="panel orders-panel">
        {loading ? (
          <LoadingBlock label="Loading products…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No products found"
            body={
              products.length === 0
                ? 'Add a product to start the catalog.'
                : 'Try a different search.'
            }
            action={
              products.length === 0 ? (
                <Link className="btn-primary" to="/products/new">
                  <ShortLabel full="Add product" short="Add" />
                </Link>
              ) : (
                <button type="button" className="btn-ghost" onClick={() => setQ('')}>
                  Clear search
                </button>
              )
            }
          />
        ) : (
          <div className="order-list">
            {filtered.map((p) => {
              const vars = variantMap[p.id] || []
              const minPrice = vars.length
                ? Math.min(...vars.map((v) => Number(v.price)))
                : 0
              const thumb = productImageUrl(vars.find((v) => v.img)?.img)

              return (
                <article
                  key={p.id}
                  className="order-row user-order-row"
                  onClick={() => navigate(`/products/${p.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      navigate(`/products/${p.id}`)
                    }
                  }}
                  role="link"
                  tabIndex={0}
                >
                  <div className="order-row-main">
                    <div className="product-row-thumb" aria-hidden="true">
                      {thumb ? (
                        <img src={thumb} alt="" />
                      ) : (
                        <span>{(p.name || '?').charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="order-row-customer">
                      <strong>{p.name}</strong>
                      <span>
                        {p.category_label || p.cat || 'Uncategorized'} · {p.id}
                      </span>
                    </div>
                  </div>
                  <div className="order-row-meta">
                    <button
                      type="button"
                      className={`status-pill tone-${p.active ? 'ok' : 'warn'}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleActive(p)
                      }}
                    >
                      {p.active ? 'Active' : 'Hidden'}
                    </button>
                    <span className="order-pay-tag">
                      {vars.length} size{vars.length === 1 ? '' : 's'}
                    </span>
                    <strong className="order-row-total">
                      {vars.length ? fmtMoney(minPrice) : '—'}
                    </strong>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/products/${p.id}`)
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-danger btn-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        setPendingDelete(p)
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        danger
        busy={deleting}
        title="Delete this product?"
        message={
          pendingDelete
            ? `"${pendingDelete.name}" and its sizes will be permanently removed.`
            : ''
        }
        confirmLabel={<ShortLabel full="Delete product" short="Delete" />}
        cancelLabel={<ShortLabel full="Keep product" short="Keep" />}
        onCancel={() => {
          if (!deleting) setPendingDelete(null)
        }}
        onConfirm={deleteProduct}
      />
    </div>
  )
}
