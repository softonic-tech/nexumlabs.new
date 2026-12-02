import { useEffect, useId, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const NAV = [
  { to: '/', label: 'Overview', short: 'Home', end: true, icon: OverviewIcon },
  { to: '/orders', label: 'Orders', short: 'Orders', icon: OrdersIcon },
  { to: '/products', label: 'Products', short: 'Products', icon: ProductsIcon },
  { to: '/inventory', label: 'Inventory', short: 'Stock', icon: ProductsIcon },
  { to: '/certificates', label: 'Certificates', short: 'COA', icon: ReviewsIcon },
  { to: '/affiliates', label: 'Affiliates', short: 'Partners', icon: UsersIcon },
  { to: '/users', label: 'Users', short: 'Users', icon: UsersIcon },
  { to: '/marketing-emails', label: 'Email list', short: 'Emails', icon: ContactsIcon },
  { to: '/contacts', label: 'Contact requests', short: 'Contact', icon: ContactsIcon },
  { to: '/labels', label: 'Labels & tracking', short: 'Labels', icon: LabelsIcon },
  { to: '/shipping', label: 'Shipping zones', short: 'Shipping', icon: LabelsIcon },
]

const ACCOUNT_LINKS = [
  { to: '/profile', label: 'Profile', icon: ProfileIcon },
  { to: '/reviews', label: 'Reviews', icon: ReviewsIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function OverviewIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 13h7V4H4v9Zm9 7h7V4h-7v16ZM4 20h7v-5H4v5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  )
}

function OrdersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 7V5.5A1.5 1.5 0 0 1 8.5 4h7A1.5 1.5 0 0 1 17 5.5V7" stroke="currentColor" strokeWidth="1.7" />
      <rect x="4" y="7" width="16" height="13" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M9 12h6M9 16h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M3.5 19c.9-3 3-4.5 5.5-4.5S13.6 16 14.5 19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M16 8.5a2.5 2.5 0 1 1 0 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M17 14.5c2 .3 3.5 1.5 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function LabelsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7.5 12 3l8 4.5v6.2L12 21l-8-7.3V7.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="12" cy="11" r="2.2" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

function ContactsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v8A1.5 1.5 0 0 1 18.5 16H9l-4 3v-3.5A1.5 1.5 0 0 1 4 14.5v-8Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function ProfileIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M5 19c1.2-3.5 3.8-5 7-5s5.8 1.5 7 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function ProductsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M12 20v-7M4 8.5l8 4.5 8-4.5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

function ReviewsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5 14.4 9l5.8.5-4.4 3.8 1.4 5.7L12 16.2 6.8 19l1.4-5.7L3.8 9.5 9.6 9 12 3.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6.2 6.2l1.6 1.6M16.2 16.2l1.6 1.6M17.8 6.2l-1.6 1.6M7.8 16.2l-1.6 1.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountTitleId = useId()

  useEffect(() => {
    setNavOpen(false)
    setAccountOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!navOpen && !accountOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setNavOpen(false)
        setAccountOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [navOpen, accountOpen])

  const openAccount = () => {
    setNavOpen(false)
    setAccountOpen(true)
  }

  const goProfile = () => {
    setAccountOpen(false)
    navigate('/profile')
  }

  return (
    <div className={`admin-shell${navOpen ? ' nav-open' : ''}${accountOpen ? ' account-open' : ''}`}>
      <aside className="admin-sidebar" aria-label="Main">
        <div className="admin-brand">
          <img src="/logo.png" alt="" />
          <div>
            <strong>Nexum Labs</strong>
            <span>Admin</span>
          </div>
        </div>

        <nav className="admin-nav desktop-nav">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setNavOpen(false)}>
              <item.icon />
              <span className="lbl-full">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <button type="button" className="account-trigger" onClick={openAccount}>
            <span className="account-trigger-icon">
              <LockIcon />
            </span>
            <span className="account-trigger-copy">
              <strong>Account</strong>
              <em>{user?.email || 'Signed in'}</em>
            </span>
          </button>
        </div>
      </aside>

      <div className="admin-content">
        <header className="admin-topbar">
          <button
            type="button"
            className="icon-btn"
            aria-label="Open menu"
            onClick={() => {
              setAccountOpen(false)
              setNavOpen(true)
            }}
          >
            <MenuIcon />
          </button>
          <div className="admin-brand compact">
            <img src="/logo.png" alt="Nexum Labs" />
            <strong>Nexum Labs</strong>
          </div>
          <button type="button" className="icon-btn account-lock-btn" aria-label="Account" onClick={openAccount}>
            <LockIcon />
          </button>
        </header>

        <main className="admin-main">
          <Outlet />
        </main>
      </div>

      <nav className="admin-bottom-nav" aria-label="Admin sections">
        <div className="admin-bottom-nav-track">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} aria-label={item.label} title={item.label}>
              <item.icon />
              <span className="lbl-short">{item.short}</span>
            </NavLink>
          ))}
          <button type="button" className="bottom-account-btn" aria-label="Account" onClick={openAccount}>
            <LockIcon />
            <span className="lbl-short">Account</span>
          </button>
        </div>
      </nav>

      {(navOpen || accountOpen) && (
        <button
          type="button"
          className="admin-overlay"
          aria-label="Close panel"
          onClick={() => {
            setNavOpen(false)
            setAccountOpen(false)
          }}
        />
      )}

      <aside
        className={`account-drawer${accountOpen ? ' open' : ''}`}
        aria-hidden={!accountOpen}
        aria-labelledby={accountTitleId}
      >
        <div className="account-drawer-head">
          <div>
            <p className="kicker" id={accountTitleId}>
              Account
            </p>
            <strong>{user?.email || 'Admin'}</strong>
          </div>
          <button type="button" className="icon-btn" aria-label="Close account" onClick={() => setAccountOpen(false)}>
            <CloseIcon />
          </button>
        </div>

        <div className="account-drawer-body">
          <button type="button" className="account-hero" onClick={goProfile}>
            <span className="account-hero-avatar" aria-hidden="true">
              {(user?.email || 'A').charAt(0).toUpperCase()}
            </span>
            <span>
              <strong>View profile</strong>
              <em>Manage your admin identity</em>
            </span>
          </button>

          <nav className="account-drawer-nav" aria-label="Account links">
            {ACCOUNT_LINKS.map((item) => (
              <NavLink key={item.to} to={item.to} onClick={() => setAccountOpen(false)}>
                <item.icon />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="account-drawer-foot">
          <button type="button" className="btn-danger account-signout" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
    </div>
  )
}
