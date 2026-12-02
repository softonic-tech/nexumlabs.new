import { useEffect, useLayoutEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { captureAffiliateRefFromLocation } from './lib/affiliate'
import Layout from './components/Layout'
import LocaleFromParams from './i18n/LocaleFromParams'
import { LangQueryRedirect, LocalePathSync } from './i18n/LocalePathSync'
import { StorefrontRouteElements } from './routes/StorefrontRoutes'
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
                <LocalePathSync />
                <LangQueryRedirect />
                <FeedbackUI />
                <Routes>
                  <Route element={<Layout />}>
                    <StorefrontRouteElements />
                  </Route>
                  <Route path=":locale" element={<LocaleFromParams />}>
                    <Route element={<Layout />}>
                      <StorefrontRouteElements />
                    </Route>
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
