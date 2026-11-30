import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  FALLBACK_PRODUCTS,
  fetchLiveCatalogue,
  groupProducts,
} from '../lib/catalogue'
const CatalogueContext = createContext(null)

export function CatalogueProvider({ children }) {
  const [products, setProducts] = useState([])
  const [source, setSource] = useState('fallback')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState(CATEGORIES)
  const [categoryLabels, setCategoryLabels] = useState(CATEGORY_LABELS)

  const reload = useCallback(async () => {
    setLoading(true)
    const result = await fetchLiveCatalogue()
    setProducts(result.products)
    setSource(result.source)
    setError(result.error || '')
    if (result.categories) setCategories(result.categories)
    if (result.categoryLabels) setCategoryLabels(result.categoryLabels)
    setLoading(false)
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const byId = useMemo(
    () => Object.fromEntries(products.map((p) => [p.id, p])),
    [products],
  )

  const findProduct = useCallback((id) => byId[id] || null, [byId])

  const bacWaterId = useMemo(() => {
    const hit =
      products.find((p) => p.dbId === 'bac-water') ||
      products.find((p) => /bac/i.test(p.compound) && p.category === 'lab')
    return hit?.id || null
  }, [products])

  const value = useMemo(
    () => ({
      products,
      categories,
      categoryLabels,
      source,
      loading,
      error,
      reload,
      findProduct,
      bacWaterId,
      groupProducts,
    }),
    [products, categories, categoryLabels, source, loading, error, reload, findProduct, bacWaterId],
  )

  return (
    <CatalogueContext.Provider value={value}>{children}</CatalogueContext.Provider>
  )
}

export function useCatalogue() {
  const ctx = useContext(CatalogueContext)
  if (!ctx) throw new Error('useCatalogue must be used within CatalogueProvider')
  return ctx
}
