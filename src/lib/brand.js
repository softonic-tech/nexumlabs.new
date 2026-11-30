/** Public contact inbox (client: use contact@nexum-labs.eu) */
export const BUSINESS_EMAIL = 'contact@nexum-labs.eu'
/** Support / Spanish inbox */
export const SUPPORT_EMAIL = 'Soporte@nexumlabs.eu'
export const BUSINESS_FROM = `Nexum Labs <${BUSINESS_EMAIL}>`
/** E.164 digits only for wa.me — +1 505-528-0660 */
export const WHATSAPP_NUMBER = '15055280660'
export const WHATSAPP_DISPLAY = '+1 505-528-0660'
export const BRAND_NAME = 'Nexum Labs'
export const TELEGRAM_URL = 'https://t.me/nexumlabsgroup'

export function whatsappHref(message = 'Hi Nexum Labs, I have a research enquiry.') {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}
