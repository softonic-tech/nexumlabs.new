import { useState } from 'react'
import { HiOutlineChevronDown } from 'react-icons/hi'

/**
 * @param {{ items: Array<{ question: string, answer: string }>, variant?: 'register' | 'page', idPrefix?: string }} props
 */
export default function FaqAccordionList({ items, variant = 'register', idPrefix = 'faq' }) {
  const [openKey, setOpenKey] = useState(null)

  if (!items?.length) return null

  if (variant === 'page') {
    return (
      <ul className="faq-list">
        {items.map((item, index) => {
          const key = `${item.question}-${index}`
          const isOpen = openKey === key
          const panelId = `${idPrefix}-a-${index}`
          return (
            <li key={key} className={isOpen ? 'is-open' : undefined}>
              <button
                type="button"
                className="faq-q"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenKey((prev) => (prev === key ? null : key))}
              >
                <span>{item.question}</span>
                <HiOutlineChevronDown size={18} aria-hidden className="faq-q__icon" />
              </button>
              <div id={panelId} className="faq-a" hidden={!isOpen}>
                <p>{item.answer}</p>
              </div>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <ul className="faq-list faq-list--register">
      {items.map((item, index) => {
        const key = `${item.question}-${index}`
        const isOpen = openKey === key
        const panelId = `${idPrefix}-answer-${index}`
        return (
          <li key={key}>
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
          </li>
        )
      })}
    </ul>
  )
}