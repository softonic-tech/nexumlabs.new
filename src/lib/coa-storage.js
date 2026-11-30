import { isSupabaseConfigured, supabasePublic } from './supabase'

export const COA_DOCUMENTS_BUCKET = 'coa-documents'

export function resolveCoaDocumentUrl(stored) {
  if (!stored || typeof stored !== 'string') return ''
  const url = stored.trim()
  if (/^https?:\/\//i.test(url)) return url
  if (!isSupabaseConfigured || !supabasePublic) return url
  const { data } = supabasePublic.storage.from(COA_DOCUMENTS_BUCKET).getPublicUrl(url)
  return data?.publicUrl || url
}