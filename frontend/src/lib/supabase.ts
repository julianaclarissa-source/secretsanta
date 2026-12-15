import { createClient, type Session } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anon)

export const supabase = supabaseConfigured
  ? createClient(url!, anon!)
  : null

export type AuthMode = 'supabase' | 'local'

/** Prefer Supabase when configured; otherwise local email/password API. */
export function getAuthMode(): AuthMode {
  return supabaseConfigured ? 'supabase' : 'local'
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session
}
