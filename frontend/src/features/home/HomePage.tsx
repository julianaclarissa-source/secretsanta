import { Bell, MessageCircle, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Assignment, Group, Notification } from '../../api/types'
import { GroupFormModal, emptyGroupForm, formToPayload } from '../../components/GroupFormModal'
import { HoldToReveal } from '../../components/reveal/HoldToReveal'
import { formatDateTime } from '../../lib/dateFormat'
import { useAuth } from '../auth/AuthContext'

function noteStyle(n: Notification) {
  const t = `${n.type} ${n.title} ${n.body}`.toLowerCase()
  if (t.includes('cancel') || n.type.includes('cancel') || n.type.includes('removed')) {
    return { emoji: '🛑', className: 'border-berry/20 bg-red-50 text-berry' }
  }
  if (t.includes('sorteio') || n.type.includes('draw') || t.includes('drawn')) {
    return { emoji: '🎉', className: 'border-forest/20 bg-emerald-50 text-forest' }
  }
  if (n.type.includes('wishlist')) {
    return { emoji: '🎁', className: 'border-amber-200 bg-amber-50 text-amber-900' }
  }
  if (n.type.includes('chat') || n.type.includes('invite')) {
    return { emoji: '💬', className: 'border-[#ced0d4] bg-white text-ink' }
  }
  return { emoji: '🔔', className: 'border-[#ced0d4] bg-white text-ink' }
}

function statusLabel(s: string) {
  if (s === 'drawn') return 'Sorteado'
  if (s === 'active') return 'Ativo'
  if (s === 'draft') return 'Rascunho'
  return s
}

