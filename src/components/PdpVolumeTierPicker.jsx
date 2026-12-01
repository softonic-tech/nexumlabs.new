import { useT } from '../i18n/LocaleContext'
import { money, quantityVolumePercent, unitPriceWithVolume } from '../lib/pricing'

const TIERS = [1, 2, 3]

function tierMeta(qty, t) {
  if (qty === 1) return t('shop.pdpUnits1')
  if (qty === 2) return t('shop.pdpUnits2')
  return t('shop.pdpUnits3')
}

export default function PdpVolumeTierPicker({ unitPrice, qty, onSelectQty }) {
  const t = useT()
  const base = Number(unitPrice) || 0

  return (
    <div className="pdp-volume-tiers" role="group" aria-label={t('shop.volumeOfferLabel')}>
      <div className="pdp-volume-tiers__head">
        <span className="pdp-volume-tiers__title">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
            <path
              d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
          </svg>
          {t('shop.pdpExtraDiscount')}
        </span>
        <span className="pdp-volume-tiers__hint">{t('shop.pdpExtraDiscountHint')}</span>
      </div>

      <ul className="pdp-volume-tiers__list">
        {TIERS.map((n) => {
          const pct = quantityVolumePercent(n)
          const unit = unitPriceWithVolume(base, n)
          const lineWas = base * n
          const lineNow = unit * n
          const selected = qty === n
          const isBest = n === 3

          return (
            <li key={n}>
              <button
                type="button"
                className={`pdp-volume-tiers__option${selected ? ' is-on' : ''}`}
                onClick={() => onSelectQty(n)}
                aria-pressed={selected}
              >
                {isBest ? (
                  <span className="pdp-volume-tiers__best">{t('shop.pdpBestPrice')}</span>
                ) : null}
                <span className="pdp-volume-tiers__glyph" aria-hidden="true">
                  {n}×
                </span>
                <span className="pdp-volume-tiers__copy">
                  <span className="pdp-volume-tiers__label">{tierMeta(n, t)}</span>
                  <span className="pdp-volume-tiers__unit">
                    {money(unit)} {t('shop.pdpPerUnit')}
                  </span>
                  {pct > 0 ? (
                    <span className="pdp-volume-tiers__save">
                      {t('shop.pdpExtraOff', { pct })}
                    </span>
                  ) : null}
                </span>
                <span className="pdp-volume-tiers__price">
                  {pct > 0 ? (
                    <span className="pdp-volume-tiers__was" aria-hidden="true">
                      {money(lineWas)}
                    </span>
                  ) : null}
                  <span className="pdp-volume-tiers__now">{money(lineNow)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}