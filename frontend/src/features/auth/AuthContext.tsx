import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, setAuthToken, getAuthToken } from '../../api/client'
import type { Profile } from '../../api/types'
import { getAuthMode, supabase } from '../../lib/supabase'

type AuthState = {
  user: Profile | null
  loading: boolean
  loginTest: (userId: string) => Promise<void>
  loginEmail: (email: string, password: string) => Promise<void>
  signupEmail: (email: string, password: string, nickname: string) => Promise<void>
  loginGoogle: () => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  mode: 'supabase' | 'test'
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const mode = getAuthMode()

  const refresh = useCallback(async () => {
    const token = getAuthToken()
    if (!token) {
      setUser(null)
      return
    }
    try {
      const me = await api<Profile>('/me')
      setUser(me)
    } catch {
      setUser(null)
      setAuthToken(null)
    }
  }, [])

  useEffect(() => {
    ;(async () => {
      if (mode === 'supabase' && supabase) {
        const { data } = await supabase.auth.getSession()
        if (data.session?.access_token) {
          setAuthToken(data.session.access_token)
        }
      }
      await refresh()
      setLoading(false)
    })()
  }, [mode, refresh])

  const loginTest = useCallback(async (userId: string) => {
    setAuthToken(`test:${userId}`)
    await refresh()
  }, [refresh])

  const loginEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase) throw new Error('Supabase não configurado')
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      setAuthToken(data.session?.access_token ?? null)
      await refresh()
    },
    [refresh],
  )

  const signupEmail = useCallback(
    async (email: string, password: string, nickname: string) => {
      if (!supabase) throw new Error('Supabase não configurado')
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nickname } },
      })
      if (error) throw error
      setAuthToken(data.session?.access_token ?? null)
      await refresh()
      if (getAuthToken()) {
        await api('/me', {
          method: 'PATCH',
          body: JSON.stringify({ nickname }),
        })
        await refresh()
      }
    },
    [refresh],
  )

  const loginGoogle = useCallback(async () => {
    if (!supabase) throw new Error('Supabase não configurado')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) throw error
  }, [])

  const logout = useCallback(async () => {
    if (supabase) await supabase.auth.signOut()
    setAuthToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      loginTest,
      loginEmail,
      signupEmail,
      loginGoogle,
      logout,
      refresh,
      mode,
    }),
    [user, loading, loginTest, loginEmail, signupEmail, loginGoogle, logout, refresh, mode],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do provider')
  return ctx
}
