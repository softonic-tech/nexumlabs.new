import { useCart } from '../context/CartContext'

export default function CartToast() {
  const { toast } = useCart()
  if (!toast) return null

  return (
    <div className="cart-toast" role="status" aria-live="polite" key={toast.id}>
      <span className="cart-toast-mark" aria-hidden="true" />
      {toast.message}
    </div>
  )
}
