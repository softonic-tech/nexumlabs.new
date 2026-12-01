import { useEffect, useId, useRef, useState } from 'react'
import { LOCALES, getLocaleDisplay } from '../i18n/locales'
import { useLocale } from '../i18n/LocaleContext'

/** Mobile nav drawer — 2×2 flag tiles (en, es, fr, nl). */
export function MobileDrawerLanguageGrid() {
  const { locale, setLocale, t } = useLocale()

  return (
    <div className="mobile-drawer-lang" role="group" aria-label={t('common.switchLanguage')}>
      <div className="mobile-drawer-lang__grid">
        {LOCALES.map((code) => {
          const item = getLocaleDisplay(code)
          const active = code === locale
          return (
            <button
              key={code}
              type="button"
              className={`mobile-drawer-lang__tile${active ? ' is-active' : ''}`}
              aria-label={t(`common.languages.${code}`)}
              aria-pressed={active}
              onClick={() => setLocale(code)}
            >
              <span className="mobile-drawer-lang__flag" aria-hidden="true">
                {item.flag}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale()
  const [open, setOpen] = useState(false)
  const listId = useId()
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const active = getLocaleDisplay(locale)

  return (
    <div className={`header-lang${open ? ' is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="icon-button header-lang-toggle"
        aria-label={`${t('common.switchLanguage')}: ${t(`common.languages.${locale}`)}`}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="header-lang-flag header-lang-toggle__flag" aria-hidden="true">
          {active.flag}
        </span>
      </button>
      {open && (
        <ul
          className="header-lang-menu"
          id={listId}
          role="listbox"
          aria-label={t('common.switchLanguage')}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {LOCALES.map((code) => {
            const item = getLocaleDisplay(code)
            return (
              <li key={code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={code === locale}
                  className={code === locale ? 'is-active' : undefined}
                  onClick={() => {
                    setLocale(code)
                    setOpen(false)
                  }}
                >
                  <span className="header-lang-flag" aria-hidden="true">
                    {item.flag}
                  </span>
                  <span className="header-lang-name">{t(`common.languages.${code}`)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}