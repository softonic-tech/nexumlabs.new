import { Link } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { useT } from '../i18n/LocaleContext'
import { tDefault } from '../i18n/translate'

export default function PdpCertificateCta({ href, className = '' }) {
  const t = useT()
  const ts = (key, fallback) => tDefault(t, key, fallback)
  if (!href) return null

  return (
    <Link
      className={`pdp-coa-cta${className ? ` ${className}` : ''}`}
      to={href}
    >
      <FileText size={16} strokeWidth={2.1} aria-hidden="true" />
      <span>{ts('shop.viewCertificateCoa', 'View Certificate of Analysis')}</span>
    </Link>
  )
}