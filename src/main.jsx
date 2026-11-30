import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/future.css'
import './styles/nexum-theme.css'
import './styles/content-pages.css'
import './styles/home-hero.css'
import './styles/pdp.css'
import './styles/page-intro-hero.css'
import './styles/catalog-intro-hero.css'
import './styles/certificate-guide.css'
import './styles/subpage-layout.css'
import './styles/faq-page.css'
import './styles/contact-page.css'
import './styles/checkout-page.css'
import './styles/header-premium.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
