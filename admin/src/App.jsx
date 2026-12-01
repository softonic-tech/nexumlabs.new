import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { LoadingBlock } from './components/ui'
import { useAuth } from './context/AuthContext'
import Contacts from './pages/Contacts'
import Labels from './pages/Labels'
import Login from './pages/Login'
import OrderDetail from './pages/OrderDetail'
import Orders from './pages/Orders'
import Overview from './pages/Overview'
import ProductForm from './pages/ProductForm'
import Products from './pages/Products'
import Profile from './pages/Profile'
import Reviews from './pages/Reviews'
import Settings from './pages/Settings'
import UserDetail from './pages/UserDetail'
import Users from './pages/Users'

function Protected({ children }) {
  const { loading, isAdmin } = useAuth()
  if (loading) {
    return (
      <div className="login-page">
        <LoadingBlock label="Loading session…" />
      </div>
    )
  }
  if (!isAdmin) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Overview />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="users" element={<Users />} />
        <Route path="users/:id" element={<UserDetail />} />
        <Route path="labels" element={<Labels />} />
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
