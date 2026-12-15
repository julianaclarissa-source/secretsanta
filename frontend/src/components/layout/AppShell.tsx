import { Bell, Gift, Home, MessageCircle, Shield, Users } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Group, Notification } from '../../api/types'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-2 text-sm font-bold transition ${
    isActive ? 'bg-[#e4e6eb] text-[#050505]' : 'text-[#65676b] hover:bg-[#f0f2f5] hover:text-[#050505]'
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
    <div className="flex min-h-screen flex-col bg-[#f0f2f5]">
      <header className="sticky top-0 z-40 border-b border-[#ced0d4] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-berry text-white">
              <Gift size={16} />
            </span>
            <span className="font-display text-lg font-bold">
              <span className="text-forest">Amigo</span>{' '}
              <span className="text-berry">Secreto</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={linkClass}>
              <span className="inline-flex items-center gap-1.5"><Home size={15} /> Home</span>
            </NavLink>
            <NavLink to="/chat" className={linkClass}>
              <span className="inline-flex items-center gap-1.5"><MessageCircle size={15} /> Chat</span>
            </NavLink>
            <NavLink to="/grupo" className={linkClass}>
              <span className="inline-flex items-center gap-1.5"><Users size={15} /> Grupos</span>
            </NavLink>
            <NavLink to="/perfil" className={linkClass}>
              <span className="inline-flex items-center gap-1.5"><Gift size={15} /> Meu perfil</span>
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                <span className="inline-flex items-center gap-1.5"><Shield size={15} /> Admin</span>
              </NavLink>
            )}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/sino"
              className="relative rounded-full p-2 text-muted hover:bg-[#f0f2f5] hover:text-ink"
              aria-label="Central de notificações"
            >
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
              className="rounded-full px-2 py-1 text-xs font-bold text-muted hover:text-ink"
            >
              Sair
            </button>
          </div>
        </div>
        {!hasActive && (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
            Você não tem grupo ativo.{' '}
            <Link to="/" className="font-bold underline">
              Criar Grupo
            </Link>
          </div>
        )}
        <nav className="flex gap-1 overflow-x-auto border-t border-[#e4e6eb] px-2 py-1 md:hidden">
          <NavLink to="/" end className={linkClass}>Home</NavLink>
          <NavLink to="/chat" className={linkClass}>Chat</NavLink>
          <NavLink to="/grupo" className={linkClass}>Grupos</NavLink>
          <NavLink to="/perfil" className={linkClass}>Perfil</NavLink>
          {isAdmin && <NavLink to="/admin" className={linkClass}>Admin</NavLink>}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 animate-fadeUp">
        <Outlet />
      </main>

      <footer className="mt-auto border-t border-[#ced0d4] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
          <p className="font-display font-bold text-ink">
            <span className="text-forest">Amigo</span> <span className="text-berry">Secreto</span>
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/sobre" className="hover:text-ink">Sobre o Site</Link>
            <Link to="/faq" className="hover:text-ink">Ajuda / FAQ</Link>
            <Link to="/contato" className="hover:text-ink">Contato</Link>
            <Link to="/privacidade" className="hover:text-ink">Privacidade & Cookies</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
