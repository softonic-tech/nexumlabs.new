import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useT } from '../i18n/LocaleContext'
import ContentPage from '../components/ContentPage'

export default function About() {
  const t = useT()
  const about = t('about')

  useDocumentMeta({
    title: about.meta?.title ?? about.heading,
    description: about.meta?.description ?? about.intro,
    bodyClass: 'page-content',
  })

  return (
    <ContentPage eyebrow={about.eyebrow} title={about.heading} lead={about.intro}>
      <div className="content-grid">
        <article>
          <h3>{about.missionHeading}</h3>
          <p>{about.mission}</p>
        </article>
        <article>
          <h3>{about.whereHeading}</h3>
          <p>{about.where}</p>
        </article>
        <article>
          <h3>{about.notHeading}</h3>
          <p>{about.not}</p>
        </article>
      </div>
      <p>
        {about.ctaBefore}
        <Link to="/coa">{about.ctaCoa}</Link>
        {about.ctaMiddle}
        <Link to="/faq">{t('faq.title')}</Link>
        {about.ctaAfter}
        <Link to="/contact">{about.ctaContact}</Link>
        {about.ctaEnd}
      </p>
    </ContentPage>
  )
}