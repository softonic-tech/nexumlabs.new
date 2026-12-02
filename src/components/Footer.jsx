import { Link } from 'react-router-dom'
import { BUSINESS_EMAIL, whatsappHref, WHATSAPP_DISPLAY } from '../lib/brand'
import { useT } from '../i18n/LocaleContext'
import FooterPaymentBanner from './FooterPaymentBanner'

const logo = '/assets/logo.png'

export default function Footer() {
  const t = useT()

  return (
    <footer className="footer footer-vx footer-vx--nexum section-wrap">
      <div className="footer-grid">
        <div className="footer-brand-block">
          <Link className="brand brand--nexum footer-brand" to="/" aria-label={t('common.brand')}>
            <span className="brand-emblem" aria-hidden="true">
              <img src={logo} width="440" height="80" alt={t('common.brand')} />
            </span>
          </Link>
          <p>{t('footer.blurb')}</p>
        </div>
        <div>
          <h4>{t('footer.shopHeading')}</h4>
          <Link to="/shop">{t('footer.products')}</Link>
          <Link to="/bundles">{t('footer.buildStack')}</Link>
          <Link to="/">{t('footer.newArrivals')}</Link>
          <Link to="/">{t('footer.bestSellers')}</Link>
        </div>
        <div>
          <h4>{t('footer.supportHeading')}</h4>
          <Link to="/contact">{t('footer.contact')}</Link>
          <a href={whatsappHref()} target="_blank" rel="noopener noreferrer">
            WhatsApp {WHATSAPP_DISPLAY}
          </a>
          <a href={`mailto:${BUSINESS_EMAIL}`}>{BUSINESS_EMAIL}</a>
          <Link to="/faq">{t('footer.faq')}</Link>
          <Link to="/calculator">{t('footer.calculator')}</Link>
          <Link to="/shipping">{t('footer.shipping')}</Link>
          <Link to="/returns">{t('footer.returns')}</Link>
        </div>
        <div>
          <h4>{t('footer.infoHeading')}</h4>
          <Link to="/privacy">{t('footer.privacy')}</Link>
          <Link to="/terms">{t('footer.terms')}</Link>
          <Link to="/lab-standards">{t('footer.researchOnly')}</Link>
        </div>
      </div>
      <FooterPaymentBanner />
      <p className="footer-deliver-to">{t('footer.deliverTo')}</p>
      <div className="footer-bottom">
        <span>{t('footer.rights')} — {t('footer.disclaimer')}</span>
      </div>
    </footer>
  )
}