function ActiveGroupCard({
  group,
  assignment,
  notes,
  onReveal,
}: {
  group: Group
  assignment: Assignment | null
  notes: Notification[]
  onReveal: () => Promise<void>
}) {
  const groupNotes = notes.filter((n) => n.group_id === group.id).slice(0, 3)

  return (
    <article className="panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e4e6eb] bg-white px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold text-ink">{group.name}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {statusLabel(group.status)}
            {group.draw_at ? ` · Sorteio ${formatDateTime(group.draw_at, false)}` : ''}
          </p>
        </div>
        <span className="status-pill bg-mist text-forest">{statusLabel(group.status)}</span>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="rounded-xl border border-[#e4e6eb] bg-[#f0f2f5]/40 p-3">
          <HoldToReveal compact assignment={assignment} onFirstReveal={onReveal} />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
                Últimas do grupo
              </p>
              <Link to="/sino" className="text-xs font-bold text-berry underline">
                Ver Sino
              </Link>
            </div>
            <ul className="space-y-1.5">
              {groupNotes.map((n) => {
                const s = noteStyle(n)
                return (
                  <li key={n.id} className={`rounded-lg border px-2.5 py-1.5 text-xs ${s.className}`}>
                    <span className="font-bold">
                      {s.emoji} {n.title}
                    </span>
                  </li>
                )
              })}
              {groupNotes.length === 0 && (
                <li className="rounded-lg border border-dashed border-[#ced0d4] px-2.5 py-3 text-xs text-muted">
                  Sem notificações recentes neste grupo.
                </li>
              )}
            </ul>
          </div>

          <div className="mt-auto flex flex-wrap gap-2">
            <Link
              to={`/chat`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#e4e6eb] px-3 py-1.5 text-xs font-bold text-ink hover:bg-[#d8dadf]"
            >
              <MessageCircle size={14} /> Chat
            </Link>
            <Link
              to="/grupo"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#e4e6eb] px-3 py-1.5 text-xs font-bold text-ink hover:bg-[#d8dadf]"
            >
              <Users size={14} /> Ver grupo
            </Link>
            <Link
              to="/sino"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#e4e6eb] px-3 py-1.5 text-xs font-bold text-ink hover:bg-[#d8dadf]"
            >
              <Bell size={14} /> Notificações
            </Link>
            <Link
              to="/perfil"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#ced0d4] bg-white px-3 py-1.5 text-xs font-bold text-ink hover:bg-[#f0f2f5]"
            >
              Lista de desejos
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}

export function HomePage() {
  const { user, refresh } = useAuth()
  const [groups, setGroups] = useState<Group[]>([])
  const [assignments, setAssignments] = useState<Record<string, Assignment | null>>({})
  const [notes, setNotes] = useState<Notification[]>([])
  const [inviteCode, setInviteCode] = useState('')
  const [msg, setMsg] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  const active = useMemo(
    () => groups.filter((g) => ['draft', 'active', 'drawn'].includes(g.status)),
    [groups],
  )

  async function load() {
    const g = await api<Group[]>('/groups')
    setGroups(g)
    const n = await api<Notification[]>('/notifications')
    setNotes(n)
    const actives = g.filter((x) => ['draft', 'active', 'drawn'].includes(x.status))
    const map: Record<string, Assignment | null> = {}
    await Promise.all(
      actives.map(async (gr) => {
        try {
          map[gr.id] = await api<Assignment>(`/groups/${gr.id}/my-assignment`)
        } catch {
          map[gr.id] = null
        }
      }),
    )
    setAssignments(map)
  }

  useEffect(() => {
    load().catch(() => undefined)
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    if (code) {
      setInviteCode(code.toUpperCase())
      api('/groups/accept', {
        method: 'POST',
        body: JSON.stringify({ invite_code: code }),
      })
        .then(async () => {
          setMsg('Você entrou no grupo pelo link de convite!')
          window.history.replaceState({}, '', '/')
          await load()
        })
        .catch(() => undefined)
    }
  }, [])

  async function acceptCode() {
    try {
      await api('/groups/accept', {
        method: 'POST',
        body: JSON.stringify({ invite_code: inviteCode }),
      })
      setInviteCode('')
      await load()
      setMsg('Você entrou no grupo!')
    } catch (e: unknown) {
      setMsg((e as { message?: string }).message || 'Código inválido')
    }
  }

  const createJoinCard = (
    <article className={`panel p-4 ${active.length === 0 ? '' : 'md:p-5'}`}>
      <h2 className="font-display text-lg font-bold text-ink">
        {active.length === 0 ? 'Comece por aqui' : 'Novo grupo ou entrar'}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {active.length === 0
          ? 'Crie um grupo ou entre com o código que alguém compartilhou com você.'
          : 'Crie outro grupo ou entre em um convite.'}
      </p>
      <div className={`mt-3 grid gap-3 ${active.length === 0 ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="btn-primary text-left"
        >
          Criar novo grupo
        </button>
        <div className="rounded-xl border border-[#e4e6eb] bg-[#f0f2f5] p-3">
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
            Entrar em um grupo
          </p>
          <div className="mt-2 flex gap-2">
            <input
              className="field bg-white"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Código do convite"
            />
            <button type="button" onClick={acceptCode} className="btn-accent px-3 text-sm">
              Entrar
            </button>
          </div>
        </div>
      </div>
      {active.length === 0 && (
        <Link to="/perfil" className="mt-3 inline-block text-sm font-bold text-forest underline">
          Atualizar meu perfil
        </Link>
      )}
    </article>
  )

  return (
    <div className="space-y-5">
      <section className="flex items-center gap-3">
        {user?.photo_url ? (
          <img
            src={user.photo_url}
            alt=""
            className="h-14 w-14 rounded-full object-cover ring-2 ring-white shadow-sm"
          />
        ) : (
          <div className="grid h-14 w-14 place-items-center rounded-full bg-[#e4e6eb] font-display text-xl font-bold text-forest ring-2 ring-white">
            {(user?.nickname || '?').slice(0, 1).toUpperCase()}
          </div>
        )}
        <div>
          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
            Olá, {user?.nickname || 'participante'}
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            Seus grupos, revelação e atalhos — tudo em um lugar.
          </p>
        </div>
      </section>

      {active.length === 0 ? (
        createJoinCard
      ) : (
        <>
          <div className="space-y-4">
            {active.map((g) => (
              <ActiveGroupCard
                key={g.id}
                group={g}
                assignment={assignments[g.id] ?? null}
                notes={notes}
                onReveal={async () => {
                  const a = await api<Assignment>(`/groups/${g.id}/my-assignment/reveal`, {
                    method: 'POST',
                  })
                  setAssignments((prev) => ({ ...prev, [g.id]: a }))
                  await refresh()
                }}
              />
            ))}
          </div>
          {createJoinCard}
        </>
      )}

      {msg && <p className="text-sm font-semibold text-forest">{msg}</p>}

      <GroupFormModal
        open={createOpen}
        title="Criar novo grupo"
        submitLabel="Criar grupo"
        initial={emptyGroupForm()}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (form) => {
          await api('/groups', {
            method: 'POST',
            body: JSON.stringify(formToPayload(form)),
          })
          setMsg('Grupo criado!')
          await load()
        }}
      />
    </div>
  )
}
