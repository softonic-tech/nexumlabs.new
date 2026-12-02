import { Route } from 'react-router-dom'
import Home from '../pages/Home'
import Landing from '../pages/Landing'
import Shop from '../pages/Shop'
import ProductDetail from '../pages/ProductDetail'
import About from '../pages/About'
import LabStandards from '../pages/LabStandards'
import CoaLibrary from '../pages/CoaLibrary'
import Faq from '../pages/Faq'
import Shipping from '../pages/Shipping'
import Contact from '../pages/Contact'
import Blog from '../pages/Blog'
import BuildAStack from '../pages/BuildAStack'
import PeptideCalculator from '../pages/PeptideCalculator'
import Bundles from '../pages/Bundles'
import Privacy from '../pages/Privacy'
import Terms from '../pages/Terms'
import Returns from '../pages/Returns'
import Checkout from '../pages/Checkout'
import OrderConfirmation from '../pages/OrderConfirmation'
import Login from '../pages/Login'
import Signup from '../pages/Signup'
import ForgotPassword from '../pages/ForgotPassword'
import UpdatePassword from '../pages/UpdatePassword'
import AuthCallback from '../pages/AuthCallback'
import Account from '../pages/Account'

/** Must be JSX passed as `{children}` — not `<Component />` (React Router requires direct `<Route>` children). */
export const storefrontRouteElements = (
  <>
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
  </>
)
