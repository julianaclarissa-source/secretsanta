import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, setAuthToken } from '../../api/client'
import { useAuth } from './AuthContext'

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const [status, setStatus] = useState<'working' | 'ok' | 'error'>('working')
  const [message, setMessage] = useState('Confirmando seu e-mail…')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!token) {
        setStatus('error')
        setMessage('Link inválido. Peça um novo e-mail de confirmação no login.')
        return
      }
      try {
        const res = await api<{ access_token: string }>('/auth/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token }),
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
  }, [token, navigate, refresh])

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
