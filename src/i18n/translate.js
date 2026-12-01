/** When a key is missing, `t(key)` returns the key string — use this for fallbacks. */
export function tDefault(t, key, fallback) {
  const value = t(key)
  if (value === undefined || value === null || value === key) return fallback
  return value
}