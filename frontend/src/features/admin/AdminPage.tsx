import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client'
import type { Group, Member } from '../../api/types'
import { DateTimeField } from '../../components/DateTimeField'
import {
  formatDateTime,
  getDateFormat,
  setDateFormat,
  toDatetimeLocalValue,
  type DateFormatPref,
} from '../../lib/dateFormat'
import { COVER_PRESETS, fileToDataUrl } from '../../lib/media'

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

type SeedResponse = {
  group_id: string
  invite_code: string
  admin_id: string
  admin_email: string
  bot_emails: string[]
  bot_ids: string[]
  demo_password: string
  state: string
}

function errorMessage(err: unknown): string {
  const e = err as {
    detail?: string | { code?: string; message?: string }
    message?: string
  }
  const detail = e.detail
  if (typeof detail === 'string') return detail
  if (detail && typeof detail === 'object' && detail.message) return detail.message
  return e.message || 'Erro inesperado'
}

function isErrorStyle(msg: string) {
  const lower = msg.toLowerCase()
  return (
    lower.includes('erro') ||
    lower.includes('já existe') ||
    lower.includes('abortado') ||
    lower.includes('necessário') ||
    lower.includes('falha') ||
    lower.includes('inválid')
  )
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
  const [mutual, setMutual] = useState(true)
  const [msg, setMsg] = useState('')
  const [seedOn, setSeedOn] = useState(false)
  const [memberFilter, setMemberFilter] = useState('')
  const [dateFmt, setDateFmt] = useState<DateFormatPref>(() => getDateFormat())
  const [assistedReveal, setAssistedReveal] = useState<{
    nickname: string
    motto?: string | null
  } | null>(null)

  const adminGroups = useMemo(() => groups.filter((g) => g.my_role === 'admin'), [groups])
  const current = adminGroups.find((g) => g.id === gid)
  const inviteHidden =
    current?.status === 'drawn' ||
    current?.status === 'completed' ||
    current?.status === 'cancelled'
  const canRemoveMembers = current?.status !== 'drawn' && current?.status !== 'cancelled'
  const drawAtLocked = current?.status === 'drawn'
  const groupLocked = current?.status === 'cancelled'

  const filteredMembers = useMemo(() => {
    const q = memberFilter.trim().toLowerCase()
    if (!q) return members
    return members.filter((m) => {
      const nick = m.profile.nickname.toLowerCase()
      const email = (m.email || '').toLowerCase()
      const phone = (m.phone || '').toLowerCase()
      return nick.includes(q) || email.includes(q) || phone.includes(q) || m.status.toLowerCase().includes(q)
    })
  }, [members, memberFilter])

  async function loadGroups(preferId?: string) {
    const g = await api<Group[]>('/groups')
    setGroups(g)
    const admins = g.filter((x) => x.my_role === 'admin')
    if (preferId) {
      setGid(preferId)
    } else if (!gid || !admins.some((a) => a.id === gid)) {
      const pick =
        admins.find((x) => ['draft', 'active', 'drawn'].includes(x.status))?.id ||
        admins[0]?.id ||
        ''
      setGid(pick)
    }
    return g
  }

  const activeAdminGroups = useMemo(
    () => adminGroups.filter((g) => ['draft', 'active', 'drawn'].includes(g.status)),
    [adminGroups],
  )
  const pastAdminGroups = useMemo(
    () => adminGroups.filter((g) => !['draft', 'active', 'drawn'].includes(g.status)),
    [adminGroups],
  )

  function statusLabel(s: string) {
    if (s === 'drawn') return 'Sorteado'
    if (s === 'active') return 'Ativo'
    if (s === 'draft') return 'Rascunho'
    if (s === 'completed') return 'Concluído'
    if (s === 'cancelled') return 'Cancelado'
    return s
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
    setPaste('')
    setValidated([])
    setPersonA('')
    setPersonB('')
    setMutual(true)
    setMemberFilter('')
    setMsg('')
    loadGroup(gid).catch(() => undefined)
  }, [gid])

  async function saveSettings(patch: Record<string, unknown>) {
    if (!gid) return
    try {
      await api(`/groups/${gid}`, { method: 'PATCH', body: JSON.stringify(patch) })
      await loadGroups()
      setMsg('Configurações salvas')
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function runDraw(dropPending: boolean | null) {
    if (!gid) {
      setMsg('Selecione um grupo')
      return
    }
    setMsg('')
    try {
      await api(`/groups/${gid}/draw`, {
        method: 'POST',
        body: JSON.stringify({ drop_pending: dropPending }),
      })
      setMsg('Sorteio realizado!')
      await loadGroups()
      await loadGroup(gid)
    } catch (err: unknown) {
      const e = err as {
        detail?: string | { code?: string; message?: string }
        message?: string
      }
      const detail = e.detail
      if (typeof detail === 'object' && detail && detail.code === 'pending_members') {
        const drop = confirm(
          `${detail.message || 'Há convites pendentes.'}\n\nOK = excluir pendentes e sortear\nCancelar = abortar`,
        )
        if (drop) await runDraw(true)
        else setMsg('Sorteio abortado — confirme ou remova pendentes')
        return
      }
      setMsg(errorMessage(err))
    }
  }

  async function cancelDraw() {
    if (!gid) return
    try {
      const j = prompt('Justificativa (opcional)') || undefined
      await api(`/groups/${gid}/draw/cancel`, {
        method: 'POST',
        body: JSON.stringify({ justification: j }),
      })
      setMsg('Sorteio cancelado')
      await loadGroups()
      await loadGroup(gid)
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function cancelEntireGroup() {
    if (!gid || !current) return
    const ok = confirm(
      `Cancelar o grupo "${current.name}" por completo?\nParticipantes serão notificados e o evento encerra.`,
    )
    if (!ok) return
    try {
      const j = prompt('Motivo do cancelamento (opcional)') || undefined
      await api(`/groups/${gid}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ justification: j }),
      })
      setMsg('Grupo cancelado')
      await loadGroups()
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function setCover(cover_url: string) {
    if (!gid) return
    try {
      await api(`/groups/${gid}`, {
        method: 'PATCH',
        body: JSON.stringify({ cover_url }),
      })
      await loadGroups()
      setMsg('Capa atualizada')
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function onCoverFile(file: File | null) {
    if (!file) return
    try {
      const dataUrl = await fileToDataUrl(file, 512)
      await setCover(dataUrl)
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function addExclusion() {
    if (!gid) return
    if (!personA || !personB) {
      setMsg('Selecione as duas pessoas da exclusão')
      return
    }
    try {
      await api(`/groups/${gid}/exclusions`, {
        method: 'POST',
        body: JSON.stringify({ person_a_id: personA, person_b_id: personB, mutual }),
      })
      setPersonA('')
      setPersonB('')
      setMsg('Exclusão adicionada')
      await loadGroup(gid)
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function removeExclusion(restrictionId: string) {
    if (!gid) return
    try {
      await api(`/groups/${gid}/exclusions/${restrictionId}`, { method: 'DELETE' })
      await loadGroup(gid)
      setMsg('Exclusão removida')
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function removeMember(profileId: string) {
    if (!gid) return
    try {
      await api(`/groups/${gid}/members/${profileId}`, { method: 'DELETE' })
      await loadGroup(gid)
      setMsg('Participante removido')
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  async function seedDemo() {
    if (!gid) return
    try {
      const res = await api<SeedResponse>('/seed/demo', {
        method: 'POST',
        body: JSON.stringify({
          group_id: gid,
          n_bots: 8,
          state: 'pre_draw',
          with_exclusions: true,
        }),
      })
      setMsg(
        `Grupo populado com ${res.bot_emails.length} bots (estado: ${res.state}). Senha demo: ${res.demo_password}`,
      )
      await loadGroups()
      await loadGroup(gid)
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  const inviteUrl = current
    ? `${window.location.origin}/?code=${current.invite_code}`
    : ''

  function AdminGroupList({ title, items }: { title: string; items: Group[] }) {
    if (!items.length) return null
    return (
      <div className="mt-4">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">{title}</p>
        <ul className="mt-2 space-y-1 text-sm">
          {items.map((g, idx) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => setGid(g.id)}
                className={`w-full rounded-lg px-2 py-2 text-left ${
                  g.id === gid ? 'bg-mist text-ink' : 'text-muted hover:bg-frost'
                }`}
              >
                <span className="font-semibold">
                  {idx + 1}. {g.name}
                </span>
                <span className="mt-0.5 block text-[11px] opacity-70">
                  {statusLabel(g.status)} · {formatDateTime(g.created_at, false)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl text-pineDeep">Admin</h1>
      {adminGroups.length === 0 ? (
        <p className="text-muted">Você não administra nenhum grupo.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="order-2 min-w-0 space-y-6 lg:order-1">
          {current && (
            <>
              <section className="panel grid gap-4 p-5 md:grid-cols-2">
                <label className="text-sm">
                  Nome
                  <input
                    className="field mt-1"
                    key={`name-${current.id}-${current.name}`}
                    defaultValue={current.name}
                    onBlur={(e) => {
                      const next = e.target.value.trim()
                      if (next && next !== current.name) saveSettings({ name: next })
                    }}
                  />
                </label>
                <label className="text-sm">
                  Modo de revelação
                  <select
                    className="field mt-1"
                    value={current.reveal_mode}
                    onChange={(e) => saveSettings({ reveal_mode: e.target.value })}
                  >
                    <option value="scratch">Raspadinha</option>
                    <option value="face">Face Reveal</option>
                  </select>
                </label>
                <label className="text-sm">
                  Data do sorteio
                  <DateTimeField
                    value={toDatetimeLocalValue(current.draw_at)}
                    disabled={drawAtLocked}
                    onChange={(local) =>
                      saveSettings({
                        draw_at: local ? new Date(local).toISOString() : null,
                      })
                    }
                  />
                  {drawAtLocked && (
                    <span className="mt-1 block text-xs text-muted">
                      Bloqueada enquanto o sorteio estiver ativo. Cancele para alterar.
                    </span>
                  )}
                </label>
                <label className="text-sm">
                  Data da entrega
                  <DateTimeField
                    value={toDatetimeLocalValue(current.delivery_at)}
                    onChange={(local) =>
                      saveSettings({
                        delivery_at: local ? new Date(local).toISOString() : null,
                      })
                    }
                  />
                </label>

                <div className="md:col-span-2 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-accent"
                      onClick={() => runDraw(null)}
                      disabled={current.status === 'drawn'}
                    >
                      Realizar sorteio
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={cancelDraw}
                      disabled={groupLocked || current.status !== 'drawn'}
                    >
                      Cancelar sorteio
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={cancelEntireGroup}
                      disabled={groupLocked}
                    >
                      Cancelar / excluir grupo
                    </button>
                  </div>
                  {msg && (
                    <p
                      className={`text-sm font-semibold ${
                        isErrorStyle(msg) ? 'text-berry' : 'text-pine'
                      }`}
                    >
                      {msg}
                    </p>
                  )}

                  {inviteHidden ? (
                    <div className="rounded-xl bg-frost px-3 py-2 text-sm text-ink/80">
                      Status: <b>{current.status}</b>
                      <p className="mt-1 text-muted">
                        Para convidar novas pessoas, cancele o sorteio e realize um novo.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl bg-frost px-3 py-2 text-sm">
                      <p>
                        Status: <b>{current.status}</b> · Convite: <b>{current.invite_code}</b> · link{' '}
                        <a className="text-pine underline" href={inviteUrl}>
                          {inviteUrl}
                        </a>
                        {' · '}
                        <a
                          className="text-pine underline"
                          href={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(inviteUrl)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          QR Code
                        </a>
                      </p>
                      <button
                        type="button"
                        className="btn-accent btn-sm"
                        onClick={() =>
                          document.getElementById('admin-email-invites')?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start',
                          })
                        }
                      >
                        Enviar convite por e-mail
                      </button>
                    </div>
                  )}
                </div>
              </section>

              <section className="panel space-y-3 p-5">
                <h2 className="font-display text-xl">Capa do grupo</h2>
                <p className="text-sm text-muted">
                  Escolha uma capa pronta ou envie uma imagem (redimensionada automaticamente).
                </p>
                {current.cover_url && (
                  <div className="flex items-center gap-3">
                    <img
                      src={current.cover_url}
                      alt="Capa atual"
                      className="h-20 w-32 rounded-lg border border-line object-cover"
                    />
                    <span className="text-sm text-muted">Capa atual</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
                  {COVER_PRESETS.map((preset) => {
                    const selected = current.cover_url === preset.url
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`overflow-hidden rounded-xl border-2 text-left transition ${
                          selected
                            ? 'border-pine ring-2 ring-pine/30'
                            : 'border-transparent hover:border-line'
                        }`}
                        onClick={() => setCover(preset.url)}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="aspect-[4/3] w-full object-cover"
                        />
                        <span className="block bg-frost px-2 py-1 text-xs font-semibold">
                          {preset.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-pine">
                  <span className="btn-ghost btn-sm">Enviar imagem</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null
                      e.target.value = ''
                      onCoverFile(file)
                    }}
                  />
                </label>
              </section>

          <section className="panel p-5">
            <h2 className="font-display text-xl">Exclusões</h2>
            <p className="text-sm text-muted">
              Usadas: {quota.used} / {quota.max_restrictions} (floor(n/4), n={quota.participants})
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select
                className="field max-w-[12rem] py-1.5"
                value={personA}
                onChange={(e) => setPersonA(e.target.value)}
              >
                <option value="">Pessoa A</option>
                {members
                  .filter((m) => m.status === 'accepted')
                  .map((m) => (
                    <option key={m.profile.id} value={m.profile.id}>
                      {m.profile.nickname}
                    </option>
                  ))}
              </select>
              <select
                className="field max-w-[12rem] py-1.5"
                value={personB}
                onChange={(e) => setPersonB(e.target.value)}
              >
                <option value="">Pessoa B</option>
                {members
                  .filter((m) => m.status === 'accepted')
                  .map((m) => (
                    <option key={m.profile.id} value={m.profile.id}>
                      {m.profile.nickname}
                    </option>
                  ))}
              </select>
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={mutual}
                  onChange={(e) => setMutual(e.target.checked)}
                />
                Mútua
              </label>
              <button
                type="button"
                className="btn-accent btn-sm"
                onClick={addExclusion}
              >
                Adicionar exclusão
              </button>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {exclusions.map((ex, idx) => {
                const a = members.find((m) => m.profile.id === ex.person_a_id)?.profile.nickname
                const b = members.find((m) => m.profile.id === ex.person_b_id)?.profile.nickname
                return (
                  <li
                    key={ex.restriction_id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-frost px-3 py-2"
                  >
                    <span>
                      <span className="mr-2 text-muted">#{idx + 1}</span>
                      {a || ex.person_a_id} {ex.mutual ? '↔' : '→'} {b || ex.person_b_id}
                    </span>
                    <button
                      type="button"
                      className="text-berry"
                      onClick={() => removeExclusion(ex.restriction_id)}
                    >
                      Remover
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <section id="admin-email-invites" className="panel scroll-mt-24 p-5">
            <h2 className="font-display text-xl">Convidar por e-mail ou telefone</h2>
            <p className="mt-1 text-sm text-muted">
              Sim — cole e-mails (e opcionalmente telefones), um por linha, valide e clique em{' '}
              <b>Enviar válidos</b>. Quem já tem conta recebe notificação/e-mail com o link; os
              demais usam o link ou o código do grupo.
            </p>
            <textarea
              className="field mt-3 text-sm"
              rows={4}
              placeholder="Cole e-mails e celulares (+55), um por linha"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold"
                onClick={async () => {
                  try {
                    const rows = await api<typeof validated>(`/groups/${gid}/invites/validate`, {
                      method: 'POST',
                      body: JSON.stringify({ raw_text: paste }),
                    })
                    setValidated(rows)
                  } catch (err) {
                    setMsg(errorMessage(err))
                  }
                }}
              >
                Validar
              </button>
              <button
                type="button"
                className="btn-accent btn-sm"
                onClick={async () => {
                  try {
                    const emails = validated
                      .filter((v) => v.valid && v.kind === 'email')
                      .map((v) => v.normalized!)
                    const phones = validated
                      .filter((v) => v.valid && v.kind === 'phone')
                      .map((v) => v.normalized!)
                    await api(`/groups/${gid}/invites`, {
                      method: 'POST',
                      body: JSON.stringify({ emails, phones }),
                    })
                    setMsg('Convites enviados')
                    await loadGroup(gid)
                  } catch (err) {
                    setMsg(errorMessage(err))
                  }
                }}
              >
                Enviar válidos
              </button>
            </div>
            {validated.length > 0 && (
              <table className="mt-3 w-full text-left text-sm">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1">Valor</th>
                    <th>Tipo</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {validated.map((v) => (
                    <tr key={v.raw} className="border-t border-line/60">
                      <td className="py-1.5">{v.normalized || v.raw}</td>
                      <td>{v.kind}</td>
                      <td>{v.valid ? 'OK' : v.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="panel overflow-x-auto p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl">Participantes</h2>
              <input
                className="field max-w-xs py-1.5 text-sm"
                placeholder="Filtrar por nome, e-mail…"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
              />
            </div>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="text-muted">
                  <th className="w-10 py-1">#</th>
                  <th>Apelido</th>
                  <th>E-mail</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((m, idx) => (
                  <tr key={m.id} className="border-t border-line/60">
                    <td className="py-2 text-muted">{idx + 1}</td>
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        {m.profile.photo_url ? (
                          <img
                            src={m.profile.photo_url}
                            alt=""
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="grid h-8 w-8 place-items-center rounded-full bg-mist text-xs font-bold text-pine">
                            {m.profile.nickname.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span>{m.profile.nickname}</span>
                      </div>
                    </td>
                    <td>{m.email}</td>
                    <td>{m.status}</td>
                    <td>
                      <div className="flex flex-col items-end gap-1">
                        {m.status === 'invited' && (
                          <button
                            type="button"
                            className="text-pine underline"
                            onClick={async () => {
                              try {
                                await api(`/groups/${gid}/members/${m.profile.id}/assisted-confirm`, {
                                  method: 'POST',
                                })
                                await loadGroup(gid)
                                setMsg('Confirmação assistida registrada')
                              } catch (err) {
                                setMsg(errorMessage(err))
                              }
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
                              try {
                                const a = await api<{
                                  receiver: { nickname: string; motto?: string | null }
                                }>(`/groups/${gid}/admin/assisted-reveal/${m.profile.id}`)
                                setAssistedReveal(a.receiver)
                              } catch (err) {
                                setMsg(errorMessage(err))
                              }
                            }}
                          >
                            Ver quem tirou (offline)
                          </button>
                        )}
                        {canRemoveMembers && (
                          <button
                            type="button"
                            className="text-berry underline"
                            onClick={() => removeMember(m.profile.id)}
                          >
                            Remover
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
                onClick={seedDemo}
              >
                Popular grupo com participantes de teste
              </button>
            )}
          </section>

          <section className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl">Histórico de eventos</h2>
              <label className="flex items-center gap-2 text-sm text-muted">
                Formato de data
                <select
                  className="field w-auto py-1.5 text-sm"
                  value={dateFmt}
                  onChange={(e) => {
                    const v = e.target.value as DateFormatPref
                    setDateFormat(v)
                    setDateFmt(v)
                  }}
                >
                  <option value="pt-BR">pt-BR</option>
                  <option value="en-GB">en-GB</option>
                  <option value="en-US">en-US</option>
                  <option value="ISO">ISO</option>
                </select>
              </label>
            </div>
            <ul className="mt-3 max-h-64 space-y-2 overflow-auto text-sm">
              {events.map((e) => (
                <li key={e.id} className="border-b border-line/60 py-1.5">
                  <span className="text-muted">{formatDateTime(e.created_at)}</span>
                  {' · '}
                  <span className="font-semibold">{e.event_type}</span>
                  {' — '}
                  {e.details}
                </li>
              ))}
            </ul>
          </section>
            </>
          )}
          {!current && (
            <p className="text-muted">Selecione um grupo na lista à direita.</p>
          )}
          </div>

          <aside className="panel order-1 h-fit p-4 lg:sticky lg:top-24 lg:order-2">
            <h2 className="font-display text-lg font-bold text-ink">Grupos</h2>
            <AdminGroupList title="Ativos" items={activeAdminGroups} />
            <AdminGroupList title="Encerrados / passados" items={pastAdminGroups} />
          </aside>
        </div>
      )}

      {assistedReveal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4">
          <div className="panel max-w-sm p-6">
            <h3 className="font-display text-xl text-pineDeep">Revelação assistida</h3>
            <p className="mt-2 text-sm text-muted">
              Resultado do participante offline (registrado no log de auditoria):
            </p>
            <p className="mt-4 font-display text-2xl">{assistedReveal.nickname}</p>
            {assistedReveal.motto && <p className="text-sm text-muted">{assistedReveal.motto}</p>}
            <button
              type="button"
              className="btn-accent mt-4"
              onClick={() => setAssistedReveal(null)}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
