import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import FloatingShop from './FloatingShop'
import FloatingWhatsApp from './FloatingWhatsApp'
import CartDrawer from './CartDrawer'
import CartToast from './CartToast'
import ComingSoon from '../pages/ComingSoon'
import { useStorefrontVisibility } from '../context/StorefrontVisibilityContext'
import { stripLocalePrefix } from '../i18n/locale-path'

const ALWAYS_SCROLLED = new Set([
  '/shop',
  '/checkout',
  '/login',
  '/signup',
  '/forgot-password',
  '/update-password',
  '/auth/callback',
  '/verify-email',
  '/account',
  '/about',
  '/lab-standards',
  '/coa',
  '/coa-library',
  '/faq',
  '/calculator',
  '/shipping',
  '/contact',
  '/build-a-stack',
  '/privacy',
  '/terms',
  '/returns',
])

const HIDE_FLOAT = new Set([
  '/',
  '/shop',
  '/checkout',
  '/login',
  '/signup',
  '/forgot-password',
  '/update-password',
  '/auth/callback',
  '/verify-email',
  '/account',
])

const PRODUCT_DETAIL = /^\/products\/[^/]+$/

export default function Layout() {
  const { pathname } = useLocation()
  const path = stripLocalePrefix(pathname)
  const { loading, live } = useStorefrontVisibility()
  const forceScrolled = ALWAYS_SCROLLED.has(path) || path.startsWith('/order/')
  const isProductDetail = PRODUCT_DETAIL.test(path)
  const hideFloat = HIDE_FLOAT.has(path) || path.startsWith('/order/')
  const showFloatingShop = !hideFloat && !isProductDetail
  const comingSoonMode = !loading && !live

  if (loading) {
    return <div className="site site--coming-soon" aria-busy="true" aria-label="Loading" />
  }

  if (comingSoonMode) {
    return (
      <div className="site site--coming-soon">
        <ComingSoon />
      </div>
    )
  }

  return (
    <div className="site">
      <Header forceScrolled={forceScrolled} />
      <Outlet />
      <Footer />
      {showFloatingShop ? <FloatingShop /> : null}
      <FloatingWhatsApp raised={showFloatingShop} />
      <CartDrawer />
      <CartToast />
    </div>
  )
}
