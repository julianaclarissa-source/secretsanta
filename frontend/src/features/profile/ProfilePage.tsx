import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../api/client'
import type { Profile } from '../../api/types'
import { useAuth } from '../auth/AuthContext'

export function ProfilePage() {
  const { user, refresh } = useAuth()
  const [form, setForm] = useState({
    nickname: '',
    motto: '',
    wishlist: '',
    photo_url: '',
  })
  const [history, setHistory] = useState<{
    usuario_desde?: string
    nicknames: { nickname: string; at: string }[]
    reveals: { group_id: string; first_revealed_at: string }[]
  } | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!user) return
    setForm({
      nickname: user.nickname || '',
      motto: user.motto || '',
      wishlist: user.wishlist || '',
      photo_url: user.photo_url || '',
    })
    api('/me/history').then((h) => setHistory(h as typeof history))
  }, [user])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    await api<Profile>('/me', { method: 'PATCH', body: JSON.stringify(form) })
    await refresh()
    setMsg('Perfil atualizado')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-3xl text-pineDeep">Meu Perfil</h1>
      <form onSubmit={onSubmit} className="space-y-3 rounded-2xl bg-white/80 p-5 shadow-soft">
        <label className="block text-sm">
          Apelido
          <input
            className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
            value={form.nickname}
            onChange={(e) => setForm({ ...form, nickname: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Frase (motto)
          <input
            className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
            value={form.motto}
            onChange={(e) => setForm({ ...form, motto: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Foto (URL)
          <input
            className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
            value={form.photo_url}
            onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
          />
        </label>
        <label className="block text-sm">
          Lista de desejos
          <textarea
            className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
            rows={6}
            value={form.wishlist}
            onChange={(e) => setForm({ ...form, wishlist: e.target.value })}
            placeholder="Um item por linha. Links de imagem viram miniatura."
          />
        </label>
        <button type="submit" className="rounded-xl bg-pine px-4 py-2 font-semibold text-white">
          Salvar
        </button>
        {msg && <p className="text-sm text-pine">{msg}</p>}
      </form>

      <section className="rounded-2xl bg-white/80 p-5 shadow-soft text-sm">
        <h2 className="font-display text-xl">Histórico pessoal</h2>
        {history?.usuario_desde && (
          <p className="mt-2 text-ink/60">
            Usuário desde {new Date(history.usuario_desde).toLocaleDateString('pt-BR')}
          </p>
        )}
        <h3 className="mt-4 font-semibold">Apelidos anteriores</h3>
        <ul className="mt-1 space-y-1">
          {(history?.nicknames || []).map((n, i) => (
            <li key={i}>{n.nickname}</li>
          ))}
          {(history?.nicknames || []).length === 0 && <li className="text-ink/50">Nenhum ainda.</li>}
        </ul>
        <h3 className="mt-4 font-semibold">Revelações</h3>
        <ul className="mt-1 space-y-1">
          {(history?.reveals || []).map((r) => (
            <li key={r.group_id}>
              Grupo {r.group_id.slice(0, 8)}… — {new Date(r.first_revealed_at).toLocaleString('pt-BR')}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
