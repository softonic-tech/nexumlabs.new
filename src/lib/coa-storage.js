import { isSupabaseConfigured, supabase } from './supabase'

export const COA_DOCUMENTS_BUCKET = 'coa-documents'

export function resolveCoaDocumentUrl(stored) {
  if (!stored || typeof stored !== 'string') return ''
  const url = stored.trim()
  if (/^https?:\/\//i.test(url)) return url
  if (!isSupabaseConfigured || !supabase) return url
  const { data } = supabase.storage.from(COA_DOCUMENTS_BUCKET).getPublicUrl(url)
  return data?.publicUrl || url
}