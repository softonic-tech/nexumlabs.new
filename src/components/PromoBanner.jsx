import { useT } from '../i18n/LocaleContext'
import { useRestartingCountdown } from '../hooks/useRestartingCountdown'

const COUNTDOWN_DURATION_MS = 48 * 60 * 60 * 1000 // 48h — restarts automatically on expiry

function CountdownDigits({ countdown }) {
  return (
    <span className="promo-offer__countdown" role="timer" aria-live="off">
      <span className="promo-offer__countdown-segment">{countdown.hh}</span>
      <span className="promo-offer__countdown-sep">:</span>
      <span className="promo-offer__countdown-segment">{countdown.mm}</span>
      <span className="promo-offer__countdown-sep">:</span>
      <span className="promo-offer__countdown-segment">{countdown.ss}</span>
    </span>
  )
}

/** Site promo — light 2×1 band on shop home; compact strip on PDP. Both carry
 *  the same looping 48h countdown so every 2×1 placement stays in sync. */
export default function PromoBanner({ className = '', variant = 'compact' }) {
  const t = useT()
  const countdown = useRestartingCountdown(COUNTDOWN_DURATION_MS)
  const countdownLabel = t('shop.promoCountdownLabel')

  if (variant === 'home') {
    const copy = t('shop.promoBlackMonthHome')
    if (!copy || typeof copy !== 'object' || copy.enabled === false) return null

    return (
      <article
        className={`promo-offer promo-offer--banner${className ? ` ${className}` : ''}`}
        aria-labelledby="promo-offer-title"
      >
        <div className="promo-offer__inner">
          <div className="promo-offer__top">
            <header className="promo-offer__copy">
              <span className="promo-offer__pill">{copy.limitedOffer}</span>
              <h2 id="promo-offer-title" className="promo-offer__title">
                {copy.headline}
              </h2>
              <p className="promo-offer__sub">{copy.subtitle}</p>
            </header>

            <div className="promo-offer__ratio" aria-hidden="true">
              <span className="promo-offer__ratio-text">{copy.ratio}</span>
            </div>
          </div>

          <div className="promo-offer__cta">
            <a className="promo-offer__button" href="#catalogue">
              {copy.cta}
            </a>
            <p className="promo-offer__until">
              <span className="promo-offer__countdown-label">{countdownLabel}</span>
              <CountdownDigits countdown={countdown} />
            </p>
          </div>
        </div>
      </article>
    )
  }

  const message = t('shop.promoBlackMonth')
  if (typeof message !== 'string' || !message.trim()) return null

  return (
    <div className={`promo-black-month${className ? ` ${className}` : ''}`} role="note">
      <span className="promo-black-month__text">{message}</span>
      <span className="promo-black-month__countdown">
        <span className="promo-offer__countdown-label">{countdownLabel}</span>
        <CountdownDigits countdown={countdown} />
      </span>
    </div>
  )
}