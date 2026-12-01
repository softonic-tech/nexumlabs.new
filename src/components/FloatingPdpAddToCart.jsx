import { useEffect, useState } from 'react'
import { useT } from '../i18n/LocaleContext'

/**
 * Replaces the global “Products” floater on PDP — add to cart when panel cart scrolls away.
 */
export default function FloatingPdpAddToCart({
  cartSectionRef,
  mobileCartRef,
  product,
  onAdd,
  added,
  disabled,
}) {
  const t = useT()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const pickEl = () => {
      const mobile = window.matchMedia('(max-width: 767px)').matches
      return mobile ? mobileCartRef?.current : cartSectionRef?.current
    }

    let observer

    const attach = () => {
      observer?.disconnect()
      const el = pickEl()
      if (!el) {
        setVisible(false)
        return
      }
      observer = new IntersectionObserver(
        ([entry]) => {
          setVisible(Boolean(entry && !entry.isIntersecting))
        },
        { threshold: 0, rootMargin: '0px 0px -24px 0px' },
      )
      observer.observe(el)
    }

    attach()
    const mq = window.matchMedia('(max-width: 767px)')
    mq.addEventListener('change', attach)
    return () => {
      mq.removeEventListener('change', attach)
      observer?.disconnect()
    }
  }, [cartSectionRef, mobileCartRef, product?.id])

  if (!product) return null

  return (
    <button
      type="button"
      className={`floating-shop floating-shop--nexum floating-pdp-add${visible ? ' is-visible' : ''}${
        added ? ' is-added' : ''
      }`}
      onClick={onAdd}
      disabled={disabled}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M6 7h15l-1.5 9H8L6 7Zm0 0L5 3H2" />
        <circle cx="9" cy="20" r="1" />
        <circle cx="17" cy="20" r="1" />
      </svg>{' '}
      <span>{added ? t('shop.added') : t('shop.add')}</span>
    </button>
  )
}