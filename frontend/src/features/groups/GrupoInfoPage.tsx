import { MoreHorizontal, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../api/client'
import type { Assignment, Group, Member } from '../../api/types'
import {
  GroupFormModal,
  emptyGroupForm,
  formToPayload,
  type GroupFormValues,
} from '../../components/GroupFormModal'
import { HoldToReveal } from '../../components/reveal/HoldToReveal'
import { formatDateTime } from '../../lib/dateFormat'
import { parseWishlist } from '../../lib/wishlist'

function statusLabel(s: string) {
  if (s === 'accepted') return 'Confirmado'
  if (s === 'invited') return 'Pendente'
  if (s === 'not_confirmed') return 'Não confirmado'
  if (s === 'removed') return 'Removido'
  if (s === 'drawn') return 'Sorteado'
  if (s === 'active') return 'Ativo'
  if (s === 'completed') return 'Concluído'
  if (s === 'cancelled') return 'Cancelado'
  return s
}

function WishlistCell({ raw }: { raw?: string }) {
  const items = parseWishlist(raw)
  if (!items.length) return <span className="text-muted">—</span>
  return (
    <ul className="space-y-1 text-sm">
      {items.slice(0, 4).map((it, i) => (
        <li key={i} className="truncate">
          {it.url ? (
            <a href={it.url} target="_blank" rel="noreferrer" className="text-forest underline">
              {it.text || it.url}
            </a>
          ) : (
            it.text
          )}
        </li>
      ))}
      {items.length > 4 && <li className="text-xs text-muted">+{items.length - 4} itens</li>}
    </ul>
  )
}

export function GrupoInfoPage() {
  const [groups, setGroups] = useState<Group[]>([])
  const [gid, setGid] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [q, setQ] = useState('')
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [pairs, setPairs] = useState<
    { giver: { nickname: string }; receiver: { nickname: string } }[] | null
  >(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [cloneOpen, setCloneOpen] = useState(false)
  const [cloneInitial, setCloneInitial] = useState<GroupFormValues>(emptyGroupForm())
  const [cloneSourceId, setCloneSourceId] = useState('')
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  async function loadGroups(preferId?: string) {
    const g = await api<Group[]>('/groups')
    setGroups(g)
    const active = g.find((x) => ['draft', 'active', 'drawn'].includes(x.status))
    const next = preferId || gid || active?.id || g[0]?.id || ''
    setGid(next)
    return g
  }

  useEffect(() => {
    loadGroups().catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!gid) {
      setMembers([])
      setAssignment(null)
      setPairs(null)
      return
    }
    api<Member[]>(`/groups/${gid}/members`).then(setMembers)
    api<Assignment>(`/groups/${gid}/my-assignment`)
      .then(setAssignment)
      .catch(() => setAssignment(null))
    api(`/groups/${gid}/pair-map`)
      .then((p) => setPairs(p as typeof pairs))
      .catch(() => setPairs(null))
  }, [gid])

  useEffect(() => {
    if (!menuFor) return
    function onDoc(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuFor(null)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [menuFor])

  const current = groups.find((g) => g.id === gid)
  const activeGroups = useMemo(
    () => groups.filter((g) => ['draft', 'active', 'drawn'].includes(g.status)),
    [groups],
  )
  const pastGroups = useMemo(
    () => groups.filter((g) => !['draft', 'active', 'drawn'].includes(g.status)),
    [groups],
  )

  const filtered = members
    .filter((m) => m.status !== 'removed')
    .filter((m) => m.profile.nickname.toLowerCase().includes(q.toLowerCase()))

  function openClone(g: Group) {
    setCloneSourceId(g.id)
    setCloneInitial(emptyGroupForm(`Cópia de ${g.name}`))
    setCloneOpen(true)
    setMenuFor(null)
  }

  function GroupList({ title, items }: { title: string; items: Group[] }) {
    if (!items.length) return null
    return (
      <div className="mt-4">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">{title}</p>
        <ul className="mt-2 space-y-1 text-sm">
          {items.map((g, idx) => (
            <li key={g.id} className="relative">
              <div
                className={`flex items-start gap-1 rounded-lg ${
                  g.id === gid ? 'bg-[#e4e6eb] text-ink' : 'text-muted hover:bg-[#f0f2f5]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setGid(g.id)}
                  className="min-w-0 flex-1 px-2 py-2 text-left"
                >
                  <span className="font-semibold">
                    {idx + 1}. {g.name}
                  </span>
                  <span className="mt-0.5 block text-[11px] opacity-70">
                    {statusLabel(g.status)} · {formatDateTime(g.created_at, false)}
                  </span>
                </button>
                <button
                  type="button"
                  className="mt-1 rounded-md p-1.5 text-[#65676b] hover:bg-white/80"
                  aria-label="Mais opções"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuFor((cur) => (cur === g.id ? null : g.id))
                  }}
                >
                  <MoreHorizontal size={16} />
                </button>
              </div>
              {menuFor === g.id && (
                <div
                  ref={menuRef}
                  className="absolute right-0 z-20 mt-1 w-44 rounded-xl border border-[#ced0d4] bg-white py-1 shadow-lg"
                >
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-[#f0f2f5]"
                    onClick={() => openClone(g)}
                  >
                    Clonar / copiar grupo
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
      <div className="space-y-4 order-2 lg:order-1">
        {activeGroups.length === 0 && !current ? (
          <div className="panel grid min-h-[220px] place-items-center p-8 text-center">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">Nenhum grupo ativo</h1>
              <p className="mt-2 text-sm text-muted">
                Crie um grupo para começar o amigo secreto, ou clone um grupo passado.
              </p>
              <button
                type="button"
                className="btn-primary mt-5"
                onClick={() => setCreateOpen(true)}
              >
                Criar novo grupo
              </button>
            </div>
          </div>
        ) : current ? (
          <>
            <section className="panel overflow-hidden">
              {current.cover_url && (
                <div
                  className="h-36 w-full bg-cover bg-center"
                  style={{ backgroundImage: `url(${current.cover_url})` }}
                />
              )}
              <div className="space-y-2 p-5">
                <h1 className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">
                  {current.name}
                </h1>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span>
                    Status: <b className="text-ink">{statusLabel(current.status)}</b>
                  </span>
                  <span>
                    Criado: <b className="text-ink">{formatDateTime(current.created_at, false)}</b>
                  </span>
                  <span>
                    Sorteio: <b className="text-ink">{formatDateTime(current.draw_at)}</b>
                  </span>
                  <span>
                    Entrega: <b className="text-ink">{formatDateTime(current.delivery_at)}</b>
                  </span>
                </div>
              </div>
            </section>

            <div className="max-w-md">
              <HoldToReveal
                compact
                assignment={assignment}
                onFirstReveal={async () => {
                  const a = await api<Assignment>(`/groups/${gid}/my-assignment/reveal`, {
                    method: 'POST',
                  })
                  setAssignment(a)
                }}
              />
            </div>

            <div className="panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-ink">Participantes</h2>
                <input
                  className="field max-w-xs"
                  placeholder="Buscar"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-muted">
                    <tr className="border-b border-line">
                      <th className="w-10 py-2 pr-2">#</th>
                      <th className="py-2 pr-2">Participante</th>
                      <th className="py-2 pr-2">Lista de desejos</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((m, idx) => (
                      <tr key={m.id} className="border-b border-line align-top">
                        <td className="py-3 pr-2 text-muted">{idx + 1}</td>
                        <td className="py-3 pr-2">
                          <div className="flex items-center gap-3">
                            {m.profile.photo_url ? (
                              <img
                                src={m.profile.photo_url}
                                alt=""
                                className="h-10 w-10 rounded-full object-cover"
                              />
                            ) : (
                              <div className="grid h-10 w-10 place-items-center rounded-full bg-mist font-display text-forest">
                                {m.profile.nickname.slice(0, 1)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-ink">{m.profile.nickname}</p>
                              <p className="truncate text-xs text-muted">{m.profile.motto || '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-2">
                          <WishlistCell raw={m.wishlist || m.profile.wishlist} />
                        </td>
                        <td className="py-3">
                          <span className="status-pill bg-mist text-forest">
                            {statusLabel(m.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {pairs && (
              <div className="panel p-5">
                <h2 className="font-display text-xl font-bold text-ink">Mapa quem tirou quem</h2>
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink/80">
                  {pairs.map((p, i) => (
                    <li key={i}>
                      {p.giver.nickname} → {p.receiver.nickname}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </>
        ) : (
          <div className="panel grid min-h-[180px] place-items-center p-6 text-muted">
            Selecione um grupo na lista à direita.
          </div>
        )}
      </div>

      <aside className="panel order-1 h-fit p-4 lg:order-2 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-bold text-ink">Grupos</h2>
        <button
          type="button"
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-berry px-3 py-2.5 text-sm font-bold text-white hover:brightness-105"
          onClick={() => setCreateOpen(true)}
        >
          <Plus size={16} /> Criar novo grupo
        </button>
        <GroupList title="Ativos" items={activeGroups} />
        <GroupList title="Encerrados / passados" items={pastGroups} />
        {groups.length === 0 && (
          <p className="mt-4 text-sm text-muted">Você ainda não participa de nenhum grupo.</p>
        )}
      </aside>

      <GroupFormModal
        open={createOpen}
        title="Criar novo grupo"
        submitLabel="Criar grupo"
        initial={emptyGroupForm()}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (form) => {
          const created = await api<Group>('/groups', {
            method: 'POST',
            body: JSON.stringify(formToPayload(form)),
          })
          await loadGroups(created.id)
        }}
      />

      <GroupFormModal
        open={cloneOpen}
        title="Clonar grupo"
        submitLabel="Criar cópia"
        initial={cloneInitial}
        onClose={() => setCloneOpen(false)}
        onSubmit={async (form) => {
          const payload = formToPayload(form)
          const created = await api<Group>(`/groups/${cloneSourceId}/clone`, {
            method: 'POST',
            body: JSON.stringify(payload),
          })
          await loadGroups(created.id)
        }}
      />
    </div>
  )
}
