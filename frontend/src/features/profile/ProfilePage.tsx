import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, getAuthToken } from '../../api/client'
import type { Group, Profile } from '../../api/types'
import { WishlistEditor } from '../../components/WishlistEditor'
import { AVATAR_PRESETS, fileToDataUrl } from '../../lib/media'
import type { WishlistItem } from '../../lib/wishlist'
import { useAuth } from '../auth/AuthContext'

export function ProfilePage() {
  const { user, refresh } = useAuth()
  const topRef = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState({
    nickname: '',
    motto: '',
    photo_url: '',
    phone: '',
    notify_sino: true,
    notify_email_digest: true,
    notify_operational_email: true,
  })
  const [groups, setGroups] = useState<Group[]>([])
  const [gid, setGid] = useState('')
  const [items, setItems] = useState<WishlistItem[]>([])
  const [history, setHistory] = useState<{
    usuario_desde?: string
    nicknames: { nickname: string; at: string }[]
    reveals: { group_id: string; first_revealed_at: string }[]
  } | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!user) return
    setForm({
      nickname: user.nickname || '',
      motto: user.motto || '',
      photo_url: user.photo_url || '',
      phone: user.phone || '',
      notify_sino: user.notify_sino,
      notify_email_digest: user.notify_email_digest,
      notify_operational_email: user.notify_operational_email,
    })
    api('/me/history').then((h) => setHistory(h as typeof history)).catch(() => undefined)
    api<Group[]>('/groups')
      .then((g) => {
        setGroups(g)
        if (g[0]) setGid(g[0].id)
      })
      .catch(() => undefined)
  }, [user])

  useEffect(() => {
    if (!gid) {
      setItems([])
      return
    }
    api<{ items: WishlistItem[] }>(`/groups/${gid}/my-wishlist`)
      .then((r) => setItems(r.items?.length ? r.items : [{ text: '', url: '', note: '' }]))
      .catch(() => setItems([{ text: '', url: '', note: '' }]))
  }, [gid])

  function focusTop(message: string) {
    setErr('')
    setMsg(message)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    topRef.current?.focus({ preventScroll: true })
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    setErr('')
    try {
      await api<Profile>('/me', {
        method: 'PATCH',
        body: JSON.stringify({
          nickname: form.nickname,
          motto: form.motto,
          photo_url: form.photo_url,
          phone: form.phone || null,
          notify_sino: form.notify_sino,
          notify_email_digest: form.notify_email_digest,
          notify_operational_email: form.notify_operational_email,
        }),
      })
      await refresh()
      focusTop('Perfil atualizado com sucesso.')
    } catch (error: unknown) {
      setMsg('')
      setErr((error as { message?: string }).message || 'Erro ao salvar')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function saveWishlist() {
    if (!gid) return
    setErr('')
    try {
      await api(`/groups/${gid}/my-wishlist`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
      })
      focusTop('Lista de desejos salva para este grupo.')
    } catch (error: unknown) {
      setMsg('')
      setErr((error as { message?: string }).message || 'Erro ao salvar lista')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function onUpload(file: File | null) {
    if (!file) return
    try {
      const dataUrl = await fileToDataUrl(file, 256)
      setForm((f) => ({ ...f, photo_url: dataUrl }))
    } catch {
      setErr('Não foi possível processar a imagem')
    }
  }

  const authMode = getAuthToken()?.startsWith('test:') ? 'teste local' : 'supabase'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div ref={topRef} tabIndex={-1} className="outline-none">
        <h1 className="font-display text-3xl font-bold text-ink">Meu perfil</h1>
        <p className="mt-1 text-sm text-muted">Dados da conta, foto e lista de desejos por grupo.</p>
        {msg && (
          <p
            role="status"
            className="mt-3 rounded-xl border border-forest/20 bg-emerald-50 px-3 py-2 text-sm font-semibold text-forest"
          >
            {msg}
          </p>
        )}
        {err && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-berry/20 bg-red-50 px-3 py-2 text-sm font-semibold text-berry"
          >
            {err}
          </p>
        )}
      </div>

      <form onSubmit={saveProfile} className="panel space-y-4 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="shrink-0 space-y-2">
            {form.photo_url ? (
              <img
                src={form.photo_url}
                alt=""
                className="h-24 w-24 rounded-full object-cover ring-2 ring-[#e4e6eb]"
              />
            ) : (
              <div className="grid h-24 w-24 place-items-center rounded-full bg-[#e4e6eb] text-2xl font-bold text-[#65676b]">
                {(form.nickname || '?').slice(0, 1).toUpperCase()}
              </div>
            )}
            <label className="block cursor-pointer text-xs font-bold text-berry underline">
              Enviar foto
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => onUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <label className="block text-sm">
              Apelido
              <input
                className="field mt-1"
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              Frase (motto)
              <input
                className="field mt-1"
                value={form.motto}
                onChange={(e) => setForm({ ...form, motto: e.target.value })}
                placeholder="Uma frase curta sobre você"
              />
            </label>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
            Avatares prontos
          </p>
          <div className="flex flex-wrap gap-2">
            {AVATAR_PRESETS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`rounded-full ring-2 ${
                  form.photo_url === a.url ? 'ring-berry' : 'ring-transparent hover:ring-[#ced0d4]'
                }`}
                onClick={() => setForm({ ...form, photo_url: a.url })}
              >
                <img src={a.url} alt="" className="h-12 w-12 rounded-full bg-[#f0f2f5]" />
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm">
          Telefone
          <input
            className="field mt-1"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+55…"
          />
        </label>

        <fieldset className="space-y-2 text-sm">
          <legend className="font-bold text-ink">Notificações</legend>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.notify_sino}
              onChange={(e) => setForm({ ...form, notify_sino: e.target.checked })}
            />
            Sino no app
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.notify_email_digest}
              onChange={(e) => setForm({ ...form, notify_email_digest: e.target.checked })}
            />
            Digest por e-mail
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.notify_operational_email}
              onChange={(e) => setForm({ ...form, notify_operational_email: e.target.checked })}
            />
            E-mails operacionais (convite, sorteio, cancelamento)
          </label>
        </fieldset>

        <p className="text-xs text-muted">Modo de autenticação: {authMode}</p>

        <button type="submit" className="btn-primary">
          Salvar perfil
        </button>
      </form>

      <section className="panel space-y-3 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">Lista de desejos</h2>
            <p className="text-sm text-muted">Uma lista por grupo — escolha o grupo abaixo.</p>
          </div>
          <select className="field max-w-xs" value={gid} onChange={(e) => setGid(e.target.value)}>
            {groups.length === 0 && <option value="">Sem grupos</option>}
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        <WishlistEditor items={items} onChange={setItems} disabled={!gid} />
        <button type="button" className="btn-accent" disabled={!gid} onClick={saveWishlist}>
          Salvar lista deste grupo
        </button>
      </section>

      <section className="panel p-5 text-sm">
        <h2 className="font-display text-xl font-bold text-ink">Histórico pessoal</h2>
        {history?.usuario_desde && (
          <p className="mt-2 text-muted">
            Usuário desde {new Date(history.usuario_desde).toLocaleDateString('pt-BR')}
          </p>
        )}
        <h3 className="mt-4 font-semibold">Apelidos anteriores</h3>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          {(history?.nicknames || []).map((n, i) => (
            <li key={i}>{n.nickname}</li>
          ))}
          {(history?.nicknames || []).length === 0 && (
            <li className="list-none text-muted">Nenhum ainda.</li>
          )}
        </ol>
      </section>
    </div>
  )
}
