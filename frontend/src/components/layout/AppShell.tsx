import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Group, Notification } from '../../api/types'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold tracking-tight transition duration-150 ${
    isActive ? 'bg-mist text-ink' : 'text-muted hover:bg-frost hover:text-ink'
  }`

export function AppShell() {
  const { user, logout } = useAuth()
  const [unread, setUnread] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)
  const [hasActive, setHasActive] = useState(true)

  useEffect(() => {
    if (!user) return
    api<Notification[]>('/notifications')
      .then((n) => setUnread(n.filter((x) => !x.read).length))
      .catch(() => undefined)
    api<Group[]>('/groups')
      .then((g) => {
        setIsAdmin(g.some((x) => x.my_role === 'admin'))
        setHasActive(g.some((x) => ['draft', 'active', 'drawn'].includes(x.status)))
      })
      .catch(() => undefined)
  }, [user])

  return (
    <div className="app-surface flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-snow/92 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 justify-self-start">
            <span className="brand-mark" aria-hidden>
              AS
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              <span className="text-forest">Amigo</span>{' '}
              <span className="text-berry">Secreto</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 justify-self-center md:flex">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/chat" className={linkClass}>
              Chat
            </NavLink>
            <NavLink to="/grupo" className={linkClass}>
              Grupos
            </NavLink>
            <NavLink to="/perfil" className={linkClass}>
              Meu perfil
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                Admin
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-1.5 justify-self-end sm:gap-2">
            {user && (
              <Link
                to="/perfil"
                className="flex max-w-[10rem] items-center gap-2 rounded-lg px-1.5 py-1 transition hover:bg-frost sm:max-w-[14rem]"
                title={user.email || user.nickname}
              >
                {user.photo_url ? (
                  <img
                    src={user.photo_url}
                    alt=""
                    className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-line"
                  />
                ) : (
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist text-xs font-bold text-pine">
                    {(user.nickname || user.email || '?').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden min-w-0 sm:block">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {user.nickname || 'Participante'}
                  </span>
                  {user.email && (
                    <span className="block truncate text-[11px] text-muted">{user.email}</span>
                  )}
                </span>
              </Link>
            )}
            <Link
              to="/sino"
              className="relative rounded-lg px-2.5 py-1.5 text-sm font-semibold text-muted transition hover:bg-frost hover:text-ink"
            >
              Sino
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-berry px-1 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-lg px-2 py-1 text-xs font-bold text-muted transition hover:text-ink"
            >
              Sair
            </button>
          </div>
        </div>
        {!hasActive && (
          <div className="border-t border-amber-200/80 bg-amber-50/90 px-4 py-2 text-center text-sm text-amber-900">
            Você não tem grupo ativo.{' '}
            <Link to="/" className="font-bold underline">
              Criar grupo
            </Link>
          </div>
        )}
        <nav className="flex justify-center gap-1 overflow-x-auto border-t border-mist px-2 py-1 md:hidden">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/chat" className={linkClass}>
            Chat
          </NavLink>
          <NavLink to="/grupo" className={linkClass}>
            Grupos
          </NavLink>
          <NavLink to="/perfil" className={linkClass}>
            Perfil
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}
        </nav>
      </header>

      <main className="relative mx-auto w-full max-w-6xl flex-1 px-4 py-6 animate-fadeUp">
        <Outlet />
      </main>

      <footer className="mt-auto border-t border-line/80 bg-snow/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
          <p className="font-display font-bold text-ink">
            <span className="text-forest">Amigo</span> <span className="text-berry">Secreto</span>
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/sobre" className="hover:text-ink">
              Sobre o Site
            </Link>
            <Link to="/faq" className="hover:text-ink">
              Ajuda / FAQ
            </Link>
            <Link to="/contato" className="hover:text-ink">
              Contato
            </Link>
            <Link to="/privacidade" className="hover:text-ink">
              Privacidade & Cookies
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
