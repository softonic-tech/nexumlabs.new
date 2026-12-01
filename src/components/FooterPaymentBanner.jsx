import { useT } from '../i18n/LocaleContext'

const MARKS = [
  { id: 'visa', label: 'Visa', src: '/assets/payments/visa.svg' },
  { id: 'mastercard', label: 'Mastercard', src: '/assets/payments/mastercard.svg' },
  { id: 'amex', label: 'American Express', src: '/assets/payments/americanexpress.svg' },
  { id: 'discover', label: 'Discover', src: '/assets/payments/discover.svg' },
]

export default function FooterPaymentBanner() {
  const t = useT()

  return (
    <div className="footer-payments">
      <p className="footer-payments__label">{t('footer.securePayments')}</p>
      <ul className="footer-payments__list" aria-label={t('footer.paymentMethodsAria')}>
        {MARKS.map(({ id, label, src }) => (
          <li key={id}>
            <span className="footer-payments__mark" title={label}>
              <img src={src} alt="" width={38} height={24} loading="lazy" decoding="async" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}