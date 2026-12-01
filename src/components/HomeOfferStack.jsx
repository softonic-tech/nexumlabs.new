import PromoBanner from './PromoBanner'
import { useT } from '../i18n/LocaleContext'

const TRUST_ICONS = [
  (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M14 3v5h5M9 14h6" />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M3 7h11l4 4v5H3V7Z" />
      <path d="M14 11h4" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="16" cy="18" r="1.6" />
    </svg>
  ),
  (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  ),
]

export default function HomeOfferStack() {
  const t = useT()
  const items = t('home.trustBar')
  const list = Array.isArray(items) ? items : []

  return (
    <section className="home-offer-stack section-wrap" aria-labelledby="home-offer-trust">
      {list.length > 0 ? (
        <ul className="home-trust-bar" id="home-offer-trust">
          {list.map((label, index) => (
            <li key={label} className="home-trust-bar__item">
              <span className="home-trust-bar__icon">
                {TRUST_ICONS[index] ?? TRUST_ICONS[0]}
              </span>
              <span className="home-trust-bar__label">{label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <PromoBanner variant="home" className="promo-offer--home" />
    </section>
  )
}