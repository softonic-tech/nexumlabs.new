import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { LoadingBlock } from './components/ui'
import { useAuth } from './context/AuthContext'
import AffiliateDetail from './pages/AffiliateDetail'
import Affiliates from './pages/Affiliates'
import Certificates from './pages/Certificates'
import Contacts from './pages/Contacts'
import Inventory from './pages/Inventory'
import Labels from './pages/Labels'
import Login from './pages/Login'
import MarketingEmails from './pages/MarketingEmails'
import OrderDetail from './pages/OrderDetail'
import Orders from './pages/Orders'
import Overview from './pages/Overview'
import PartnerDashboard from './pages/PartnerDashboard'
import ProductForm from './pages/ProductForm'
import Products from './pages/Products'
import Profile from './pages/Profile'
import Reviews from './pages/Reviews'
import Settings from './pages/Settings'
import Shipping from './pages/Shipping'
import UserDetail from './pages/UserDetail'
import Users from './pages/Users'

function AdminProtected({ children }) {
  const { loading, isAdmin, isPartner } = useAuth()
  if (loading) {
    return (
      <div className="login-page">
        <LoadingBlock label="Loading session…" />
      </div>
    )
  }
  if (isAdmin) return children
  if (isPartner) return <Navigate to="/partner" replace />
  return <Navigate to="/login" replace />
}

function PartnerProtected({ children }) {
  const { loading, isAdmin, isPartner } = useAuth()
  if (loading) {
    return (
      <div className="login-page">
        <LoadingBlock label="Loading session…" />
      </div>
    )
  }
  if (isPartner || isAdmin) return children
  return <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/partner"
        element={
          <PartnerProtected>
            <PartnerDashboard />
          </PartnerProtected>
        }
      />
      <Route
        path="/"
        element={
          <AdminProtected>
            <Layout />
          </AdminProtected>
        }
      >
        <Route index element={<Overview />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="users" element={<Users />} />
        <Route path="users/:id" element={<UserDetail />} />
        <Route path="marketing-emails" element={<MarketingEmails />} />
        <Route path="labels" element={<Labels />} />
        <Route path="shipping" element={<Shipping />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="certificates" element={<Certificates />} />
        <Route path="affiliates" element={<Affiliates />} />
        <Route path="affiliates/:id" element={<AffiliateDetail />} />
        <Route path="profile" element={<Profile />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<ProductForm />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="reviews" element={<Reviews />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
