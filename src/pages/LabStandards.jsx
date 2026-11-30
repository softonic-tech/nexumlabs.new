import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import ContentPage from '../components/ContentPage'

export default function LabStandards() {
  const t = useT()
  const trust = t('trust')

  useDocumentMeta({
    title: `${t('common.nav.labStandards')} — ${t('common.brand')}`,
    description: trust.intro ?? t('footer.blurb'),
    bodyClass: 'page-content',
  })

  const pillars = Array.isArray(trust.pillars) ? trust.pillars : []

  return (
    <ContentPage
      eyebrow={trust.crumb ?? t('common.nav.labStandards')}
      title={trust.heading ?? t('home.trustLabel')}
      lead={trust.intro}
    >
      <div className="content-grid">
        {pillars.map((pillar) => (
          <article key={pillar.title}>
            <h3>{pillar.strong}</h3>
            <p>{pillar.rest}</p>
          </article>
        ))}
      </div>
      <p>
        <Link to="/coa">{t('coa.title')}</Link>
        {' · '}
        <Link to="/faq">{t('faq.title')}</Link>
      </p>
    </ContentPage>
  )
}