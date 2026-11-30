import { Link } from 'react-router-dom'
import { useT } from '../i18n/LocaleContext'

export default function HomeFaqSection() {
  const t = useT()
  const faq = t('faq')
  const home = t('home')
  const items = Array.isArray(faq.items) ? faq.items : []

  const topicMeta =
    items.length > 0 && faq.topicMeta ? t('faq.topicMeta', { count: items.length }) : null

  return (
    <section className="home-faq-band" id="faq" aria-labelledby="home-faq-title" data-testid="home-faq">
      <header className="subpage-head subpage-head--section section-wrap">
        <p className="subpage-head__eyebrow">{faq.eyebrow}</p>
        <h2 id="home-faq-title" className="subpage-head__title">
          {faq.title}
        </h2>
        {faq.description ? <p className="subpage-head__lead">{faq.description}</p> : null}
        {topicMeta ? <p className="subpage-head__meta">{topicMeta}</p> : null}
        <p className="home-band__actions">
          <Link className="button" to="/faq">
            {home.faqViewAll || faq.title}
          </Link>
        </p>
      </header>

      <section className="subpage-body faq-register section-wrap" aria-labelledby="home-faq-title">
        {items.length === 0 ? (
          <p className="faq-page-empty">{faq.empty}</p>
        ) : (
          <ul className="faq-list faq-list--register">
            {items.map((item) => (
              <li key={item.question}>
                <details className="faq-register-card">
                  <summary className="faq-register-card__question">{item.question}</summary>
                  <p className="faq-register-card__answer">{item.answer}</p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}