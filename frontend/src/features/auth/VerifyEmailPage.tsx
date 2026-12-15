import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, setAuthToken } from '../../api/client'
import { useAuth } from './AuthContext'

function tokenFromHash(): string | null {
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return null
  const params = new URLSearchParams(hash)
  return params.get('access_token')
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const queryToken = params.get('token') || ''
  const errorParam = params.get('error') || ''
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const [status, setStatus] = useState<'working' | 'ok' | 'error'>('working')
  const [message, setMessage] = useState('Confirmando seu e-mail…')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (errorParam) {
        setStatus('error')
        setMessage(errorParam)
        return
      }

      const hashToken = tokenFromHash()
      if (hashToken) {
        setAuthToken(hashToken)
        window.history.replaceState(null, '', '/verificar-email')
        try {
          await refresh()
          if (cancelled) return
          setStatus('ok')
          setMessage('E-mail confirmado! Entrando…')
          setTimeout(() => navigate('/', { replace: true }), 600)
        } catch {
          if (cancelled) return
          setStatus('error')
          setMessage('Sessão inválida após a confirmação. Tente entrar de novo.')
        }
        return
      }

      if (!queryToken) {
        setStatus('error')
        setMessage('Link inválido. Peça um novo e-mail de confirmação no login.')
        return
      }

      try {
        const res = await api<{ access_token: string }>('/auth/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token: queryToken }),
        })
        if (cancelled) return
        setAuthToken(res.access_token)
        await refresh()
        setStatus('ok')
        setMessage('E-mail confirmado! Entrando…')
        setTimeout(() => navigate('/', { replace: true }), 800)
      } catch (err) {
        if (cancelled) return
        setStatus('error')
        setMessage(err instanceof Error ? err.message : 'Não foi possível confirmar o e-mail.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [queryToken, errorParam, navigate, refresh])

  return (
    <div className="app-surface grid min-h-screen place-items-center px-4">
      <div className="panel w-full max-w-md p-6 text-center animate-fadeUp">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-muted">Amigo Secreto</p>
        <h1 className="mt-3 font-display text-2xl font-bold text-ink">
          {status === 'ok' ? 'Pronto' : status === 'error' ? 'Confirmação' : 'Verificando'}
        </h1>
        <p className={`mt-3 text-sm ${status === 'error' ? 'text-berryDeep' : 'text-muted'}`}>
          {message}
        </p>
        {status === 'error' && (
          <Link to="/login" className="btn-primary mt-6 inline-flex">
            Voltar ao login
          </Link>
        )}
      </div>
    </div>
  )
}
