import { useMemo } from 'react'
import { useCart } from '../context/CartContext'
import { useCatalogue } from '../context/CatalogueContext'
import { isSimpleProduct } from '../lib/catalogue-kinds'
import { groupMinUnitPrice, pickRecommendedGroups } from '../lib/recommended-products'
import {
  money,
  quantityVolumePercent,
  unitPriceWithVolume,
} from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'
import ProductImage from './ProductImage'

export default function CartDrawerSuggestion({ className = '' }) {
  const t = useT()
  const cart = t('cart')
  const { items, addItem } = useCart()
  const { products, groupProducts } = useCatalogue()

  const suggestion = useMemo(() => {
    if (!items.length) return null
    const inCart = new Set(items.map((i) => i.id))
    const inCartFamilies = new Set(items.map((i) => i.dbId || i.slug))
    const simple = products.filter(isSimpleProduct)
    const groups = groupProducts(simple)
    const anchor = items[0]
    const picks = pickRecommendedGroups(
      groups,
      { slug: anchor.dbId || anchor.slug, category: anchor.category },
      8,
    )
    const group = picks.find((g) => {
      const key = g.dbId || g.slug
      if (!key || inCartFamilies.has(key)) return false
      const variant = g.variants?.find((v) => v.image) || g.variants?.[0]
      return variant && !inCart.has(variant.id)
    })
    if (!group) return null
    const variant = group.variants.find((v) => v.image) || group.variants[0]
    return { group, variant }
  }, [items, products, groupProducts])

  if (!suggestion) return null

  const { group, variant } = suggestion
  const listPrice = Number(variant.price) || groupMinUnitPrice(group)
  const tierQty = 3
  const saleUnit = unitPriceWithVolume(listPrice, tierQty)
  const save = Math.max(0, listPrice - saleUnit)

  const onAdd = () => {
    addItem(variant.id, 1)
  }

  return (
    <section
      className={`cart-suggest${className ? ` ${className}` : ''}`}
      aria-labelledby="cart-suggest-title"
    >
      <h3 id="cart-suggest-title" className="cart-suggest__title">
        {cart.suggestTitle}
      </h3>
      <article className="cart-suggest__card">
        <div className="cart-suggest__media">
          <ProductImage
            src={variant.image || group.image}
            alt=""
            width="72"
            height="96"
            loading="lazy"
          />
        </div>
        <div className="cart-suggest__copy">
          <strong>{group.compound}</strong>
          <span>{variant.size || variant.strength}</span>
          <div className="cart-suggest__prices">
            {save > 0 ? (
              <span className="cart-suggest__was" aria-hidden="true">
                {money(listPrice)}
              </span>
            ) : null}
            <span className="cart-suggest__now">{money(saleUnit)}</span>
            {save > 0 ? (
              <span className="cart-suggest__save">
                {cart.suggestSave
                  ?.replace('{pct}', String(quantityVolumePercent(tierQty)))
                  ?.replace('{amount}', money(save))}
              </span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          className="cart-suggest__add"
          aria-label={`${t('shop.add')} ${group.compound}`}
          onClick={onAdd}
        >
          +
        </button>
      </article>
    </section>
  )
}