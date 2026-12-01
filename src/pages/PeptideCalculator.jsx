import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'
import PeptideCalculatorWidget from '../components/PeptideCalculatorWidget'
import ReconstitutionGuide from '../components/ReconstitutionGuide'

export default function PeptideCalculator() {
  const t = useT()
  const ts = (key, fallback) => tDefault(t, `calculator.${key}`, fallback)

  useDocumentMeta({
    title: `${ts('metaTitle', 'Peptide reconstitution calculator')} — ${t('common.brand')}`,
    description: ts('metaDescription', 'Plan dilution volumes and concentrations for lyophilised research peptides.'),
    bodyClass: 'page-content page-calculator',
  })

  return (
    <>
      <a href="#calculator-tool" className="skip">
        {ts('skip', 'Skip to calculator')}
      </a>
      <main id="calculator-tool" className="calculator-page section-wrap">
        <nav className="calculator-page__crumb" aria-label="Breadcrumb">
          <Link to="/">{t('shop.breadcrumbHome')}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{ts('title', 'Reconstitution calculator')}</span>
        </nav>
        <PeptideCalculatorWidget idPrefix="calc-page" showHeader />
        <ReconstitutionGuide />
        <p className="calculator-page__footer-note">
          {ts('footerNote', 'Pair with')}{' '}
          <Link to="/products/bac-water">{ts('bacLink', 'bacteriostatic water')}</Link>
          {ts('footerNoteAfter', ' and always cross-check with your laboratory protocol and published COA.')}
        </p>
      </main>
    </>
  )
}