import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Assignment, Group, Member } from '../../api/types'
import { HoldToReveal } from '../../components/reveal/HoldToReveal'

function linkifyWishlist(text: string) {
  return text.split(/\n+/).filter(Boolean).map((line, idx) => {
    const isUrl = /^https?:\/\//i.test(line.trim())
    const isImage = isUrl && /\.(png|jpe?g|gif|webp)(\?|$)/i.test(line)
    if (isImage) {
      return (
        <a key={idx} href={line} target="_blank" rel="noreferrer" className="block">
          <img src={line} alt="" className="mt-1 h-16 w-16 rounded object-cover" />
        </a>
      )
    }
    if (isUrl) {
      return (
        <a key={idx} href={line} className="block text-pine underline" target="_blank" rel="noreferrer">
          {line}
        </a>
      )
    }
    return <p key={idx}>{line}</p>
  })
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

  useEffect(() => {
    api<Group[]>('/groups').then((g) => {
      setGroups(g)
      if (g[0]) setGid(g[0].id)
    })
  }, [])

  useEffect(() => {
    if (!gid) return
    api<Member[]>(`/groups/${gid}/members`).then(setMembers)
    api<Assignment>(`/groups/${gid}/my-assignment`)
      .then(setAssignment)
      .catch(() => setAssignment(null))
    api(`/groups/${gid}/pair-map`)
      .then((p) => setPairs(p as typeof pairs))
      .catch(() => setPairs(null))
  }, [gid])

  const current = groups.find((g) => g.id === gid)
  const filtered = members
    .filter((m) => m.status !== 'removed')
    .filter((m) => m.profile.nickname.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="grid gap-6 md:grid-cols-[240px_1fr]">
      <aside className="rounded-2xl bg-white/70 p-4">
        <h2 className="font-display text-lg">Grupos</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {groups.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => setGid(g.id)}
                className={`w-full rounded-lg px-2 py-2 text-left ${
                  g.id === gid ? 'bg-pine text-white' : 'hover:bg-mist'
                }`}
              >
                {g.name}
                <span className="mt-0.5 block text-[11px] opacity-70">{g.status}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="space-y-4">
        <h1 className="font-display text-3xl text-pineDeep">{current?.name || 'Grupo Info'}</h1>
        <HoldToReveal
          assignment={assignment}
          onFirstReveal={async () => {
            const a = await api<Assignment>(`/groups/${gid}/my-assignment/reveal`, { method: 'POST' })
            setAssignment(a)
          }}
        />

        <div className="rounded-2xl bg-white/80 p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl">Participantes</h2>
            <input
              className="rounded-lg border border-ink/10 px-3 py-1.5 text-sm"
              placeholder="Buscar"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <ul className="mt-4 space-y-4">
            {filtered.map((m) => (
              <li key={m.id} className="flex gap-3 border-b border-ink/5 pb-3">
                {m.profile.photo_url ? (
                  <img src={m.profile.photo_url} alt="" className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-mist font-display">
                    {m.profile.nickname.slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{m.profile.nickname}</p>
                  <p className="text-sm text-ink/60">{m.profile.motto}</p>
                  <div className="mt-1 text-sm text-ink/80">{linkifyWishlist(m.profile.wishlist || '')}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {pairs && (
          <div className="rounded-2xl bg-white/80 p-5 shadow-soft">
            <h2 className="font-display text-xl">Mapa quem tirou quem</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {pairs.map((p, i) => (
                <li key={i}>
                  {p.giver.nickname} → {p.receiver.nickname}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
