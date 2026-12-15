import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { Notification } from '../../api/types'
import { marks, noteMark } from '../../lib/marks'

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">
          <span aria-hidden className="mr-2">
            {marks.bell}
          </span>
          Central de Notificações
        </h1>
        <button
          type="button"
          className="text-sm font-bold text-forest underline"
          onClick={async () => {
            await api('/notifications/mark-all-read', { method: 'POST' })
            await load()
          }}
        >
          Marcar todas como lidas
        </button>
      </div>
      <ul className="space-y-2">
        {items.map((n) => {
          const mark = marks[noteMark(n.type, n.title, n.body)]
          return (
            <li
              key={n.id}
              className={`panel p-4 ${n.read ? 'opacity-75' : 'ring-1 ring-mint/30'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <span className="text-lg" aria-hidden>
                    {mark}
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{n.title}</p>
                    <p className="text-sm text-muted">{n.body}</p>
                    <p className="mt-1 text-xs text-muted/70">
                      {new Date(n.created_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    className="btn-ghost btn-sm shrink-0"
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
          )
        })}
        {items.length === 0 && (
          <li className="panel p-6 text-center text-muted">Nenhuma notificação.</li>
        )}
      </ul>
    </div>
  )
}
