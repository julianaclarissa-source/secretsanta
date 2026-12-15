import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Assignment, Group, Notification } from '../../api/types'
import { GroupFormModal, emptyGroupForm, formToPayload } from '../../components/GroupFormModal'
import { HoldToReveal } from '../../components/reveal/HoldToReveal'
import { SeasonalEmojiSandbox } from '../../components/SeasonalEmojiSandbox'
import { formatDateTime } from '../../lib/dateFormat'
import { marks, noteMark } from '../../lib/marks'
import { useAuth } from '../auth/AuthContext'

function noteStyle(n: Notification) {
  const key = noteMark(n.type, n.title, n.body)
  if (key === 'cancel') {
    return { emoji: marks.cancel, className: 'border-berry/25 bg-red-50/80 text-berryDeep' }
  }
  if (key === 'party') {
    return { emoji: marks.party, className: 'border-mint/40 bg-mintSoft/60 text-pineDeep' }
  }
  if (key === 'wishlist') {
    return { emoji: marks.wishlist, className: 'border-amber-200 bg-amber-50/80 text-amber-900' }
  }
  if (key === 'chat') {
    return { emoji: marks.chat, className: 'border-line bg-snow text-ink' }
  }
  return { emoji: marks.bell, className: 'border-line bg-snow text-ink' }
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
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-mist bg-snow/60 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold text-ink">{group.name}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {statusLabel(group.status)}
            {group.draw_at ? ` · Sorteio ${formatDateTime(group.draw_at, false)}` : ''}
          </p>
        </div>
        <span className="status-pill bg-mintSoft text-pineDeep">{statusLabel(group.status)}</span>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="rounded-xl border border-dashed border-line bg-frost/40 p-3">
          <HoldToReveal compact assignment={assignment} onFirstReveal={onReveal} />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">
              Últimas do grupo
            </p>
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
                <li className="rounded-lg border border-dashed border-line px-2.5 py-3 text-xs text-muted">
                  Sem notificações recentes neste grupo.
                </li>
              )}
            </ul>
          </div>

          <div className="mt-auto flex flex-wrap gap-2">
            <Link to="/chat" className="chip">
              <span aria-hidden>{marks.chat}</span> Chat
            </Link>
            <Link to="/grupo" className="chip">
              <span aria-hidden>{marks.groups}</span> Ver grupo
            </Link>
            <Link to="/sino" className="chip">
              <span aria-hidden>{marks.bell}</span> Sino
            </Link>
            <Link to="/perfil" className="chip border border-line bg-snow">
              <span aria-hidden>{marks.wishlist}</span> Desejos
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
    <article className={`panel relative z-10 p-4 ${active.length === 0 ? '' : 'md:p-5'}`}>
      <h2 className="font-display text-lg font-bold text-ink">
        {active.length === 0 ? 'Comece por aqui' : 'Novo grupo'}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {active.length === 0
          ? 'Crie um grupo ou use o código que alguém compartilhou com você.'
          : 'Crie outro grupo ou use um convite.'}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
          <span aria-hidden>{marks.create}</span> Criar grupo
        </button>
        <div className="rounded-xl border border-line bg-frost/50 p-3">
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Usar convite</p>
          <div className="mt-2 flex gap-2">
            <input
              className="field bg-snow"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Código do convite"
            />
            <button type="button" onClick={acceptCode} className="btn-accent btn-sm shrink-0">
              Participar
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
    <div className="relative min-h-[70vh]">
      <SeasonalEmojiSandbox className="z-0 opacity-90" />

      <div className="relative z-10 space-y-5">
        <section className="flex items-center gap-3">
          {user?.photo_url ? (
            <img
              src={user.photo_url}
              alt=""
              className="h-14 w-14 rounded-full object-cover ring-2 ring-snow shadow-sm"
            />
          ) : (
            <div className="grid h-14 w-14 place-items-center rounded-full bg-mist font-display text-xl font-bold text-forest ring-2 ring-snow">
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
      </div>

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
