import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Notification } from '../../api/types'

export function SinoPage() {
  const [items, setItems] = useState<Notification[]>([])

  async function load() {
    setItems(await api<Notification[]>('/notifications'))
  }

  useEffect(() => {
    load().catch(() => undefined)
  }, [])

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl text-pineDeep">Central de Notificações</h1>
        <button
          type="button"
          className="text-sm text-pine underline"
          onClick={async () => {
            await api('/notifications/mark-all-read', { method: 'POST' })
            await load()
          }}
        >
          Marcar todas como lidas
        </button>
      </div>
      <ul className="space-y-2">
        {items.map((n) => (
          <li
            key={n.id}
            className={`rounded-2xl p-4 shadow-soft ${n.read ? 'bg-white/50' : 'bg-white'}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{n.title}</p>
                <p className="text-sm text-ink/70">{n.body}</p>
                <p className="mt-1 text-xs text-ink/40">
                  {new Date(n.created_at).toLocaleString('pt-BR')}
                </p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  className="text-xs text-pine"
                  onClick={async () => {
                    await api(`/notifications/${n.id}/read`, { method: 'POST' })
                    await load()
                  }}
                >
                  Lida
                </button>
              )}
            </div>
          </li>
        ))}
        {items.length === 0 && <li className="text-ink/50">Nenhuma notificação.</li>}
      </ul>
    </div>
  )
}
