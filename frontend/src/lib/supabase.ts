import { createClient, type Session } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anon)

export const supabase = supabaseConfigured
  ? createClient(url!, anon!)
  : null

export type AuthMode = 'supabase' | 'test'

export function getAuthMode(): AuthMode {
  if (import.meta.env.VITE_ALLOW_TEST_AUTH === 'true' || !supabaseConfigured) {
    return 'test'
  }
  return 'supabase'
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session
}
