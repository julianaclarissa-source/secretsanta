import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client'
import type { Group, Member } from '../../api/types'

type Exclusion = {
  restriction_id: string
  person_a_id: string
  person_b_id: string
  mutual: boolean
}

type EventRow = {
  id: string
  event_type: string
  details: string
  created_at: string
}

export function AdminPage() {
  const [groups, setGroups] = useState<Group[]>([])
  const [gid, setGid] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [exclusions, setExclusions] = useState<Exclusion[]>([])
  const [quota, setQuota] = useState({ participants: 0, max_restrictions: 0, used: 0 })
  const [events, setEvents] = useState<EventRow[]>([])
  const [paste, setPaste] = useState('')
  const [validated, setValidated] = useState<
    { raw: string; kind: string; normalized?: string; valid: boolean; error?: string }[]
  >([])
  const [personA, setPersonA] = useState('')
  const [personB, setPersonB] = useState('')
  const [msg, setMsg] = useState('')
  const [seedOn, setSeedOn] = useState(false)
  const [assistedReveal, setAssistedReveal] = useState<{
    nickname: string
    motto?: string | null
  } | null>(null)

  const adminGroups = useMemo(() => groups.filter((g) => g.my_role === 'admin'), [groups])
  const current = adminGroups.find((g) => g.id === gid)

  async function loadGroups() {
    const g = await api<Group[]>('/groups')
    setGroups(g)
    const admins = g.filter((x) => x.my_role === 'admin')
    if (!gid && admins[0]) setGid(admins[0].id)
  }

  async function loadGroup(id: string) {
    if (!id) return
    const [m, e, q, ev] = await Promise.all([
      api<Member[]>(`/groups/${id}/members`),
      api<Exclusion[]>(`/groups/${id}/exclusions`),
      api<{ participants: number; max_restrictions: number; used: number }>(
        `/groups/${id}/exclusion-quota`,
      ),
      api<EventRow[]>(`/groups/${id}/events`),
    ])
    setMembers(m)
    setExclusions(e)
    setQuota(q)
    setEvents(ev)
  }

  useEffect(() => {
    loadGroups().catch(() => undefined)
    api<{ enabled: boolean }>('/seed/status')
      .then((s) => setSeedOn(s.enabled))
      .catch(() => setSeedOn(false))
  }, [])

  useEffect(() => {
    loadGroup(gid).catch(() => undefined)
  }, [gid])

  async function saveSettings(patch: Record<string, unknown>) {
    await api(`/groups/${gid}`, { method: 'PATCH', body: JSON.stringify(patch) })
    await loadGroups()
    setMsg('Configurações salvas')
  }

  async function runDraw(dropPending: boolean | null) {
    try {
      await api(`/groups/${gid}/draw`, {
        method: 'POST',
        body: JSON.stringify({ drop_pending: dropPending }),
      })
      setMsg('Sorteio realizado!')
      await loadGroups()
      await loadGroup(gid)
    } catch (err: unknown) {
      const e = err as { detail?: { code?: string; message?: string }; message?: string }
      const detail = e.detail
      if (typeof detail === 'object' && detail && 'code' in detail && detail.code === 'pending_members') {
        const drop = confirm(`${detail.message}\n\nOK = excluir pendentes / Cancelar = abortar`)
        if (drop) await runDraw(true)
      } else {
        setMsg(typeof detail === 'string' ? detail : e.message || 'Erro no sorteio')
      }
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl text-pineDeep">Admin</h1>
      {adminGroups.length === 0 ? (
        <p>Você não administra nenhum grupo.</p>
      ) : (
        <>
          <select
            className="rounded-xl border border-ink/10 bg-white px-3 py-2"
            value={gid}
            onChange={(e) => setGid(e.target.value)}
          >
            {adminGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          {current && (
            <section className="grid gap-4 rounded-2xl bg-white/80 p-5 shadow-soft md:grid-cols-2">
              <label className="text-sm">
                Nome
                <input
                  className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
                  defaultValue={current.name}
                  onBlur={(e) => saveSettings({ name: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Modo de revelação
                <select
                  className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
                  defaultValue={current.reveal_mode}
                  onChange={(e) => saveSettings({ reveal_mode: e.target.value })}
                >
                  <option value="scratch">Raspadinha</option>
                  <option value="face">Face Reveal</option>
                </select>
              </label>
              <label className="text-sm">
                Data do sorteio
                <input
                  type="datetime-local"
                  className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
                  onChange={(e) =>
                    saveSettings({ draw_at: e.target.value ? new Date(e.target.value).toISOString() : null })
                  }
                />
              </label>
              <label className="text-sm">
                Data da entrega
                <input
                  type="datetime-local"
                  className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
                  onChange={(e) =>
                    saveSettings({
                      delivery_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                />
              </label>
              <div className="md:col-span-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-xl bg-pine px-4 py-2 font-semibold text-white"
                  onClick={() => runDraw(null)}
                >
                  Realizar sorteio
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-berry px-4 py-2 font-semibold text-berry"
                  onClick={async () => {
                    const j = prompt('Justificativa (opcional)') || undefined
                    await api(`/groups/${gid}/draw/cancel`, {
                      method: 'POST',
                      body: JSON.stringify({ justification: j }),
                    })
                    setMsg('Sorteio cancelado')
                    await loadGroups()
                  }}
                >
                  Cancelar sorteio
                </button>
                <div className="rounded-xl bg-mist px-3 py-2 text-sm">
                  Convite: <b>{current.invite_code}</b> · link{' '}
                  <a
                    className="text-pine underline"
                    href={`${window.location.origin}/?code=${current.invite_code}`}
                  >
                    {window.location.origin}/?code={current.invite_code}
                  </a>
                  {' · '}
                  <a
                    className="text-pine underline"
                    href={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(`${window.location.origin}/?code=${current.invite_code}`)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    QR Code
                  </a>
                </div>
              </div>
            </section>
          )}

          <section className="rounded-2xl bg-white/80 p-5 shadow-soft">
            <h2 className="font-display text-xl">Restrições</h2>
            <p className="text-sm text-ink/60">
              Usadas: {quota.used} / {quota.max_restrictions} (floor(n/4), n={quota.participants})
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <select className="rounded-lg border px-2 py-1" value={personA} onChange={(e) => setPersonA(e.target.value)}>
                <option value="">Pessoa A</option>
                {members.filter((m) => m.status === 'accepted').map((m) => (
                  <option key={m.profile.id} value={m.profile.id}>{m.profile.nickname}</option>
                ))}
              </select>
              <select className="rounded-lg border px-2 py-1" value={personB} onChange={(e) => setPersonB(e.target.value)}>
                <option value="">Pessoa B</option>
                {members.filter((m) => m.status === 'accepted').map((m) => (
                  <option key={m.profile.id} value={m.profile.id}>{m.profile.nickname}</option>
                ))}
              </select>
              <button
                type="button"
                className="rounded-lg bg-pine px-3 py-1 text-white"
                onClick={async () => {
                  await api(`/groups/${gid}/exclusions`, {
                    method: 'POST',
                    body: JSON.stringify({ person_a_id: personA, person_b_id: personB, mutual: true }),
                  })
                  await loadGroup(gid)
                }}
              >
                Adicionar casal (mútuo)
              </button>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {exclusions.map((ex) => (
                <li key={ex.restriction_id} className="flex justify-between gap-2">
                  <span>
                    {members.find((m) => m.profile.id === ex.person_a_id)?.profile.nickname} ↔{' '}
                    {members.find((m) => m.profile.id === ex.person_b_id)?.profile.nickname}
                  </span>
                  <button
                    type="button"
                    className="text-berry"
                    onClick={async () => {
                      await api(`/groups/${gid}/exclusions/${ex.restriction_id}`, { method: 'DELETE' })
                      await loadGroup(gid)
                    }}
                  >
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl bg-white/80 p-5 shadow-soft">
            <h2 className="font-display text-xl">Convites</h2>
            <textarea
              className="mt-2 w-full rounded-xl border border-ink/10 p-3 text-sm"
              rows={4}
              placeholder="Cole e-mails e celulares (+55), um por linha"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="rounded-lg border px-3 py-1.5 text-sm"
                onClick={async () => {
                  const rows = await api<typeof validated>(`/groups/${gid}/invites/validate`, {
                    method: 'POST',
                    body: JSON.stringify({ raw_text: paste }),
                  })
                  setValidated(rows)
                }}
              >
                Validar
              </button>
              <button
                type="button"
                className="rounded-lg bg-pine px-3 py-1.5 text-sm text-white"
                onClick={async () => {
                  const emails = validated.filter((v) => v.valid && v.kind === 'email').map((v) => v.normalized!)
                  const phones = validated.filter((v) => v.valid && v.kind === 'phone').map((v) => v.normalized!)
                  await api(`/groups/${gid}/invites`, {
                    method: 'POST',
                    body: JSON.stringify({ emails, phones }),
                  })
                  setMsg('Convites enviados')
                  await loadGroup(gid)
                }}
              >
                Enviar válidos
              </button>
            </div>
            {validated.length > 0 && (
              <table className="mt-3 w-full text-left text-sm">
                <thead>
                  <tr className="text-ink/50">
                    <th>Valor</th>
                    <th>Tipo</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {validated.map((v) => (
                    <tr key={v.raw} className="border-t border-ink/5">
                      <td>{v.normalized || v.raw}</td>
                      <td>{v.kind}</td>
                      <td>{v.valid ? 'OK' : v.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="rounded-2xl bg-white/80 p-5 shadow-soft overflow-x-auto">
            <h2 className="font-display text-xl">Participantes</h2>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="text-ink/50">
                  <th>Apelido</th>
                  <th>E-mail</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-t border-ink/5">
                    <td>{m.profile.nickname}</td>
                    <td>{m.email}</td>
                    <td>{m.status}</td>
                    <td>
                      <div className="flex flex-col gap-1">
                        {m.status === 'invited' && (
                          <button
                            type="button"
                            className="text-pine underline"
                            onClick={async () => {
                              await api(
                                `/groups/${gid}/members/${m.profile.id}/assisted-confirm`,
                                { method: 'POST' },
                              )
                              await loadGroup(gid)
                            }}
                          >
                            Confirmar pelo participante
                          </button>
                        )}
                        {m.assisted_confirm && current?.status === 'drawn' && (
                          <button
                            type="button"
                            className="text-berry underline"
                            onClick={async () => {
                              const a = await api<{
                                receiver: { nickname: string; motto?: string | null }
                              }>(`/groups/${gid}/admin/assisted-reveal/${m.profile.id}`)
                              setAssistedReveal(a.receiver)
                            }}
                          >
                            Ver quem tirou (offline)
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {seedOn && (
              <button
                type="button"
                className="mt-4 rounded-xl border border-dashed border-pine px-4 py-2 text-sm font-semibold text-pine"
                onClick={async () => {
                  await api('/seed/demo', {
                    method: 'POST',
                    body: JSON.stringify({
                      group_id: gid,
                      n_bots: 8,
                      state: 'pre_draw',
                      with_exclusions: true,
                    }),
                  })
                  setMsg('Grupo populado com bots de teste')
                  await loadGroup(gid)
                }}
              >
                Popular grupo com participantes de teste
              </button>
            )}
          </section>

          <section className="rounded-2xl bg-white/80 p-5 shadow-soft">
            <h2 className="font-display text-xl">Histórico de eventos</h2>
            <ul className="mt-3 max-h-64 space-y-2 overflow-auto text-sm">
              {events.map((e) => (
                <li key={e.id} className="border-b border-ink/5 py-1">
                  <span className="font-semibold">{e.event_type}</span> — {e.details}{' '}
                  <span className="text-ink/40">{new Date(e.created_at).toLocaleString('pt-BR')}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {assistedReveal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
          <div className="max-w-sm rounded-2xl bg-white p-6 shadow-soft">
            <h3 className="font-display text-xl text-pineDeep">Revelação assistida</h3>
            <p className="mt-2 text-sm text-ink/70">
              Resultado do participante offline (registrado no log de auditoria):
            </p>
            <p className="mt-4 font-display text-2xl">{assistedReveal.nickname}</p>
            {assistedReveal.motto && <p className="text-sm text-ink/60">{assistedReveal.motto}</p>}
            <button
              type="button"
              className="mt-4 rounded-xl bg-pine px-4 py-2 text-white"
              onClick={() => setAssistedReveal(null)}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
      {msg && <p className="text-sm text-pine">{msg}</p>}
    </div>
  )
}
