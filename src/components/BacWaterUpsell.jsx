import { useT } from '../i18n/LocaleContext'
import { getBacWaterOptions } from '../lib/bac-water-upsell'
import { money } from '../lib/pricing'

/**
 * Bacteriostatic water radio upsell (PDP, cart drawer, checkout).
 * @param {string} value — variant id or 'none'
 */
export default function BacWaterUpsell({
  value,
  onChange,
  products,
  excludeProductId = null,
  showHeading = true,
  className = '',
  radioName = 'bac-water-upsell',
  titleId = 'bac-upsell-title',
}) {
  const t = useT()
  const options = getBacWaterOptions(products, excludeProductId)

  if (!options.length) return null

  return (
    <section
      className={`bac-upsell pdp-upsell${className ? ` ${className}` : ''}`}
      aria-labelledby={showHeading ? titleId : undefined}
    >
      {showHeading ? (
        <div className="pdp-upsell__divider">
          <span id={titleId}>{t('shop.pdpCompleteOrder')}</span>
          <span className="pdp-upsell__opt">{t('shop.pdpCompleteOrderOptional')}</span>
        </div>
      ) : null}

      <fieldset className="pdp-upsell__card">
        <legend className="pdp-upsell__legend">{t('shop.pdpBacWaterTitle')}</legend>
        <div className="pdp-upsell__options" role="radiogroup" aria-label={t('shop.pdpBacWaterTitle')}>
          {options.map((variant) => (
            <label
              key={variant.id}
              className={`pdp-upsell__row${value === variant.id ? ' is-on' : ''}`}
            >
              <input
                type="radio"
                name={radioName}
                value={variant.id}
                checked={value === variant.id}
                onChange={() => onChange(variant.id)}
              />
              <span className="pdp-upsell__row-label">{variant.size || variant.strength}</span>
              <span className="pdp-upsell__row-price">{money(variant.price)}</span>
            </label>
          ))}
          <label className={`pdp-upsell__row pdp-upsell__row--plain${value === 'none' ? ' is-on' : ''}`}>
            <input
              type="radio"
              name={radioName}
              value="none"
              checked={value === 'none'}
              onChange={() => onChange('none')}
            />
            <span className="pdp-upsell__row-label">{t('shop.pdpBacNoThanks')}</span>
          </label>
        </div>
      </fieldset>
    </section>
  )
}