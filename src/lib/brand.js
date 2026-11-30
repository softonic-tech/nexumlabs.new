export const BUSINESS_EMAIL = 'soporte@nexumlabs.eu'
export const BUSINESS_FROM = `Nexum Labs <${BUSINESS_EMAIL}>`
export const WHATSAPP_NUMBER = '61405733852'
export const WHATSAPP_DISPLAY = '+61 405 733 852'
export const BRAND_NAME = 'Nexum Labs'
export const TELEGRAM_URL = 'https://t.me/nexumlabsgroup'

export function whatsappHref(message = 'Hi Nexum Labs, I have a research enquiry.') {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}
