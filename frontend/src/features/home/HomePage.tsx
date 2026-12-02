import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Assignment, Group, Notification } from '../../api/types'
import { HoldToReveal } from '../../components/reveal/HoldToReveal'
import { useAuth } from '../auth/AuthContext'

export function HomePage() {
  const { user, refresh } = useAuth()
  const [groups, setGroups] = useState<Group[]>([])
  const [selected, setSelected] = useState<string>('')
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [notes, setNotes] = useState<Notification[]>([])
  const [inviteCode, setInviteCode] = useState('')
  const [msg, setMsg] = useState('')

  const active = groups.filter((g) => ['draft', 'active', 'drawn'].includes(g.status))

  async function load() {
    const g = await api<Group[]>('/groups')
    setGroups(g)
    const pick = selected || g.find((x) => x.status === 'drawn')?.id || g[0]?.id || ''
    setSelected(pick)
    const n = await api<Notification[]>('/notifications')
    setNotes(n.slice(0, 5))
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
          setMsg('Convite aceito via link!')
          window.history.replaceState({}, '', '/')
          await load()
        })
        .catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    if (!selected) {
      setAssignment(null)
      return
    }
    api<Assignment>(`/groups/${selected}/my-assignment`)
      .then(setAssignment)
      .catch(() => setAssignment(null))
  }, [selected])

  async function createGroup() {
    const name = prompt('Nome do grupo')
    if (!name) return
    await api('/groups', { method: 'POST', body: JSON.stringify({ name }) })
    await load()
    setMsg('Grupo criado!')
  }

  async function acceptCode() {
    await api('/groups/accept', {
      method: 'POST',
      body: JSON.stringify({ invite_code: inviteCode }),
    })
    setInviteCode('')
    await load()
    setMsg('Convite aceito!')
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl text-pineDeep">Olá, {user?.nickname || 'participante'}</h1>
        <p className="text-ink/70">Organize o sorteio com privacidade de ponta a ponta.</p>
      </section>

      {active.length === 0 && (
        <div className="rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
          Você não possui nenhum grupo ativo.{' '}
          <button type="button" className="font-semibold text-pine underline" onClick={createGroup}>
            Criar Grupo
          </button>
        </div>
      )}

      {groups.length > 1 && (
        <select
          className="rounded-xl border border-ink/10 bg-white px-3 py-2"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} ({g.status})
            </option>
          ))}
        </select>
      )}

      <HoldToReveal
        assignment={assignment}
        drawAt={groups.find((g) => g.id === selected)?.draw_at}
        onFirstReveal={async () => {
          if (!selected) return
          const a = await api<Assignment>(`/groups/${selected}/my-assignment/reveal`, {
            method: 'POST',
          })
          setAssignment(a)
          await refresh()
        }}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button type="button" onClick={createGroup} className="rounded-2xl bg-pine px-4 py-4 text-left font-semibold text-white shadow-soft">
          Criar Novo Grupo
        </button>
        <div className="rounded-2xl bg-white/80 p-4 shadow-soft">
          <p className="text-xs font-semibold uppercase text-ink/50">Código de convite</p>
          <div className="mt-2 flex gap-2">
            <input
              className="w-full rounded-lg border border-ink/10 px-2 py-1.5 text-sm"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="ABCD1234"
            />
            <button type="button" onClick={acceptCode} className="rounded-lg bg-berry px-3 text-sm font-semibold text-white">
              OK
            </button>
          </div>
        </div>
        <Link to="/perfil" className="rounded-2xl bg-white/80 p-4 font-semibold shadow-soft">
          Atualizar Minha Lista de Desejos
        </Link>
        <Link to="/grupo" className="rounded-2xl bg-white/80 p-4 font-semibold shadow-soft">
          Acessar Histórico
        </Link>
      </div>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white/70 p-5">
          <h2 className="font-display text-xl">Grupos ativos</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {active.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-2 border-b border-ink/5 py-2">
                <span>{g.name}</span>
                <span className="text-ink/50">{g.status}</span>
              </li>
            ))}
            {active.length === 0 && <li className="text-ink/50">Nenhum grupo ativo.</li>}
          </ul>
        </div>
        <div className="rounded-2xl bg-white/70 p-5">
          <h2 className="font-display text-xl">Últimas no Sino</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {notes.map((n) => (
              <li key={n.id} className="border-b border-ink/5 py-2">
                <p className="font-semibold">{n.title}</p>
                <p className="text-ink/60">{n.body}</p>
              </li>
            ))}
            {notes.length === 0 && <li className="text-ink/50">Sem notificações.</li>}
          </ul>
        </div>
      </section>
      {msg && <p className="text-sm text-pine">{msg}</p>}
    </div>
  )
}
