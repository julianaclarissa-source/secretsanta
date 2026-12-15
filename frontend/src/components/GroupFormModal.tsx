import { useEffect, useState, type FormEvent } from 'react'

export type GroupFormValues = {
  name: string
  draw_at: string
  delivery_at: string
}

type Props = {
  open: boolean
  title: string
  submitLabel?: string
  initial: GroupFormValues
  onClose: () => void
  onSubmit: (values: GroupFormValues) => Promise<void>
}

export function GroupFormModal({
  open,
  title,
  submitLabel = 'Salvar',
  initial,
  onClose,
  onSubmit,
}: Props) {
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setForm(initial)
      setError('')
    }
  }, [open, initial])

  if (!open) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(form)
      onClose()
    } catch (err: unknown) {
      setError((err as { message?: string }).message || 'Não foi possível salvar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/35 p-4 backdrop-blur-[2px]">
      <div className="panel w-full max-w-md p-5 shadow-soft">
        <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
        <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
          <label className="block text-sm">
            Nome do grupo
            <input
              className="field mt-1"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              minLength={2}
              autoFocus
            />
          </label>
          <label className="block text-sm">
            Data do sorteio (opcional)
            <input
              type="datetime-local"
              className="field mt-1"
              value={form.draw_at}
              onChange={(e) => setForm({ ...form, draw_at: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Data da entrega do presente (opcional)
            <input
              type="datetime-local"
              className="field mt-1"
              value={form.delivery_at}
              onChange={(e) => setForm({ ...form, delivery_at: e.target.value })}
            />
          </label>
          {error && <p className="text-sm text-berryDeep">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost btn-sm" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary btn-sm" disabled={busy}>
              {busy ? 'Salvando…' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function emptyGroupForm(name = ''): GroupFormValues {
  return { name, draw_at: '', delivery_at: '' }
}

export function formToPayload(form: GroupFormValues) {
  return {
    name: form.name.trim(),
    draw_at: form.draw_at ? new Date(form.draw_at).toISOString() : null,
    delivery_at: form.delivery_at ? new Date(form.delivery_at).toISOString() : null,
  }
}
