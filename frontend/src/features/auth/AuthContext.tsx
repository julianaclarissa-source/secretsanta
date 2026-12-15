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
import { supabase, supabaseConfigured } from '../../lib/supabase'

type AuthProviders = {
  email_password: boolean
  google: boolean
  facebook: boolean
  demo: boolean
  supabase_configured: boolean
}

type AuthState = {
  user: Profile | null
  loading: boolean
  providers: AuthProviders
  loginTest: (userId: string) => Promise<void>
  loginEmail: (email: string, password: string) => Promise<void>
  signupEmail: (email: string, password: string, nickname: string) => Promise<{ needs_verification: boolean; email: string }>
  resendVerification: (email: string) => Promise<string>
  loginGoogle: () => Promise<void>
  loginFacebook: () => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  mode: 'supabase' | 'local'
}

const defaultProviders: AuthProviders = {
  email_password: true,
  google: false,
  facebook: false,
  demo: false,
  supabase_configured: false,
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [providers, setProviders] = useState<AuthProviders>(defaultProviders)
  const mode: 'supabase' | 'local' = supabaseConfigured ? 'supabase' : 'local'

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
      try {
        const p = await api<AuthProviders>('/auth/providers')
        setProviders(p)
      } catch {
        setProviders({
          ...defaultProviders,
          demo: true,
          supabase_configured: supabaseConfigured,
          google: supabaseConfigured,
          facebook: supabaseConfigured,
        })
      }
      // Email verification redirect lands on `/#access_token=…`
      const hash = window.location.hash.replace(/^#/, '')
      if (hash.includes('access_token=')) {
        const token = new URLSearchParams(hash).get('access_token')
        if (token) {
          setAuthToken(token)
          window.history.replaceState(null, '', window.location.pathname + window.location.search)
        }
      }
      if (supabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession()
        if (data.session?.access_token) {
          setAuthToken(data.session.access_token)
        }
      }
      await refresh()
      setLoading(false)
    })()
  }, [refresh])

  const loginTest = useCallback(
    async (userId: string) => {
      setAuthToken(`test:${userId}`)
      await refresh()
    },
    [refresh],
  )

  const loginEmail = useCallback(
    async (email: string, password: string) => {
      if (supabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        setAuthToken(data.session?.access_token ?? null)
        await refresh()
        return
      }
      try {
        const res = await api<{ access_token: string }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        setAuthToken(res.access_token)
        await refresh()
      } catch (err) {
        const detail = (err as { detail?: unknown }).detail
        if (
          detail &&
          typeof detail === 'object' &&
          detail !== null &&
          'code' in detail &&
          (detail as { code: string }).code === 'email_not_verified'
        ) {
          const message =
            'message' in detail && typeof (detail as { message: unknown }).message === 'string'
              ? (detail as { message: string }).message
              : 'Confirme seu e-mail antes de entrar.'
          throw Object.assign(new Error(message), {
            code: 'email_not_verified',
            email:
              'email' in detail && typeof (detail as { email: unknown }).email === 'string'
                ? (detail as { email: string }).email
                : email,
          })
        }
        throw err
      }
    },
    [refresh],
  )

  const signupEmail = useCallback(
    async (email: string, password: string, nickname: string) => {
      if (supabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { nickname } },
        })
        if (error) throw error
        if (!data.session?.access_token) {
          return { needs_verification: true, email }
        }
        setAuthToken(data.session.access_token)
        await refresh()
        await api('/me', {
          method: 'PATCH',
          body: JSON.stringify({ nickname }),
        })
        await refresh()
        return { needs_verification: false, email }
      }
      const res = await api<{ needs_verification?: boolean; email?: string; access_token?: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, nickname }),
        },
      )
      if (res.needs_verification || !res.access_token) {
        return { needs_verification: true, email: res.email || email }
      }
      setAuthToken(res.access_token)
      await refresh()
      return { needs_verification: false, email }
    },
    [refresh],
  )

  const resendVerification = useCallback(async (email: string) => {
    const res = await api<{ message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
    return res.message
  }, [])

  const loginGoogle = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      throw new Error(
        'Login com Google ainda não está configurado. Use e-mail e senha, ou configure o Supabase.',
      )
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) throw error
  }, [])

  const loginFacebook = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      throw new Error(
        'Login com Facebook ainda não está configurado. Use e-mail e senha, ou configure o Supabase.',
      )
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'facebook',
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
      providers,
      loginTest,
      loginEmail,
      signupEmail,
      resendVerification,
      loginGoogle,
      loginFacebook,
      logout,
      refresh,
      mode,
    }),
    [
      user,
      loading,
      providers,
      loginTest,
      loginEmail,
      signupEmail,
      resendVerification,
      loginGoogle,
      loginFacebook,
      logout,
      refresh,
      mode,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do provider')
  return ctx
}
