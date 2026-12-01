import { Zap } from 'lucide-react'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'
import { money } from '../lib/pricing'
import {
  getStorefrontBundleTotal,
  getStorefrontBundleUnitPrice,
} from '../lib/product-card-map'

const BUNDLE_2_PCT = 5
const BUNDLE_3_PCT = 10

export default function PdpBundleSave({ unitPrice, disabled, onAddQty }) {
  const t = useT()
  const ts = (key, fallback) => tDefault(t, key, fallback)
  const price = Number(unitPrice) || 0
  if (!price) return null

  const tiers = [
    {
      q: 2,
      l: ts('shop.bundleBuy2', 'Buy 2'),
      pct: BUNDLE_2_PCT,
      u: getStorefrontBundleUnitPrice(price, false, 0, BUNDLE_2_PCT),
      t: getStorefrontBundleTotal(price, 2, false, 0, BUNDLE_2_PCT),
    },
    {
      q: 3,
      l: ts('shop.bundleBuy3', 'Buy 3'),
      pct: BUNDLE_3_PCT,
      u: getStorefrontBundleUnitPrice(price, false, 0, BUNDLE_3_PCT),
      t: getStorefrontBundleTotal(price, 3, false, 0, BUNDLE_3_PCT),
    },
  ]

  return (
    <section className="pdp-panel__bundle pc-bun" aria-labelledby="pdp-bundle-label">
      <div className="pc-bun-h" id="pdp-bundle-label">
        <Zap size={11} aria-hidden="true" />
        <span>{ts('shop.bundleSave', 'Bundle & save')}</span>
      </div>
      <div className="pc-bun-list">
        {tiers.map((tr) => {
          const sv = (price - tr.u) * tr.q
          return (
            <button
              type="button"
              key={tr.q}
              className="pc-bun-r"
              disabled={disabled}
              onClick={() => onAddQty?.(tr.q)}
            >
              <span className="pc-bun-q">{tr.q}x</span>
              <div className="pc-bun-m">
                <span className="pc-bun-l">{tr.l}</span>
                <span className="pc-bun-u">
                  {money(tr.u)} {t('shop.pdpPerUnit')}
                </span>
              </div>
              <div className="pc-bun-e">
                <span className="pc-bun-t">{money(tr.t)}</span>
                <span className="pc-bun-s">
                  {ts('shop.save', 'Save')} {money(sv)}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}