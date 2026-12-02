/**
 * Client-dashboard order statuses, mapped onto the values already stored
 * on public.orders. Newer codes (PENDING, PAYMENT_MISMATCH, refunds, FAILED)
 * are stored under the same name once the enum migration has been applied.
 */
export const DASHBOARD_ORDER_STATUSES = [
  { code: 'PENDING', db: 'PENDING', label: 'Pending', short: 'Pending', tone: 'warn' },
  {
    code: 'AWAITING_PAYMENT',
    db: 'Awaiting payment',
    label: 'Awaiting payment',
    short: 'Awaiting',
    tone: 'warn',
  },
  { code: 'PAID', db: 'Payment received', label: 'Paid', short: 'Paid', tone: 'info' },
  {
    code: 'PAYMENT_MISMATCH',
    db: 'PAYMENT_MISMATCH',
    label: 'Payment mismatch',
    short: 'Mismatch',
    tone: 'danger',
  },
  // Maya / Sendcloud: label created → Preparing (DB: Processing)
  { code: 'FULFILLING', db: 'Processing', label: 'Preparing', short: 'Preparing', tone: 'info' },
  { code: 'SHIPPED', db: 'Shipped', label: 'Shipped', short: 'Shipped', tone: 'ok' },
  // Pickup received / home delivered (DB: Delivered)
  { code: 'DELIVERED', db: 'Delivered', label: 'Received', short: 'Received', tone: 'ok' },
  { code: 'CANCELLED', db: 'Cancelled', label: 'Cancelled', short: 'Cancelled', tone: 'danger' },
  { code: 'REFUNDED', db: 'REFUNDED', label: 'Refunded', short: 'Refunded', tone: 'danger' },
  {
    code: 'PARTIALLY_REFUNDED',
    db: 'PARTIALLY_REFUNDED',
    label: 'Partially refunded',
    short: 'Partial',
    tone: 'warn',
  },
  { code: 'FAILED', db: 'FAILED', label: 'Failed', short: 'Failed', tone: 'danger' },
]

const FLOW = ['AWAITING_PAYMENT', 'PAID', 'FULFILLING', 'SHIPPED', 'DELIVERED']

const byDb = new Map()
const byCode = new Map()
for (const status of DASHBOARD_ORDER_STATUSES) {
  byCode.set(status.code, status)
  byDb.set(status.db, status)
}

export function dashboardStatus(raw) {
  return (
    byDb.get(raw) ||
    byCode.get(raw) || {
      code: raw || 'UNKNOWN',
      db: raw || '',
      label: raw || 'Unknown',
      short: raw || '—',
      tone: '',
    }
  )
}

export function statusDbValue(codeOrDb) {
  return dashboardStatus(codeOrDb).db
}

export function nextDashboardStatus(raw) {
  const code = dashboardStatus(raw).code
  const index = FLOW.indexOf(code)
  if (index < 0 || index >= FLOW.length - 1) return null
  return byCode.get(FLOW[index + 1]) || null
}

export function canCreateLabel(raw) {
  const code = dashboardStatus(raw).code
  return code === 'PAID' || code === 'FULFILLING'
}
