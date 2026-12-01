import { Bell, Gift, Home, Settings, Shield, User, Users } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Group, Notification } from '../../api/types'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'text-pine border-b-2 border-pine' : 'text-ink/70 hover:text-ink'
  }`

export function AppShell() {
  const { user, logout } = useAuth()
  const [unread, setUnread] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!user) return
    api<Notification[]>('/notifications')
      .then((n) => setUnread(n.filter((x) => !x.read).length))
      .catch(() => undefined)
    api<Group[]>('/groups')
      .then((g) => setIsAdmin(g.some((x) => x.my_role === 'admin')))
      .catch(() => undefined)
  }, [user])

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-snow/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="font-display text-2xl font-bold text-pineDeep tracking-tight">
            Amigo Secreto
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            <NavLink to="/" end className={linkClass}>
              <span className="inline-flex items-center gap-1"><Home size={16} /> Home</span>
            </NavLink>
            <NavLink to="/grupo" className={linkClass}>
              <span className="inline-flex items-center gap-1"><Users size={16} /> Grupo Info</span>
            </NavLink>
            <NavLink to="/perfil" className={linkClass}>
              <span className="inline-flex items-center gap-1"><Gift size={16} /> Meu Perfil</span>
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                <span className="inline-flex items-center gap-1"><Shield size={16} /> Admin</span>
              </NavLink>
            )}
            <NavLink to="/user" className={linkClass}>
              <span className="inline-flex items-center gap-1"><User size={16} /> User</span>
            </NavLink>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/sino" className="relative rounded-full p-2 hover:bg-mist" aria-label="Notificações">
              <Bell size={20} />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-berry px-1 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="text-xs font-semibold text-ink/60 hover:text-ink"
            >
              Sair
            </button>
          </div>
        </div>
        <nav className="flex md:hidden gap-1 overflow-x-auto border-t border-ink/5 px-2 py-1">
          <NavLink to="/" end className={linkClass}>Home</NavLink>
          <NavLink to="/grupo" className={linkClass}>Grupo</NavLink>
          <NavLink to="/perfil" className={linkClass}>Perfil</NavLink>
          {isAdmin && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
          <NavLink to="/user" className={linkClass}>User</NavLink>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 animate-fadeUp">
        <Outlet />
      </main>

      <footer className="border-t border-ink/10 bg-pineDeep text-snow">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm">
          <p className="font-display text-lg">Amigo Secreto</p>
          <div className="flex flex-wrap gap-4 text-snow/80">
            <Link to="/sobre" className="hover:text-white">Sobre o Site</Link>
            <Link to="/faq" className="hover:text-white">Ajuda / FAQ</Link>
            <Link to="/contato" className="hover:text-white">Contato</Link>
            <Link to="/privacidade" className="hover:text-white">Privacidade & Cookies</Link>
          </div>
          <Settings className="opacity-0" size={1} />
        </div>
      </footer>
    </div>
  )
}
