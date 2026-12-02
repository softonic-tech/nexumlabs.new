import { isSupabaseConfigured, supabasePublic } from './supabase'

export const DEFAULT_COMING_SOON = {
  storefrontLive: true,
  comingSoonHeadline: 'COMING SOON',
  comingSoonBody:
    'Nexum Labs is preparing the next drop. Leave your email and we will notify you when the catalogue goes live.',
}

/** `storefrontLive: false` in site_settings.site → public waitlist mode. */
export function isStorefrontLive(site = {}) {
  return site.storefrontLive !== false
}

export function mergeSiteVisibility(site = {}) {
  return {
    storefrontLive: site.storefrontLive !== false,
    comingSoonHeadline:
      String(site.comingSoonHeadline || '').trim() || DEFAULT_COMING_SOON.comingSoonHeadline,
    comingSoonBody:
      String(site.comingSoonBody || '').trim() || DEFAULT_COMING_SOON.comingSoonBody,
  }
}

export async function fetchStorefrontSiteSettings() {
  if (!isSupabaseConfigured || !supabasePublic) {
    return mergeSiteVisibility(DEFAULT_COMING_SOON)
  }

  const { data, error } = await supabasePublic
    .from('site_settings')
    .select('site')
    .limit(1)
    .maybeSingle()

  if (error || !data?.site) {
    return mergeSiteVisibility(DEFAULT_COMING_SOON)
  }

  return mergeSiteVisibility(data.site)
}