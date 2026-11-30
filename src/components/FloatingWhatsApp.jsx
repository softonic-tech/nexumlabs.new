import { whatsappHref } from '../lib/brand'
import WhatsAppIcon from './WhatsAppIcon'

export default function FloatingWhatsApp({ raised = false }) {
  return (
    <a
      className={`floating-whatsapp${raised ? ' is-raised' : ''}`}
      href={whatsappHref()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
    >
      <WhatsAppIcon />
    </a>
  )
}
