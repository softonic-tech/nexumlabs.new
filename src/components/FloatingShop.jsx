import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useT } from '../i18n/LocaleContext'

export default function FloatingShop() {
  const t = useT()
  const location = useLocation()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const sync = () => setVisible(window.scrollY > 8)
    sync()
    window.addEventListener('scroll', sync, { passive: true })
    return () => window.removeEventListener('scroll', sync)
  }, [location.pathname])

  return (
    <Link
      className={`floating-shop floating-shop--nexum${visible ? ' is-visible' : ''}`}
      to="/#catalogue"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M6 7h15l-1.5 9H8L6 7Zm0 0L5 3H2" />
        <circle cx="9" cy="20" r="1" />
        <circle cx="17" cy="20" r="1" />
      </svg>{' '}
      {t('floatingShop')}
    </Link>
  )
}