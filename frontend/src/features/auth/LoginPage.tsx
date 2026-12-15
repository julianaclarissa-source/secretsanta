import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { api } from '../../api/client'
import { SeasonalEmojiSandbox } from '../../components/SeasonalEmojiSandbox'

function HandArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 80 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M4 22 C 22 8, 48 6, 68 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 6"
      />
      <path
        d="M60 10 L72 20 L58 28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PostItFlow() {
  const steps = [
    {
      tone: 'postit postit-red',
      title: 'Liste o que você quer',
      body: 'Monte desejos com links e fotos — quem te tirou acerta o presente.',
      rotate: '-rotate-1',
    },
    {
      tone: 'postit postit-white',
      title: 'Revelação no toque',
      body: 'O nome sorteado fica escondido até você segurar — surpresa protegida.',
      rotate: 'rotate-1',
    },
    {
      tone: 'postit postit-green',
      title: 'Converse no grupo',
      body: 'Pistas anônimas e chat sem estragar a brincadeira.',
      rotate: '-rotate-[0.5deg]',
    },
  ]

  return (
    <section className="relative z-10 mx-auto max-w-5xl px-4 pb-20 pt-6">
      <p className="mb-8 text-center text-[11px] font-bold uppercase tracking-[0.28em] text-muted">
        Como funciona
      </p>
      <div className="relative flex flex-col items-center gap-6 md:flex-row md:items-stretch md:justify-center md:gap-2">
        {steps.map((step, i) => (
          <div key={step.title} className="flex flex-col items-center md:flex-row md:items-center">
            <article
              className={`${step.tone} ${step.rotate} w-full max-w-[220px] hover:-translate-y-0.5 hover:shadow-soft`}
            >
              <p className="font-display text-lg font-extrabold leading-snug text-ink">{step.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/75">{step.body}</p>
            </article>
            {i < steps.length - 1 && (
              <>
                <HandArrow className="my-1 h-8 w-14 text-berry/55 md:hidden" />
                <HandArrow className="mx-1 hidden h-10 w-16 shrink-0 text-berry/55 md:block" />
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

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

  function openAuth(signup = false) {
    setIsSignup(signup)
    setOpen(true)
    setError('')
  }

  return (
    <div className="app-surface relative min-h-screen overflow-hidden">
      <SeasonalEmojiSandbox fillRatio={0.65} density={48} className="z-0 opacity-80" />

      <header className="relative z-40 sticky top-0 border-b border-line/80 bg-snow/90 backdrop-blur-md">
        <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/login" className="flex items-center gap-2">
            <span className="brand-mark" aria-hidden>
              AS
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              <span className="text-forest">Amigo</span>{' '}
              <span className="text-berry">Secreto</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/faq" className="hidden text-sm font-semibold text-muted hover:text-ink sm:inline">
              Ajuda
            </Link>
            <button
              ref={buttonRef}
              type="button"
              className="text-sm font-bold text-forest underline decoration-pine/40 underline-offset-4 hover:text-pineDeep"
              onClick={() => openAuth(false)}
            >
              Já tenho conta
            </button>
          </div>

          {open && (
            <div
              ref={panelRef}
              className="absolute right-4 top-[calc(100%+8px)] z-50 w-[min(100vw-2rem,22rem)] panel p-4 animate-fadeUp"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-ink">
                  {isSignup ? 'Criar conta' : 'Entrar'}
                </h3>
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-frost"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar"
                >
                  ✕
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
                {error && <p className="text-sm text-berryDeep">{error}</p>}
                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {busy ? 'Aguarde…' : isSignup ? 'Criar conta' : 'Entrar'}
                </button>
              </form>

              <div className="my-3 flex items-center gap-2 text-xs text-muted">
                <span className="h-px flex-1 bg-mist" />
                ou
                <span className="h-px flex-1 bg-mist" />
              </div>

              {providers.google || providers.facebook ? (
                <div className="space-y-2">
                  {providers.google && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onSocial('google')}
                      className="btn-ghost w-full btn-sm"
                    >
                      Continuar com Google
                    </button>
                  )}
                  {providers.facebook && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onSocial('facebook')}
                      className="btn-ghost w-full btn-sm"
                    >
                      Continuar com Facebook
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[11px] leading-snug text-muted">
                  Login social (Google/Facebook) ainda não está configurado. Use e-mail e senha.
                </p>
              )}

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
                  className="mt-3 w-full text-center text-xs font-medium text-muted hover:text-ink"
                >
                  {busy ? 'Preparando demo…' : 'Experimentar demo'}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto max-w-4xl px-4 pb-6 pt-20 text-center animate-fadeUp">
          <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-6xl md:text-7xl">
            Amigo Secreto
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg font-medium leading-snug text-berry sm:text-xl">
            A surpresa começa no sorteio. A diversão continua no grupo.
          </p>
          <p className="mx-auto mt-3 max-w-md text-base text-muted">
            Revelação protegida, chat do grupo e listas de desejos — com a seriedade de um produto
            premium.
          </p>
          <button type="button" className="btn-primary btn-lg mt-9" onClick={() => openAuth(false)}>
            Começar
          </button>
        </section>

        <PostItFlow />
      </main>

      <footer className="relative z-10 border-t border-line/80 bg-snow/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
          <p className="font-display font-bold text-ink">
            <span className="text-forest">Amigo</span> <span className="text-berry">Secreto</span>
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/sobre" className="hover:text-ink">
              Sobre
            </Link>
            <Link to="/faq" className="hover:text-ink">
              Ajuda
            </Link>
            <Link to="/contato" className="hover:text-ink">
              Contato
            </Link>
            <Link to="/privacidade" className="hover:text-ink">
              Privacidade
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
