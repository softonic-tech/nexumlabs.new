import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_COMING_SOON, fetchStorefrontSiteSettings, isStorefrontLive } from '../lib/site-settings'

const StorefrontVisibilityContext = createContext({
  loading: true,
  site: DEFAULT_COMING_SOON,
  live: true,
  reload: () => {},
})

export function StorefrontVisibilityProvider({ children }) {
  const [loading, setLoading] = useState(true)
  const [site, setSite] = useState(DEFAULT_COMING_SOON)

  const load = () => {
    setLoading(true)
    fetchStorefrontSiteSettings()
      .then((row) => setSite(row))
      .catch(() => setSite(DEFAULT_COMING_SOON))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const value = useMemo(
    () => ({
      loading,
      site,
      live: isStorefrontLive(site),
      reload: load,
    }),
    [loading, site],
  )

  return (
    <StorefrontVisibilityContext.Provider value={value}>
      {children}
    </StorefrontVisibilityContext.Provider>
  )
}

export function useStorefrontVisibility() {
  return useContext(StorefrontVisibilityContext)
}