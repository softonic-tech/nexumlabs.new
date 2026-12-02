import { useMemo } from 'react'
import { useCatalogue } from '../context/CatalogueContext'
import { useT } from '../i18n/LocaleContext'
import { money } from '../lib/pricing'
import BacWaterUpsell from './BacWaterUpsell'

function isAlcoholWipes(p) {
  const blob = `${p.dbId || ''} ${p.slug || ''} ${p.compound || ''} ${p.name || ''}`.toLowerCase()
  return /alcohol|toallita|wipe|pad/.test(blob)
}

export default function PdpOrderUpsell({
  bacValue,
  onBacChange,
  wipesChecked,
  onWipesChange,
  mainProductId,
  titleId = 'bac-upsell-title',
  radioName = 'bac-water-upsell',
}) {
  const t = useT()
  const { products } = useCatalogue()
  const wipeProduct = useMemo(() => products.find(isAlcoholWipes), [products])
  const showBac = products.some(
    (p) => (p.dbId === 'bac-water' || p.slug === 'bac-water') && p.id !== mainProductId,
  )

  if (!showBac && !wipeProduct) return null

  return (
    <>
      {showBac ? (
        <BacWaterUpsell
          value={bacValue}
          onChange={onBacChange}
          products={products}
          excludeProductId={mainProductId}
          titleId={titleId}
          radioName={radioName}
        />
      ) : null}

      {wipeProduct ? (
        <label className="pdp-upsell__wipes">
          <input
            type="checkbox"
            checked={wipesChecked}
            onChange={(e) => onWipesChange(e.target.checked)}
          />
          <span className="pdp-upsell__wipes-copy">
            <span className="pdp-upsell__wipes-label">{t('shop.pdpAlcoholWipes')}</span>
            <span className="pdp-upsell__wipes-price">{money(wipeProduct.price)}</span>
          </span>
        </label>
      ) : null}
    </>
  )
}

export { defaultBacSelection } from '../lib/bac-water-upsell'

export function findWipeProduct(products) {
  return products.find(isAlcoholWipes) || null
}