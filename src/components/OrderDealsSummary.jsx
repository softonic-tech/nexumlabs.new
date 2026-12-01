import { useMemo } from 'react'
import {
  lineVolumeDiscount,
  money,
  quantityVolumePercent,
  QUANTITY_VOLUME_TIERS,
} from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'

/**
 * Active volume / promo savings and hints for the next tier (cart + checkout).
 */
export default function OrderDealsSummary({ items, totals, className = '' }) {
  const t = useT()
  const cart = t('cart')
  const deals = cart.deals || {}

  const promoLine =
    typeof cart.promoBlackMonth === 'string' && cart.promoBlackMonth.trim()
      ? cart.promoBlackMonth.trim()
      : ''

  const { active, hints } = useMemo(() => {
    const activeRows = []
    const hintRows = []
    for (const item of items || []) {
      if (item.bundleEligible === false) continue
      const pct = quantityVolumePercent(item.qty)
      if (pct > 0) {
        const save = lineVolumeDiscount(item)
        activeRows.push({
          id: item.id,
          label: `${item.compound} · ${item.size}`,
          pct,
          save,
        })
        continue
      }
      const nextTier = QUANTITY_VOLUME_TIERS.find((tier) => item.qty < tier.minQty)
      if (nextTier) {
        hintRows.push({
          id: item.id,
          label: item.compound,
          need: nextTier.minQty - item.qty,
          pct: nextTier.percent,
          minQty: nextTier.minQty,
        })
      }
    }
    return { active: activeRows, hints: hintRows }
  }, [items])

  const show =
    promoLine ||
    active.length > 0 ||
    hints.length > 0 ||
    totals?.discount > 0

  if (!show) return null

  return (
    <section
      className={`order-deals${className ? ` ${className}` : ''}`}
      aria-labelledby="order-deals-title"
    >
      <h3 id="order-deals-title" className="order-deals__title">
        {deals.heading || 'Deals on your order'}
      </h3>

      {promoLine ? (
        <p className="order-deals__promo" role="note">
          {promoLine}
        </p>
      ) : null}

      <ul className="order-deals__list">
        {totals?.discount > 0 && active.length === 0 ? (
          <li className="order-deals__row order-deals__row--active">
            <span className="order-deals__badge">{deals.appliedBadge || 'Applied'}</span>
            <span className="order-deals__copy">
              {totals.appliedSource === 'volume'
                ? t('shop.volumeSavings')
                : cart.discount?.label || deals.promoLabel}
              {totals.discountPercent ? ` (${totals.discountPercent}%)` : ''}
            </span>
            <strong className="order-deals__amount">−{money(totals.discount)}</strong>
          </li>
        ) : null}

        {active.map((row) => (
          <li key={row.id} className="order-deals__row order-deals__row--active">
            <span className="order-deals__badge">{deals.appliedBadge || 'Applied'}</span>
            <span className="order-deals__copy">
              {(deals.lineActive || '{label}: {pct}% extra off')
                .replace('{label}', row.label)
                .replace('{pct}', String(row.pct))
                .replace('{amount}', money(row.save))}
            </span>
            {row.save > 0 ? (
              <strong className="order-deals__amount">−{money(row.save)}</strong>
            ) : null}
          </li>
        ))}

        {hints.map((row) => (
          <li key={`hint-${row.id}`} className="order-deals__row order-deals__row--hint">
            <span className="order-deals__badge order-deals__badge--hint">
              {deals.hintBadge || 'Unlock'}
            </span>
            <span className="order-deals__copy">
              {(deals.lineHint || '{label}: buy {count} more for {pct}% off')
                .replace('{label}', row.label)
                .replace('{count}', String(row.need))
                .replace('{pct}', String(row.pct))
                .replace('{min}', String(row.minQty))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}