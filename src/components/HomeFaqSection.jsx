import { Link } from 'react-router-dom'
import { useT } from '../i18n/LocaleContext'
import FaqAccordionList from './FaqAccordionList'
import { useFaqByScope } from '../hooks/useFaqEntries'
import { FAQ_SCOPES } from '../lib/storefront-api'

const HOME_PREVIEW_LIMIT = 5

export default function HomeFaqSection() {
  const t = useT()
  const faq = t('faq')
  const home = t('home')
  const { items, loading, error } = useFaqByScope(FAQ_SCOPES.home)
  const preview = items.slice(0, HOME_PREVIEW_LIMIT)

  if (!loading && !error && preview.length === 0) {
    return null
  }

  return (
    <section className="home-faq-band home-faq-band--compact section-wrap" id="faq" aria-labelledby="home-faq-title" data-testid="home-faq">
      <h2 id="home-faq-title" className="home-faq-band__title">
        {faq.title || 'FAQ'}
      </h2>

      <div className="subpage-body faq-register home-faq-band__list" aria-busy={loading}>
        {loading ? (
          <p className="faq-page-empty" role="status">
            {t('shop.loading')}
          </p>
        ) : null}
        {!loading && error ? (
          <p className="faq-page-empty" role="alert">
            {error}
          </p>
        ) : null}
        {!loading && !error && preview.length > 0 ? (
          <FaqAccordionList items={preview} variant="register" idPrefix="home-faq" />
        ) : null}
      </div>

      <p className="home-band__actions home-faq-band__actions">
        <Link className="button" to="/faq">
          {home.faqViewAll || 'View all questions'}
        </Link>
      </p>
    </section>
  )
}