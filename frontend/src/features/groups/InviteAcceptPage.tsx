import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../auth/AuthContext'

export function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle')
  const [message, setMessage] = useState('Preparando convite…')

  useEffect(() => {
    if (loading) return
    if (!token) {
      setStatus('error')
      setMessage('Link de convite inválido.')
      return
    }
    if (!user) {
      sessionStorage.setItem('pending_invite_token', token)
      navigate(`/login?next=/convite/${encodeURIComponent(token)}`, { replace: true })
      return
    }
    ;(async () => {
      try {
        await api('/groups/accept', {
          method: 'POST',
          body: JSON.stringify({ token }),
        })
        sessionStorage.removeItem('pending_invite_token')
        setStatus('ok')
        setMessage('Convite aceito! Redirecionando…')
        setTimeout(() => navigate('/', { replace: true }), 800)
      } catch (err: unknown) {
        const e = err as { message?: string }
        setStatus('error')
        setMessage(e.message || 'Não foi possível aceitar o convite.')
      }
    })()
  }, [token, user, loading, navigate])

  return (
    <div className="grid min-h-screen place-items-center bg-snow px-4">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-soft">
        <h1 className="font-display text-2xl text-pineDeep">Convite</h1>
        <p className="mt-3 text-ink/70">{message}</p>
        {status === 'error' && (
          <Link to="/" className="mt-4 inline-block text-pine underline">
            Ir para a Home
          </Link>
        )}
      </div>
    </div>
  )
}
