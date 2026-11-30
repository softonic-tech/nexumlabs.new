import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HiOutlineChevronDown } from 'react-icons/hi'
import { useT } from '../i18n/LocaleContext'
import Reveal from './motion/Reveal'
import { Stagger, StaggerItem } from './motion/Stagger'

export default function HomeFaqSection() {
  const t = useT()
  const faq = t('faq')
  const home = t('home')
  const items = Array.isArray(faq.items) ? faq.items : []
  const preview = items.slice(0, 5)
  const [openKey, setOpenKey] = useState(null)

  return (
    <section className="home-faq-band" id="faq" aria-labelledby="home-faq-title" data-testid="home-faq">
      <Reveal as="header" className="subpage-head subpage-head--section section-wrap">
        <p className="subpage-head__eyebrow">{faq.eyebrow}</p>
        <h2 id="home-faq-title" className="subpage-head__title">
          FAQ
        </h2>
        <p className="subpage-head__lead">
          Shipping, testing, certificates, and orders — answered in plain language.
        </p>
        <p className="home-band__actions">
          <Link className="button" to="/faq">
            {home.faqViewAll || 'View all questions'}
          </Link>
        </p>
      </Reveal>

      <section className="subpage-body faq-register section-wrap" aria-labelledby="home-faq-title">
        {preview.length === 0 ? (
          <p className="faq-page-empty">{faq.empty}</p>
        ) : (
          <Stagger as="ul" className="faq-list faq-list--register">
            {preview.map((item, index) => {
              const key = item.question
              const isOpen = openKey === key
              const panelId = `home-faq-answer-${index}`
              return (
                <StaggerItem as="li" key={key}>
                  <div className={`faq-register-card${isOpen ? ' is-open' : ''}`}>
                    <button
                      type="button"
                      className="faq-register-card__question"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenKey((prev) => (prev === key ? null : key))}
                    >
                      <span className="faq-register-card__text">{item.question}</span>
                      <span className="faq-register-card__toggle" aria-hidden="true">
                        <HiOutlineChevronDown
                          size={18}
                          className={`faq-register-card__chevron${isOpen ? ' is-open' : ''}`}
                        />
                      </span>
                    </button>
                    <div
                      id={panelId}
                      className={`faq-register-card__panel${isOpen ? ' is-open' : ''}`}
                      role="region"
                    >
                      <div className="faq-register-card__panel-inner">
                        <p className="faq-register-card__answer">{item.answer}</p>
                      </div>
                    </div>
                  </div>
                </StaggerItem>
              )
            })}
          </Stagger>
        )}
      </section>
    </section>
  )
}
