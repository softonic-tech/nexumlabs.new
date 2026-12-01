import {
  FREE_BAC_WATER_THRESHOLD,
  FREE_SHIPPING_THRESHOLD,
  money,
} from '../lib/pricing'
import { useT } from '../i18n/LocaleContext'

function RewardBar({ label, qualified, remaining, progress, qualifiedText }) {
  return (
    <div className={`cart-reward${qualified ? ' is-done' : ''}`}>
      <div className="cart-reward__head">
        <span className="cart-reward__label">{label}</span>
        <span className="cart-reward__meta">
          {qualified ? qualifiedText : remaining}
        </span>
      </div>
      <div className="cart-reward__track" aria-hidden="true">
        <span className="cart-reward__fill" style={{ width: `${progress}%` }} />
      </div>
    </div>
  )
}

export default function CartDrawerProgress({ totals }) {
  const t = useT()
  const cart = t('cart')
  const goods = Number(totals.goods) || 0

  const shipProgress = Math.min(
    100,
    Math.round((goods / FREE_SHIPPING_THRESHOLD) * 100),
  )
  const bacProgress = Math.min(
    100,
    Math.round((goods / FREE_BAC_WATER_THRESHOLD) * 100),
  )
  const bacQualified = goods >= FREE_BAC_WATER_THRESHOLD

  return (
    <div className="cart-rewards" aria-label={cart.progress?.label}>
      <RewardBar
        label={cart.progress?.freeShipping}
        qualified={totals.freeShipping}
        qualifiedText={cart.freeShipping?.qualified}
        remaining={cart.freeShipping?.remaining?.replace(
          '{amount}',
          money(totals.freeShippingRemaining),
        )}
        progress={totals.freeShipping ? 100 : shipProgress}
      />
      <RewardBar
        label={cart.progress?.freeBacWater}
        qualified={bacQualified}
        qualifiedText={cart.progress?.freeBacQualified}
        remaining={cart.progress?.freeBacRemaining?.replace(
          '{amount}',
          money(Math.max(0, FREE_BAC_WATER_THRESHOLD - goods)),
        )}
        progress={bacQualified ? 100 : bacProgress}
      />
    </div>
  )
}