import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useCatalogue } from './CatalogueContext'
import { calculateTotals, cartHasVolumeDiscount, lookupPromo } from '../lib/pricing'
import { trackAddToCart, trackRemoveFromCart } from '../lib/data-layer'

const CART_KEY = 'nexum.cart.v2'
const PROMO_KEY = 'nexum.promo.v1'
const LEGACY_CART_KEY = 'tigerlabz.cart.v2'
const LEGACY_PROMO_KEY = 'tigerlabz.promo.v1'

const CartContext = createContext(null)

function readStoredLines(findProduct) {
  try {
    let raw = localStorage.getItem(CART_KEY)
    if (!raw) {
      raw = localStorage.getItem(LEGACY_CART_KEY)
      if (raw) {
        localStorage.setItem(CART_KEY, raw)
        localStorage.removeItem(LEGACY_CART_KEY)
      }
    }
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((line) => findProduct(line?.id))
      .map((line) => ({ id: line.id, qty: Math.max(1, Math.min(99, Number(line.qty) || 1)) }))
  } catch {
    return []
  }
}

function readStoredPromo() {
  try {
    let code = localStorage.getItem(PROMO_KEY)
    if (!code) {
      code = localStorage.getItem(LEGACY_PROMO_KEY)
      if (code) {
        localStorage.setItem(PROMO_KEY, code)
        localStorage.removeItem(LEGACY_PROMO_KEY)
      }
    }
    return lookupPromo(code) ? code.toUpperCase() : ''
  } catch {
    return ''
  }
}

export function CartProvider({ children }) {
  const { findProduct, loading: catalogueLoading } = useCatalogue()
  const [lines, setLines] = useState([])
  const [promoCode, setPromoCode] = useState(readStoredPromo)
  const [isOpen, setIsOpen] = useState(false)
  const [justAdded, setJustAdded] = useState(null)
  const [toast, setToast] = useState(null)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (catalogueLoading) return
    setLines(readStoredLines(findProduct))
    setHydrated(true)
  }, [catalogueLoading, findProduct])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(lines))
    } catch {
      /* storage unavailable */
    }
  }, [lines, hydrated])

  useEffect(() => {
    try {
      localStorage.setItem(PROMO_KEY, promoCode)
    } catch {
      /* ignore */
    }
  }, [promoCode])

  useEffect(() => {
    if (!justAdded) return undefined
    const timer = setTimeout(() => setJustAdded(null), 1600)
    return () => clearTimeout(timer)
  }, [justAdded])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  const flash = useCallback((message) => {
    setToast({ id: Date.now(), message })
  }, [])

  useEffect(() => {
    document.body.classList.toggle('cart-open', isOpen)
    return () => document.body.classList.remove('cart-open')
  }, [isOpen])

  const items = useMemo(
    () =>
      lines
        .map((line) => {
          const product = findProduct(line.id)
          return product ? { ...product, qty: line.qty } : null
        })
        .filter(Boolean),
    [lines, findProduct],
  )

  const totals = useMemo(() => calculateTotals(items, promoCode), [items, promoCode])

  const addItem = useCallback((id, qty = 1) => {
    const product = findProduct(id)
    if (!product) return
    const amount = Math.max(1, Math.min(99, Number(qty) || 1))
    setLines((prev) => {
      const existing = prev.find((line) => line.id === id)
      if (!existing) return [...prev, { id, qty: amount }]
      return prev.map((line) =>
        line.id === id ? { ...line, qty: Math.min(99, line.qty + amount) } : line,
      )
    })
    setJustAdded(id)
    trackAddToCart(product, amount)
    flash(`${product.name} added to cart`)
  }, [findProduct, flash])

  const addItems = useCallback((ids) => {
    const valid = ids.filter((id) => findProduct(id))
    if (!valid.length) return
    setLines((prev) => {
      const next = [...prev]
      valid.forEach((id) => {
        const existing = next.find((line) => line.id === id)
        if (existing) existing.qty = Math.min(99, existing.qty + 1)
        else next.push({ id, qty: 1 })
      })
      return next
    })
    setJustAdded(valid[valid.length - 1])
    valid.forEach((id) => {
      const product = findProduct(id)
      if (product) trackAddToCart(product, 1)
    })
    flash(
      valid.length === 1
        ? `${findProduct(valid[0]).name} added to cart`
        : `${valid.length} products added to cart`,
    )
  }, [findProduct, flash])

  const setQty = useCallback((id, qty) => {
    const next = Number(qty)
    if (!Number.isFinite(next) || next < 1) return
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, qty: Math.min(99, Math.floor(next)) } : line)),
    )
  }, [])

  const removeItem = useCallback(
    (id) => {
      const product = findProduct(id)
      const line = lines.find((row) => row.id === id)
      if (product) trackRemoveFromCart(product, line?.qty || 1)
      setLines((prev) => prev.filter((row) => row.id !== id))
    },
    [findProduct, lines],
  )

  const clearCart = useCallback(() => {
    setLines([])
    setPromoCode('')
  }, [])

  const applyPromo = useCallback(
    (code) => {
      const promo = lookupPromo(code)
      if (!promo) return { ok: false, error: 'That code is not valid.' }
      const previewLines = lines
        .map((line) => {
          const product = findProduct(line.id)
          return product ? { ...product, qty: line.qty } : null
        })
        .filter(Boolean)
      if (cartHasVolumeDiscount(previewLines)) {
        return { ok: false, error: 'volumeDiscountActive' }
      }
      setPromoCode(promo.code)
      return { ok: true }
    },
    [findProduct, lines],
  )

  const removePromo = useCallback(() => setPromoCode(''), [])

  const openCart = useCallback(() => setIsOpen(true), [])
  const closeCart = useCallback(() => setIsOpen(false), [])

  const value = useMemo(
    () => ({
      items,
      totals,
      promoCode,
      isOpen,
      justAdded,
      toast,
      addItem,
      addItems,
      setQty,
      removeItem,
      clearCart,
      applyPromo,
      removePromo,
      openCart,
      closeCart,
    }),
    [
      items,
      totals,
      promoCode,
      isOpen,
      justAdded,
      toast,
      addItem,
      addItems,
      setQty,
      removeItem,
      clearCart,
      applyPromo,
      removePromo,
      openCart,
      closeCart,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
