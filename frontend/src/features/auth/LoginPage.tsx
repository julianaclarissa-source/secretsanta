import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Gift, Heart, MessageCircle, Shield, X } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { api } from '../../api/client'

export function LoginPage() {
  const {
    user,
    loading,
    providers,
    loginEmail,
    signupEmail,
    loginGoogle,
    loginFacebook,
    loginTest,
  } = useAuth()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [isSignup, setIsSignup] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      const t = e.target as Node
      if (panelRef.current?.contains(t) || buttonRef.current?.contains(t)) return
      setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!loading && user) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isSignup) await signupEmail(email, password, nickname || email.split('@')[0])
      else await loginEmail(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login')
    } finally {
      setBusy(false)
    }
  }

  async function onSocial(kind: 'google' | 'facebook') {
    setError('')
    setBusy(true)
    try {
      if (kind === 'google') await loginGoogle()
      else await loginFacebook()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login social')
    } finally {
      setBusy(false)
    }
  }

  async function quickDemo() {
    setError('')
    setBusy(true)
    try {
      const seeded = await api<{ admin_id: string }>('/seed/demo', {
        method: 'POST',
        body: JSON.stringify({ n_bots: 8, state: 'pre_draw', with_exclusions: true }),
      })
      await loginTest(seeded.admin_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no demo')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f0f2f5]">
      <header className="sticky top-0 z-40 border-b border-[#ced0d4] bg-white">
        <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/login" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-berry text-white">
              <Gift size={18} />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              <span className="text-forest">Amigo</span>{' '}
              <span className="text-berry">Secreto</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/faq" className="hidden text-sm font-semibold text-muted hover:text-ink sm:inline">
              Ajuda
            </Link>
            <button
              ref={buttonRef}
              type="button"
              className="btn-primary py-2 px-4 text-sm"
              onClick={() => {
                setOpen((v) => !v)
                setError('')
              }}
            >
              Entrar
            </button>
          </div>

          {open && (
            <div
              ref={panelRef}
              className="absolute right-4 top-[calc(100%+8px)] z-50 w-[min(100vw-2rem,22rem)] rounded-2xl border border-[#ced0d4] bg-white p-4 shadow-lg animate-fadeUp"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-ink">
                  {isSignup ? 'Criar conta' : 'Entrar'}
                </h3>
                <button
                  type="button"
                  className="rounded-full p-1 text-[#65676b] hover:bg-[#f0f2f5]"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar"
                >
                  <X size={16} />
                </button>
              </div>

              <form className="space-y-2.5" onSubmit={onSubmit}>
                {isSignup && (
                  <input
                    className="field"
                    placeholder="Apelido"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    autoComplete="nickname"
                  />
                )}
                <input
                  className="field"
                  placeholder="E-mail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
                <input
                  className="field"
                  placeholder="Senha (mín. 6)"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                />
                {error && <p className="text-sm text-berry">{error}</p>}
                <button type="submit" disabled={busy} className="btn-primary w-full py-2.5 text-sm">
                  {busy ? 'Aguarde…' : isSignup ? 'Criar conta' : 'Entrar'}
                </button>
              </form>

              <div className="my-3 flex items-center gap-2 text-xs text-[#65676b]">
                <span className="h-px flex-1 bg-[#e4e6eb]" />
                ou
                <span className="h-px flex-1 bg-[#e4e6eb]" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSocial('google')}
                  className="btn-ghost w-full py-2 text-sm"
                >
                  Continuar com Google
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSocial('facebook')}
                  className="btn-ghost w-full py-2 text-sm"
                >
                  Continuar com Facebook
                </button>
                {!providers.google && (
                  <p className="text-[11px] leading-snug text-[#65676b]">
                    Google/Facebook ficam ativos quando o Supabase (OAuth) estiver configurado. Por
                    agora use e-mail e senha.
                  </p>
                )}
              </div>

              <button
                type="button"
                className="mt-3 w-full text-center text-sm font-semibold text-forest underline"
                onClick={() => {
                  setIsSignup((v) => !v)
                  setError('')
                }}
              >
                {isSignup ? 'Já tenho conta — entrar' : 'Criar conta com e-mail'}
              </button>

              {providers.demo && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={quickDemo}
                  className="mt-3 w-full rounded-xl border border-dashed border-[#ced0d4] px-3 py-2 text-xs font-semibold text-[#65676b] hover:bg-[#f0f2f5]"
                >
                  {busy ? 'Preparando demo…' : 'Entrar com grupo demo (teste)'}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-4xl px-4 pb-10 pt-14 text-center animate-fadeUp">
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">
            A surpresa começa no sorteio.
            <span className="mt-2 block text-berry">A diversão continua no grupo.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted sm:text-lg">
            Revelação protegida, chat do grupo e listas de desejos no mesmo lugar.
          </p>
          <button
            type="button"
            className="btn-primary mt-6"
            onClick={() => {
              setOpen(true)
              setError('')
            }}
          >
            Entrar ou criar conta
          </button>
        </section>

        <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-14 sm:grid-cols-3">
          {[
            {
              icon: Heart,
              title: 'Liste o que você quer',
              body: 'Monte sua lista de desejos com links e fotos para quem te tirou acertar o presente.',
            },
            {
              icon: Shield,
              title: 'Revelação só no toque',
              body: 'Hold-to-reveal: o nome sorteado fica oculto na tela até você segurar o botão.',
            },
            {
              icon: MessageCircle,
              title: 'Converse no fórum',
              body: 'Mande pistas anônimas ou mensagens no chat do grupo sem estragar a surpresa.',
            },
          ].map((item) => (
            <article key={item.title} className="panel p-5 text-left">
              <item.icon className="text-berry" size={28} />
              <h2 className="mt-3 font-display text-lg font-bold text-ink">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{item.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t border-[#ced0d4] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
          <p className="font-display font-bold text-ink">
            <span className="text-forest">Amigo</span> <span className="text-berry">Secreto</span>
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/sobre" className="hover:text-ink">Sobre</Link>
            <Link to="/faq" className="hover:text-ink">Ajuda</Link>
            <Link to="/contato" className="hover:text-ink">Contato</Link>
            <Link to="/privacidade" className="hover:text-ink">Privacidade</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
