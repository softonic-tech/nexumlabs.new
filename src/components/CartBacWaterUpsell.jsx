import { useEffect, useMemo, useState } from 'react'
import { useCart } from '../context/CartContext'
import { useCatalogue } from '../context/CatalogueContext'
import BacWaterUpsell from './BacWaterUpsell'
import { bacProductIds, defaultBacSelection, getBacWaterOptions } from '../lib/bac-water-upsell'

export default function CartBacWaterUpsell({
  showHeading = true,
  className = '',
  radioName = 'bac-water-cart',
}) {
  const { items, addItem, removeItem } = useCart()
  const { products } = useCatalogue()
  const [declined, setDeclined] = useState(false)

  const bacIds = useMemo(() => bacProductIds(products), [products])
  const options = useMemo(() => getBacWaterOptions(products), [products])
  const bacInCart = items.find((item) => bacIds.has(item.id))
  const hasResearchLine = items.some((item) => !bacIds.has(item.id))

  useEffect(() => {
    if (bacInCart) setDeclined(false)
  }, [bacInCart?.id])

  if (!options.length || !hasResearchLine || items.length === 0) return null

  const selectedId = bacInCart?.id ?? (declined ? 'none' : defaultBacSelection(products))

  const onChange = (next) => {
    for (const item of items) {
      if (bacIds.has(item.id)) removeItem(item.id)
    }
    if (next === 'none') {
      setDeclined(true)
      return
    }
    setDeclined(false)
    addItem(next, 1)
  }

  return (
    <BacWaterUpsell
      value={selectedId}
      onChange={onChange}
      products={products}
      showHeading={showHeading}
      className={className}
      radioName={radioName}
    />
  )
}