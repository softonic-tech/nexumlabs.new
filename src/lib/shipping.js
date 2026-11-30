/** SendCloud pickup points via our backend (Nexum Labs–compatible). */

export async function fetchServicePoints({ rateId, countryCode, postalCode, city = null }, options = {}) {
  const res = await fetch('/api/shipping/service-points', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rateId,
      countryCode,
      postalCode,
      city: city || null,
    }),
    signal: options.signal,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.message || 'Could not load pickup points.')
  }
  return data
}

export function formatServicePointStreet(point) {
  return [point.street, point.houseNumber].filter(Boolean).join(' ').trim()
}

export function formatServicePointLocality(point) {
  return [point.postalCode, point.city].filter(Boolean).join(' ').trim()
}

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

function sameShifts(a, b) {
  if (!a || !b || a.length !== b.length) return false
  return a.every((shift, i) => shift.from === b[i]?.from && shift.to === b[i]?.to)
}

export function formatOpeningHours(hours, dayLabels) {
  if (!hours) return ''
  const groups = []
  let current = null
  for (const day of WEEKDAYS) {
    const shifts = hours[day]
    if (!shifts || !shifts.length) {
      if (current) groups.push(current)
      current = null
      continue
    }
    if (current && sameShifts(current.shifts, shifts)) {
      current.lastDay = day
      continue
    }
    if (current) groups.push(current)
    current = { firstDay: day, lastDay: day, shifts }
  }
  if (current) groups.push(current)

  return groups
    .map((group) => {
      const range =
        group.firstDay === group.lastDay
          ? dayLabels[group.firstDay]
          : `${dayLabels[group.firstDay]}–${dayLabels[group.lastDay]}`
      const times = group.shifts.map((s) => `${s.from}–${s.to}`).join(', ')
      return `${range} ${times}`
    })
    .join(' · ')
}
