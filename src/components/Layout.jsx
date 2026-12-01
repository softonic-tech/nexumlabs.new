import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import FloatingShop from './FloatingShop'
import FloatingWhatsApp from './FloatingWhatsApp'
import CartDrawer from './CartDrawer'
import CartToast from './CartToast'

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
  const forceScrolled = ALWAYS_SCROLLED.has(pathname) || pathname.startsWith('/order/')
  const isProductDetail = PRODUCT_DETAIL.test(pathname)
  const hideFloat = HIDE_FLOAT.has(pathname) || pathname.startsWith('/order/')
  const showFloatingShop = !hideFloat && !isProductDetail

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
