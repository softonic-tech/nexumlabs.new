import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { bogoFreeQtyForItem } from '../lib/black-month'
import { money, unitPriceWithVolume } from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'
import ProductImage from './ProductImage'
import CartDrawerProgress from './CartDrawerProgress'
import { trackViewCart } from '../lib/data-layer'

export default function CartDrawer() {
  const t = useT()
  const cart = t('cart')
  const navigate = useNavigate()
  const {
    items,
    totals,
    promoCode,
    isOpen,
    closeCart,
    setQty,
    removeItem,
    applyPromo,
    removePromo,
  } = useCart()

  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState('')
  const wasOpenRef = useRef(false)

  const promoStrip = t('shop.promoBlackMonth')
  const showPromoStrip =
    typeof promoStrip === 'string' && promoStrip.trim().length > 0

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

  useEffect(() => {
    if (isOpen && !wasOpenRef.current && items.length) {
      trackViewCart(items, { ...totals, promoCode })
    }
    wasOpenRef.current = isOpen
  }, [isOpen, items, totals, promoCode])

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

  const lineTotal = (item) =>
    money(
      promoCode ? item.price * item.qty : unitPriceWithVolume(item.price, item.qty) * item.qty,
    )

  const freeCount = items.reduce((sum, item) => sum + bogoFreeQtyForItem(item, item.qty), 0)
  const displayCount = totals.itemCount + freeCount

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
        className={`cart-drawer cart-drawer--nexum${isOpen ? ' is-open' : ''}`}
        aria-label={cart.heading}
        aria-hidden={!isOpen}
      >
        <header className="cart-drawer__header">
          <h2 className="cart-drawer__title">
            {cart.yourCart}
            {displayCount > 0 ? (
              <span className="cart-drawer__badge" aria-label={String(displayCount)}>
                {displayCount}
              </span>
            ) : null}
          </h2>
          <button
            className="cart-close cart-drawer__close"
            type="button"
            aria-label={cart.close}
            onClick={closeCart}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        {items.length === 0 ? (
          <div className="cart-empty">
            <svg
              viewBox="0 0 24 24"
              width="40"
              height="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              aria-hidden="true"
            >
              <path d="M2 3h3l3 13h11l3-10H6" />
              <circle cx="9" cy="21" r="1" />
              <circle cx="18" cy="21" r="1" />
            </svg>
            <p>{cart.empty}</p>
            <button className="cart-secondary" type="button" onClick={closeCart}>
              {cart.browse}
            </button>
          </div>
        ) : (
          <>
            <div className="cart-scroll cart-drawer__scroll">
              {showPromoStrip ? (
                <p className="cart-drawer__promo" role="note">
                  <span className="cart-drawer__promo-gift" aria-hidden="true">
                    🎁
                  </span>
                  {cart.promoBlackMonth ?? promoStrip}
                </p>
              ) : null}

              <CartDrawerProgress totals={totals} />

              <ul className="cart-drawer__lines">
                {items.map((item) => {
                  const freeQty = bogoFreeQtyForItem(item, item.qty)
                  return (
                    <li key={item.id} className="cart-drawer__line-group">
                      <article className="cart-drawer-card">
                        <button
                          type="button"
                          className="cart-drawer-card__remove"
                          aria-label={cart.remove}
                          onClick={() => removeItem(item.id)}
                        >
                          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                            <path
                              d="M6 6l12 12M18 6 6 18"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                            />
                          </svg>
                        </button>
                        <div className="cart-drawer-card__media">
                          <ProductImage
                            src={item.image}
                            alt=""
                            width="80"
                            height="110"
                            loading="lazy"
                          />
                        </div>
                        <div className="cart-drawer-card__body">
                          <strong className="cart-drawer-card__name">{item.compound}</strong>
                          <span className="cart-drawer-card__size">{item.size}</span>
                          <div className="qty-stepper cart-drawer-card__qty">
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
                        </div>
                        <div className="cart-drawer-card__price">{lineTotal(item)}</div>
                      </article>
                      {freeQty > 0 ? (
                        <article className="cart-drawer-card cart-drawer-card--free">
                          <div className="cart-drawer-card__media">
                            <ProductImage
                              src={item.image}
                              alt=""
                              width="80"
                              height="110"
                              loading="lazy"
                            />
                          </div>
                          <div className="cart-drawer-card__body">
                            <strong className="cart-drawer-card__name">{item.compound}</strong>
                            <span className="cart-drawer-card__size">{item.size}</span>
                            <span className="cart-drawer-card__free-qty">×{freeQty}</span>
                          </div>
                          <div className="cart-drawer-card__price">{cart.free}</div>
                        </article>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>

            <footer className="cart-foot cart-drawer__footer">

              <details className="cart-drawer__promo-details">
                <summary>{cart.discount?.label}</summary>
                {promoCode ? (
                  <div className="cart-promo-applied">
                    <span>{cart.discount?.applied?.replace('{code}', promoCode)}</span>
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
                {codeError ? <p className="cart-error">{codeError}</p> : null}
              </details>

              <div className="cart-drawer__subtotal">
                <span>{cart.subtotal}</span>
                <strong>{money(totals.goods)}</strong>
              </div>

              <button className="cart-checkout cart-drawer__checkout" type="button" onClick={goToCheckout}>
                <span>{cart.checkoutShort}</span>
                <strong>{money(totals.total)}</strong>
              </button>
              <p className="cart-note cart-drawer__note">{cart.shippingTaxNote}</p>
            </footer>
          </>
        )}
      </aside>
    </>
  )
}