import { useEffect, useId, useRef, useState } from 'react'
import { LOCALES } from '../i18n/locales'
import { useLocale } from '../i18n/LocaleContext'

const LOCALE_LABELS = {
  en: 'EN',
  es: 'ES',
  fr: 'FR',
  nl: 'NL',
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
        <span className="header-lang-code" aria-hidden="true">
          {LOCALE_LABELS[locale]}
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
          {LOCALES.map((code) => (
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
                {t(`common.languages.${code}`)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}