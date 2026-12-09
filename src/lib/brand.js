/** Public contact inbox (client: use contact@nexum-labs.eu) */
export const BUSINESS_EMAIL = 'contact@nexum-labs.eu'
/** Support / Spanish inbox */
export const SUPPORT_EMAIL = 'Soporte@nexumlabs.eu'
export const BUSINESS_FROM = `Nexum Labs <${BUSINESS_EMAIL}>`
/** Click-to-chat message link (no phone number on this channel). */
export const WHATSAPP_URL = 'https://wa.me/message/R64IW27H7NGPE1'
/** @deprecated Prefer WHATSAPP_URL — kept for older imports. */
export const WHATSAPP_NUMBER = WHATSAPP_URL
export const WHATSAPP_DISPLAY = 'Message us'
export const BRAND_NAME = 'Nexum Labs'
export const TELEGRAM_URL = 'https://t.me/nexumlabsgroup'

/** Opens the WhatsApp business chat link. Prefill text is not supported on this URL. */
export function whatsappHref(_message) {
  return WHATSAPP_URL
}
