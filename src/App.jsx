import { useEffect, useLayoutEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { captureAffiliateRefFromLocation } from './lib/affiliate'
import Layout from './components/Layout'
import Home from './pages/Home'
import Landing from './pages/Landing'
import Shop from './pages/Shop'
import ProductDetail from './pages/ProductDetail'
import About from './pages/About'
import LabStandards from './pages/LabStandards'
import CoaLibrary from './pages/CoaLibrary'
import Faq from './pages/Faq'
import Shipping from './pages/Shipping'
import Contact from './pages/Contact'
import Blog from './pages/Blog'
import BuildAStack from './pages/BuildAStack'
import PeptideCalculator from './pages/PeptideCalculator'
import Bundles from './pages/Bundles'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import Returns from './pages/Returns'
import Checkout from './pages/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import UpdatePassword from './pages/UpdatePassword'
import AuthCallback from './pages/AuthCallback'
import Account from './pages/Account'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { CatalogueProvider } from './context/CatalogueContext'
import { ReviewsProvider } from './context/ReviewsContext'
import { FeedbackProvider } from './context/FeedbackContext'
import { LocaleProvider } from './i18n/LocaleContext'
import { StorefrontVisibilityProvider } from './context/StorefrontVisibilityContext'
import FeedbackUI from './components/FeedbackUI'
import Analytics from './components/Analytics'

function ScrollManager() {
  const { pathname, hash, search } = useLocation()

  useEffect(() => {
    captureAffiliateRefFromLocation(search)
  }, [search])

  useLayoutEffect(() => {
    if (hash) {
      const id = hash.slice(1)
      requestAnimationFrame(() => {
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      return
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <LocaleProvider>
        <StorefrontVisibilityProvider>
        <FeedbackProvider>
          <CatalogueProvider>
            <ReviewsProvider>
            <AuthProvider>
              <CartProvider>
                <Analytics />
                <ScrollManager />
                <FeedbackUI />
                <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="landing" element={<Landing />} />
                  <Route path="shop" element={<Shop />} />
                  <Route path="products/:slug" element={<ProductDetail />} />
                  <Route path="checkout" element={<Checkout />} />
                  <Route path="order/:orderId" element={<OrderConfirmation />} />
                  <Route path="login" element={<Login />} />
                  <Route path="signup" element={<Signup />} />
                  <Route path="forgot-password" element={<ForgotPassword />} />
                  <Route path="update-password" element={<UpdatePassword />} />
                  <Route path="auth/callback" element={<AuthCallback />} />
                  <Route path="verify-email" element={<AuthCallback />} />
                  <Route path="account" element={<Account />} />
                  <Route path="about" element={<About />} />
                  <Route path="lab-standards" element={<LabStandards />} />
                  <Route path="coa" element={<CoaLibrary />} />
                  <Route path="coa-library" element={<CoaLibrary />} />
                  <Route path="faq" element={<Faq />} />
                  <Route path="calculator" element={<PeptideCalculator />} />
                  <Route path="shipping" element={<Shipping />} />
                  <Route path="contact" element={<Contact />} />
                  <Route path="blog" element={<Blog />} />
                  <Route path="bundles" element={<Bundles />} />
                  <Route path="build-a-stack" element={<BuildAStack />} />
                  <Route path="privacy" element={<Privacy />} />
                  <Route path="terms" element={<Terms />} />
                  <Route path="returns" element={<Returns />} />
                </Route>
                </Routes>
              </CartProvider>
            </AuthProvider>
            </ReviewsProvider>
          </CatalogueProvider>
        </FeedbackProvider>
        </StorefrontVisibilityProvider>
      </LocaleProvider>
    </BrowserRouter>
  )
}
