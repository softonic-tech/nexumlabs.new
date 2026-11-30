import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useCatalogue } from '../context/CatalogueContext'
import { money, quantityVolumePercent, unitPriceWithVolume } from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'
import ProductImage from './ProductImage'

function VolumeProgress({ items, totals, t }) {
  const hasVolume = totals.appliedSource === 'volume' && totals.discount > 0
  if (!hasVolume) {
    return <p className="cart-tier-hint">{t('shop.volumeHint')}</p>
  }
  const linesWithTier = items.filter((item) => quantityVolumePercent(item.qty) > 0)
  return (
    <p className="cart-tier-hint is-active">
      <strong>{t('shop.volumeSavings')}</strong>
      {' — '}
      {money(totals.discount)}
      {linesWithTier.length > 1 ? ` · ${linesWithTier.length} ${t('shop.volumeLines')}` : ''}
    </p>
  )
}

export default function CartDrawer() {
  const t = useT()
  const cart = t('cart')
  const navigate = useNavigate()
  const { categoryLabels, findProduct, bacWaterId } = useCatalogue()
  const {
    items,
    totals,
    promoCode,
    isOpen,
    closeCart,
    setQty,
    removeItem,
    addItem,
    applyPromo,
    removePromo,
  } = useCart()

  const bacWater = bacWaterId ? findProduct(bacWaterId) : null

  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState('')

  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') closeCart()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, closeCart])

  useEffect(() => {
    if (!isOpen) setCodeError('')
  }, [isOpen])

  const onApplyPromo = (e) => {
    e.preventDefault()
    const result = applyPromo(codeInput)
    if (result.ok) {
      setCodeInput('')
      setCodeError('')
    } else {
      const errKey =
        result.error === 'volumeDiscountActive'
          ? cart.discount?.volumeDiscountActive
          : cart.discount?.generic ?? result.error
      setCodeError(errKey ?? result.error)
    }
  }

  const goToCheckout = () => {
    closeCart()
    navigate('/checkout')
  }

  return (
    <>
      <button
        className={`cart-backdrop${isOpen ? ' is-visible' : ''}`}
        type="button"
        aria-label={cart.close}
        tabIndex={isOpen ? 0 : -1}
        onClick={closeCart}
      />
      <aside
        className={`cart-drawer${isOpen ? ' is-open' : ''}`}
        aria-label={cart.heading}
        aria-hidden={!isOpen}
      >
        <header className="cart-head">
          <div>
            <span className="cart-eyebrow">{cart.heading}</span>
            <h2>
              {cart.heading} {totals.itemCount > 0 && <span>({totals.itemCount})</span>}
            </h2>
          </div>
          <button className="cart-close" type="button" aria-label={cart.close} onClick={closeCart}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        {items.length === 0 ? (
          <div className="cart-empty">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="M2 3h3l3 13h11l3-10H6" /><circle cx="9" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></svg>
            <p>{cart.empty}</p>
            <button className="cart-secondary" type="button" onClick={closeCart}>
              {cart.browse}
            </button>
          </div>
        ) : (
          <>
            <div className="cart-scroll">
              <ul className="cart-lines">
                {items.map((item) => (
                  <li className="cart-line" key={item.id}>
                    <div className="cart-line-media">
                      <ProductImage src={item.image} alt="" width="80" height="120" loading="lazy" />
                    </div>
                    <div className="cart-line-body">
                      <span className="cart-line-cat">{categoryLabels[item.category]}</span>
                      <strong>{item.compound}</strong>
                      <span className="cart-line-size">{item.size}</span>
                      <div className="cart-line-controls">
                        <div className="qty-stepper">
                          <button
                            type="button"
                            aria-label={cart.decrease}
                            disabled={item.qty <= 1}
                            onClick={() => setQty(item.id, item.qty - 1)}
                          >
                            −
                          </button>
                          <span aria-live="polite">{item.qty}</span>
                          <button
                            type="button"
                            aria-label={cart.increase}
                            onClick={() => setQty(item.id, item.qty + 1)}
                          >
                            +
                          </button>
                        </div>
                        <button className="cart-remove" type="button" onClick={() => removeItem(item.id)}>
                          {cart.remove}
                        </button>
                      </div>
                    </div>
                    <div className="cart-line-price">
                      {money(
                        promoCode
                          ? item.price * item.qty
                          : unitPriceWithVolume(item.price, item.qty) * item.qty,
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {bacWater &&
                items.some((item) => item.id !== bacWaterId) &&
                !items.some((item) => item.id === bacWaterId) && (
                  <div className="cart-upsell">
                    <p>{cart.browse}</p>
                    <button type="button" onClick={() => addItem(bacWaterId)}>
                      {t('common.addToCart')} {bacWater.name} · {money(bacWater.price)}
                    </button>
                  </div>
                )}
            </div>

            <div className="cart-foot">
              <VolumeProgress items={items} totals={totals} t={t} />

              {totals.freeShipping ? (
                <p className="cart-ship-hint is-active">{cart.freeShipping?.qualified}</p>
              ) : (
                <p className="cart-ship-hint">
                  {cart.freeShipping?.remaining?.replace('{amount}', money(totals.freeShippingRemaining))}
                </p>
              )}

              {promoCode ? (
                <div className="cart-promo-applied">
                  <span>
                    {cart.discount?.applied?.replace('{code}', promoCode)}
                  </span>
                  <button type="button" onClick={removePromo}>
                    {cart.discount?.remove}
                  </button>
                </div>
              ) : (
                <form className="cart-promo" onSubmit={onApplyPromo}>
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder={cart.discount?.placeholder}
                    aria-label={cart.discount?.label}
                  />
                  <button type="submit">{cart.discount?.apply}</button>
                </form>
              )}
              {codeError && <p className="cart-error">{codeError}</p>}

              <dl className="cart-totals">
                <div>
                  <dt>{cart.total}</dt>
                  <dd>{money(totals.subtotal)}</dd>
                </div>
                {totals.discount > 0 && (
                  <div className="is-discount">
                    <dt>{totals.discountPercent}%</dt>
                    <dd>−{money(totals.discount)}</dd>
                  </div>
                )}
                <div>
                  <dt>{t('checkout.form.shipping')}</dt>
                  <dd>{totals.shippingFee === 0 ? t('checkout.form.shippingFree') : money(totals.shippingFee)}</dd>
                </div>
                <div className="cart-grand">
                  <dt>{cart.total}</dt>
                  <dd>{money(totals.total)}</dd>
                </div>
              </dl>

              <button className="cart-checkout" type="button" onClick={goToCheckout}>
                {cart.checkout} · {money(totals.total)}
              </button>
              <p className="cart-note">{cart.secureNote}</p>
            </div>
          </>
        )}
      </aside>
    </>
  )
}