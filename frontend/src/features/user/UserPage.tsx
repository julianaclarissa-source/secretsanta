import { useState } from 'react'
import { api } from '../../api/client'
import { useAuth } from '../auth/AuthContext'

export function UserPage() {
  const { user, refresh, mode } = useAuth()
  const [phone, setPhone] = useState(user?.phone || '')
  const [msg, setMsg] = useState('')

  if (!user) return null

  async function savePrefs(patch: Record<string, unknown>) {
    await api('/me', { method: 'PATCH', body: JSON.stringify(patch) })
    await refresh()
    setMsg('Preferências salvas')
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="font-display text-3xl text-pineDeep">User</h1>
      <section className="rounded-2xl bg-white/80 p-5 shadow-soft space-y-3">
        <p className="text-sm text-ink/60">Login: {mode === 'supabase' ? 'Google / E-mail' : 'Modo teste'}</p>
        <p className="font-semibold">{user.email}</p>
        <label className="block text-sm">
          Celular (WhatsApp — envio adiado no MVP; só cadastro)
          <input
            className="mt-1 w-full rounded-lg border border-ink/10 px-3 py-2"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+5511987654321"
          />
        </label>
        <button
          type="button"
          className="rounded-lg bg-pine px-3 py-1.5 text-sm text-white"
          onClick={() => savePrefs({ phone })}
        >
          Salvar celular
        </button>
      </section>

      <section className="rounded-2xl bg-white/80 p-5 shadow-soft space-y-3">
        <h2 className="font-display text-xl">Preferências de alertas</h2>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={user.notify_sino}
            onChange={(e) => savePrefs({ notify_sino: e.target.checked })}
          />
          Sino no app
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={user.notify_email_digest}
            onChange={(e) => savePrefs({ notify_email_digest: e.target.checked })}
          />
          Resumo diário por e-mail (assunto neutro)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={user.notify_operational_email}
            onChange={(e) => savePrefs({ notify_operational_email: e.target.checked })}
          />
          E-mails operacionais (convite, sorteio, cancelamento)
        </label>
      </section>
      {msg && <p className="text-sm text-pine">{msg}</p>}
    </div>
  )
}
