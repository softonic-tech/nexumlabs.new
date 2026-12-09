import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import LanguageSwitcher, { MobileDrawerLanguageGrid } from './LanguageSwitcher'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useT } from '../i18n/LocaleContext'
import { stripLocalePrefix } from '../i18n/locale-path'
import { useLocalePath } from '../i18n/useLocalePath'
import { bogoFreeQtyForItem } from '../lib/black-month'

const logo = '/assets/logo.png'

function navLinkClass(isActive) {
  return `nav-link${isActive ? ' is-active' : ''}`
}

export default function Header({ forceScrolled = false }) {
  const t = useT()
  const lp = useLocalePath()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { items, totals, openCart, justAdded } = useCart()
  const cartCount =
    totals.itemCount + items.reduce((sum, item) => sum + bogoFreeQtyForItem(item, item.qty), 0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [drawerShopOpen, setDrawerShopOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [scrolled, setScrolled] = useState(forceScrolled)
  const searchRef = useRef(null)
  const searchWrapRef = useRef(null)
  const headerRef = useRef(null)

  const SHOP_LINKS = useMemo(
    () => [
      { to: lp('/shop'), label: t('common.shopCategories.all'), className: 'all-products' },
      { to: lp('/#semax'), label: t('common.shopCategories.cognitive') },
      { to: lp('/#tirzepatide'), label: t('common.shopCategories.glp') },
      { to: lp('/#bac-water'), label: t('common.shopCategories.supplies') },
      { to: lp('/#mots-c'), label: t('common.shopCategories.longevity') },
      { to: lp('/#bpc-157'), label: t('common.shopCategories.recovery') },
      { to: lp('/bundles'), label: t('common.shopCategories.stacks') },
      { to: lp('/#ghk-cu'), label: t('common.shopCategories.skincare') },
    ],
    [t, lp],
  )

  const MAIN_LINKS = useMemo(
    () => [
      {
        to: lp('/shop'),
        label: t('common.nav.products'),
        isActive: ({ pathname }) => stripLocalePrefix(pathname) === '/shop',
      },
      { to: lp('/bundles'), label: t('common.nav.bundles') },
      { to: lp('/coa'), label: t('common.nav.certificates') },
      { to: lp('/calculator'), label: t('common.nav.calculator') },
      { to: lp('/faq'), label: t('common.nav.faq') },
      { to: lp('/blog'), label: t('common.nav.blog') },
      { to: lp('/contact'), label: t('common.nav.contact') },
    ],
    [t, lp],
  )

  useEffect(() => {
    setSearchOpen(false)
    setNavOpen(false)
    setDrawerShopOpen(false)
  }, [location.pathname, location.hash, location.search])

  useEffect(() => {
    document.body.classList.toggle('nav-open', navOpen)
    return () => document.body.classList.remove('nav-open')
  }, [navOpen])

  useEffect(() => {
    if (!navOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [navOpen])

  useEffect(() => {
    if (!searchOpen) return undefined
    searchRef.current?.focus()
    const onPointer = (event) => {
      if (!searchWrapRef.current?.contains(event.target)) setSearchOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setSearchOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [searchOpen])

  const runSearch = (event) => {
    event.preventDefault()
    const q = term.trim()
    const stripped = stripLocalePrefix(location.pathname)
    const path = stripped === '/shop' ? lp('/shop') : lp('/')
    setSearchOpen(false)
    navigate({
      pathname: path,
      search: q ? `?q=${encodeURIComponent(q)}` : '',
      hash: 'catalogue',
    })
  }

  useEffect(() => {
    if (forceScrolled) {
      setScrolled(true)
      return undefined
    }
    const sync = () => setScrolled(window.scrollY > 8)
    sync()
    window.addEventListener('scroll', sync, { passive: true })
    return () => window.removeEventListener('scroll', sync)
  }, [forceScrolled, location.pathname])

  useEffect(() => {
    const el = headerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined

    const syncHeaderHeight = () => {
      document.documentElement.style.setProperty('--vx-header-height', `${el.offsetHeight}px`)
    }
    syncHeaderHeight()
    const ro = new ResizeObserver(syncHeaderHeight)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const homeHref = lp('/')
  const accountTo = user ? lp('/account') : lp('/login')
  const accountLabel = user ? t('common.nav.myAccount') : t('common.nav.signIn')

  const closeNav = () => setNavOpen(false)

  const overHero =
    stripLocalePrefix(location.pathname) === '/' && !scrolled && !forceScrolled && !navOpen

  const headerClass = [
    'vx-header',
    'vx-header--premium',
    'vx-header--light',
    overHero ? 'is-over-hero' : '',
    scrolled || forceScrolled ? 'is-scrolled' : '',
    navOpen ? 'is-nav-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const drawerLinkClass = (isActive) =>
    `mobile-drawer-nav__link${isActive ? ' is-active' : ''}`

  const runDrawerSearch = (event) => {
    runSearch(event)
    closeNav()
  }

  const desktopLinks = MAIN_LINKS.filter(
    (item) => item.to !== '/calculator' && item.to !== '/blog',
  )

  const primaryNav = (
    <>
      <NavLink
        to={homeHref}
        end
        className={() =>
          navLinkClass(stripLocalePrefix(location.pathname) === '/' && location.hash !== '#catalogue')
        }
      >
        {t('common.nav.home')}
      </NavLink>
      {desktopLinks.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            navLinkClass(item.isActive ? item.isActive(location) : isActive)
          }
        >
          {item.label}
        </NavLink>
      ))}
    </>
  )

  return (
    <header className={headerClass} ref={headerRef}>
      <div className="vx-header__shell">
        <div className="vx-header__inner">
          <Link className="brand brand--nexum" to={homeHref} aria-label={t('common.brand')}>
            <span className="brand-emblem" aria-hidden="true">
              <img src={logo} width="440" height="80" alt="" />
            </span>
          </Link>

          <nav className="desktop-nav" aria-label={t('common.nav.primaryNav')}>
            {primaryNav}
          </nav>

          <div className="header-tools vx-header__tools" aria-label={t('common.cart')}>
            <LanguageSwitcher />
            <div
              className={`header-search header-search--desktop${searchOpen ? ' is-open' : ''}`}
              ref={searchWrapRef}
            >
              <button
                className="icon-button"
                type="button"
                aria-label={t('common.search.label')}
                aria-expanded={searchOpen}
                aria-controls="header-search-panel"
                title={t('common.search.label')}
                onClick={() => setSearchOpen((value) => !value)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></svg>
              </button>
              <form id="header-search-panel" className="header-search-panel" role="search" hidden={!searchOpen} onSubmit={runSearch}>
                <input
                  ref={searchRef}
                  type="search"
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                  placeholder={t('common.search.placeholder')}
                  aria-label={t('common.search.label')}
                  autoComplete="off"
                />
                <button type="submit">{t('common.search.submit')}</button>
              </form>
            </div>
            <Link
              className="icon-button"
              to={accountTo}
              aria-label={accountLabel}
              title={accountLabel}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="7" r="4" /><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" /></svg>
            </Link>
            <button
              className={`icon-button cart-button${justAdded ? ' is-bumped' : ''}`}
              type="button"
              aria-label={`${t('common.cart')} — ${cartCount}`}
              title={t('common.cart')}
              onClick={openCart}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3h3l3 13h11l3-10H6" /><circle cx="9" cy="21" r="1" /><circle cx="18" cy="21" r="1" /></svg>
              {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
            </button>
            <button
              className="icon-button menu-toggle"
              type="button"
              aria-label={navOpen ? t('common.closeMenu') : t('common.nav.menu')}
              aria-expanded={navOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setNavOpen((value) => !value)}
            >
              {navOpen ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="nav-backdrop"
        aria-label={t('common.closeMenu')}
        tabIndex={navOpen ? 0 : -1}
        onClick={closeNav}
      />

      <aside
        id="mobile-nav-drawer"
        className="nav-drawer mobile-nav-drawer"
        aria-hidden={!navOpen}
        aria-label={t('common.nav.primaryNav')}
      >
        <div className="drawer-top mobile-drawer-top">
          <Link className="mobile-drawer-brand" to={homeHref} aria-label={t('common.brand')} onClick={closeNav}>
            <img src={logo} width="440" height="80" alt={t('common.brand')} />
          </Link>
          <button type="button" className="drawer-close" aria-label={t('common.closeMenu')} onClick={closeNav}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <nav className="drawer-nav mobile-drawer-nav">
          <NavLink
            to={homeHref}
            end
            className={() =>
              drawerLinkClass(
                stripLocalePrefix(location.pathname) === '/' && location.hash !== '#catalogue',
              )
            }
            onClick={closeNav}
          >
            {t('common.nav.home')}
          </NavLink>

          <button
            type="button"
            className={`mobile-drawer-nav__link mobile-drawer-nav__shop-toggle${drawerShopOpen ? ' is-open' : ''}`}
            aria-expanded={drawerShopOpen}
            onClick={() => setDrawerShopOpen((value) => !value)}
          >
            {t('common.nav.shop')}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
          </button>

          <div className={`mobile-drawer-shop-panel${drawerShopOpen ? ' is-open' : ''}`} hidden={!drawerShopOpen}>
            {SHOP_LINKS.map((item) => (
              <Link
                key={`drawer-shop-${item.to}`}
                to={item.to}
                className={`mobile-drawer-shop-link${item.className ? ` ${item.className}` : ''}`}
                onClick={closeNav}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {MAIN_LINKS.map((item) => (
            <NavLink
              key={`drawer-${item.to}`}
              to={item.to}
              className={({ isActive }) =>
                drawerLinkClass(item.isActive ? item.isActive(location) : isActive)
              }
              onClick={closeNav}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <MobileDrawerLanguageGrid />

        <form className="mobile-drawer-search" role="search" onSubmit={runDrawerSearch}>
          <input
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={t('common.search.placeholder')}
            aria-label={t('common.search.label')}
            autoComplete="off"
          />
          <button type="submit">{t('common.search.submit')}</button>
        </form>
      </aside>
    </header>
  )
}