import { useT } from '../i18n/LocaleContext'
import { money, quantityVolumePercent, unitPriceWithVolume } from '../lib/pricing'

export function VolumeQuickAdd({
  productId,
  findProduct,
  addItem,
  openCart,
  className = '',
  layout = 'bar',
}) {
  const t = useT()

  const addQty = (qty) => {
    if (!findProduct(productId)) return
    addItem(productId, qty)
    openCart?.()
  }

  if (layout === 'bar') {
    return (
      <div
        className={`pc-volume-bar${className ? ` ${className}` : ''}`}
        role="group"
        aria-label={t('shop.volumeOfferLabel')}
      >
        <button type="button" className="pc-volume-bar__btn" onClick={() => addQty(2)}>
          <span>{t('shop.volumeBar2Units')}</span>{' '}
          <strong>{t('shop.volumeBar2Save')}</strong>
        </button>
        <span className="pc-volume-bar__sep" aria-hidden="true" />
        <button type="button" className="pc-volume-bar__btn" onClick={() => addQty(3)}>
          <span>{t('shop.volumeBar3Units')}</span>{' '}
          <strong>{t('shop.volumeBar3Save')}</strong>
        </button>
      </div>
    )
  }

  return (
    <div
      className={`pc-volume-actions${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={t('shop.volumeOfferLabel')}
    >
      <button type="button" className="pc-volume-btn" onClick={() => addQty(2)}>
        {t('shop.volumeAdd2')}
      </button>
      <button type="button" className="pc-volume-btn" onClick={() => addQty(3)}>
        {t('shop.volumeAdd3')}
      </button>
    </div>
  )
}

export function VolumeAwarePrice({ unitPrice, qty, className = '' }) {
  const pct = quantityVolumePercent(qty)
  const lineTotal = unitPriceWithVolume(unitPrice, qty) * (Number(qty) || 1)
  if (!pct) {
    return <span className={`pc-amount${className ? ` ${className}` : ''}`}>{money(unitPrice)}</span>
  }
  return (
    <span className={`pc-price-volume${className ? ` ${className}` : ''}`}>
      <span className="pc-amount">{money(lineTotal)}</span>
      <span className="pc-amount-was" aria-hidden="true">
        {money(unitPrice * qty)}
      </span>
      <span className="pc-volume-tag">−{pct}%</span>
    </span>
  )
}