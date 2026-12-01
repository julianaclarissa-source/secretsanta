import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { api } from '../../api/client'

export function LoginPage() {
  const { user, loading, mode, loginEmail, signupEmail, loginGoogle, loginTest } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [isSignup, setIsSignup] = useState(false)
  const [error, setError] = useState('')
  const [testUserId, setTestUserId] = useState('')

  if (!loading && user) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      if (isSignup) await signupEmail(email, password, nickname || email.split('@')[0])
      else await loginEmail(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login')
    }
  }

  async function quickDemo() {
    setError('')
    try {
      const seeded = await api<{
        group_id: string
        admin_id: string
        admin_email: string
      }>('/seed/demo', {
        method: 'POST',
        body: JSON.stringify({ n_bots: 8, state: 'pre_draw', with_exclusions: true }),
      })
      await loginTest(seeded.admin_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no demo')
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="animate-fadeUp rounded-3xl bg-white/80 p-8 shadow-soft backdrop-blur">
        <p className="font-display text-4xl font-bold text-pineDeep">Amigo Secreto</p>
        <p className="mt-2 text-ink/70">Sorteio privado, sem vitrine comercial.</p>

        {mode === 'supabase' ? (
          <form className="mt-8 space-y-3" onSubmit={onSubmit}>
            {isSignup && (
              <input
                className="w-full rounded-xl border border-ink/10 bg-snow px-3 py-2"
                placeholder="Apelido"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            )}
            <input
              className="w-full rounded-xl border border-ink/10 bg-snow px-3 py-2"
              placeholder="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              className="w-full rounded-xl border border-ink/10 bg-snow px-3 py-2"
              placeholder="Senha"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {error && <p className="text-sm text-berry">{error}</p>}
            <button type="submit" className="w-full rounded-xl bg-pine px-4 py-3 font-semibold text-white">
              {isSignup ? 'Criar conta' : 'Entrar'}
            </button>
            <button
              type="button"
              onClick={() => loginGoogle()}
              className="w-full rounded-xl border border-ink/15 px-4 py-3 font-semibold"
            >
              Continuar com Google
            </button>
            <button
              type="button"
              className="text-sm text-pine underline"
              onClick={() => setIsSignup((v) => !v)}
            >
              {isSignup ? 'Já tenho conta' : 'Criar conta com e-mail'}
            </button>
          </form>
        ) : (
          <div className="mt-8 space-y-3">
            <p className="text-sm text-ink/70">
              Modo de desenvolvimento: autenticação de teste (Bearer test:user_id).
            </p>
            <button
              type="button"
              onClick={quickDemo}
              className="w-full rounded-xl bg-pine px-4 py-3 font-semibold text-white"
            >
              Criar grupo demo e continuar
            </button>
            <div className="flex gap-2">
              <input
                className="flex-1 rounded-xl border border-ink/10 bg-snow px-3 py-2 text-sm"
                placeholder="ID do usuário de teste"
                value={testUserId}
                onChange={(e) => setTestUserId(e.target.value)}
              />
              <button
                type="button"
                className="rounded-xl bg-berry px-4 py-2 font-semibold text-white"
                onClick={() => loginTest(testUserId)}
              >
                Entrar
              </button>
            </div>
            {error && <p className="text-sm text-berry">{error}</p>}
            <Link to="/faq" className="block text-sm text-pine underline">
              Ver FAQ
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
