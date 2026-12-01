/** EU member states served by Nexum Labs. Labels fall back to English. */
export const EU_COUNTRIES = [
  { value: 'BE', label: 'Belgium' },
  { value: 'FR', label: 'France' },
  { value: 'DE', label: 'Germany' },
  { value: 'IT', label: 'Italy' },
  { value: 'LU', label: 'Luxembourg' },
  { value: 'NL', label: 'Netherlands' },
  { value: 'PT', label: 'Portugal' },
  { value: 'ES', label: 'Spain' },
]

export function localizeCountries(t) {
  return EU_COUNTRIES.map((country) => {
    const key = `common.countries.${country.value}`
    const label = t(key)
    return {
      ...country,
      label: label && label !== key ? label : country.label,
    }
  })
}

export function countryName(t, code) {
  if (!code) return ''
  return localizeCountries(t).find((country) => country.value === code)?.label ?? code
}