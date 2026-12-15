import { Calendar } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toDatetimeLocalValue } from '../lib/dateFormat'

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function snapMinute(m: number) {
  return Math.min(55, Math.round(m / 5) * 5)
}

function parseLocal(value: string): Date | null {
  if (!value) return null
  // datetime-local: YYYY-MM-DDTHH:mm — interpret as local wall time
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (m) {
    return new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
      0,
      0,
    )
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d
}

function formatLocal(d: Date) {
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function toLocalValue(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

type Props = {
  value: string
  onChange: (localValue: string) => void
  disabled?: boolean
  className?: string
  /** ISO string optional — used only for empty display fallback */
  isoFallback?: string | null
}

export function DateTimeField({ value, onChange, disabled, className = '' }: Props) {
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const selected = useMemo(() => {
    const raw = value || ''
    const d = parseLocal(raw)
    if (!d) return null
    d.setMinutes(snapMinute(d.getMinutes()), 0, 0)
    return d
  }, [value])

  const [view, setView] = useState(() => startOfMonth(selected || new Date()))
  const [hour, setHour] = useState(() => selected?.getHours() ?? 12)
  const [minute, setMinute] = useState(() => snapMinute(selected?.getMinutes() ?? 0))

  useEffect(() => {
    if (!selected) return
    setView(startOfMonth(selected))
    setHour(selected.getHours())
    setMinute(snapMinute(selected.getMinutes()))
  }, [selected])

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const days = useMemo(() => {
    const first = startOfMonth(view)
    const startPad = first.getDay()
    const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
    const cells: Array<{ day: number | null; date?: Date }> = []
    for (let i = 0; i < startPad; i++) cells.push({ day: null })
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, date: new Date(view.getFullYear(), view.getMonth(), day) })
    }
    while (cells.length % 7 !== 0) cells.push({ day: null })
    return cells
  }, [view])

  function commit(next: Date) {
    next.setMinutes(snapMinute(next.getMinutes()), 0, 0)
    onChange(toLocalValue(next))
  }

  function pickDay(date: Date) {
    const next = new Date(date)
    next.setHours(hour, minute, 0, 0)
    commit(next)
  }

  function pickHour(h: number) {
    setHour(h)
    const base = selected || new Date()
    const next = new Date(base)
    next.setHours(h, minute, 0, 0)
    commit(next)
  }

  function pickMinute(m: number) {
    setMinute(m)
    const base = selected || new Date()
    const next = new Date(base)
    next.setHours(hour, m, 0, 0)
    commit(next)
  }

  const display = selected ? formatLocal(selected) : 'Selecionar data e hora'

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        className="field mt-1 flex w-full items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:bg-frost disabled:text-muted"
        onFocus={() => {
          if (!disabled) setOpen(true)
        }}
        onClick={() => {
          if (!disabled) setOpen(true)
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className={selected ? 'text-ink' : 'text-muted'}>{display}</span>
        <Calendar size={18} className="shrink-0 text-berry" aria-hidden />
      </button>

      {open && !disabled && (
        <div
          className="absolute z-40 mt-2 w-[min(100vw-2rem,22rem)] rounded-2xl border border-line bg-snow p-3 shadow-soft"
          role="dialog"
          aria-label="Selecionar data e hora"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-sm font-semibold text-berry hover:bg-frost"
              onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
            >
              ‹
            </button>
            <p className="font-display text-sm font-bold text-ink">
              {MONTHS[view.getMonth()]} {view.getFullYear()}
            </p>
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-sm font-semibold text-berry hover:bg-frost"
              onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
            >
              ›
            </button>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((cell, idx) => {
              if (!cell.day || !cell.date) {
                return <span key={`e-${idx}`} className="h-8" />
              }
              const isSelected =
                selected &&
                cell.date.getFullYear() === selected.getFullYear() &&
                cell.date.getMonth() === selected.getMonth() &&
                cell.date.getDate() === selected.getDate()
              const isToday = (() => {
                const t = new Date()
                return (
                  cell.date.getFullYear() === t.getFullYear() &&
                  cell.date.getMonth() === t.getMonth() &&
                  cell.date.getDate() === t.getDate()
                )
              })()
              return (
                <button
                  key={cell.date.toISOString()}
                  type="button"
                  onClick={() => pickDay(cell.date!)}
                  className={`h-8 rounded-full text-sm font-semibold transition ${
                    isSelected
                      ? 'bg-berry text-white'
                      : isToday
                        ? 'bg-berry/15 text-berry'
                        : 'text-ink hover:bg-frost'
                  }`}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
            <div>
              <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wide text-muted">
                Hora
              </p>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-line bg-frost/50 p-1">
                {HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => pickHour(h)}
                    className={`block w-full rounded-lg px-2 py-1 text-left text-sm font-semibold ${
                      hour === h ? 'bg-berry text-white' : 'text-ink hover:bg-mist'
                    }`}
                  >
                    {pad(h)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wide text-muted">
                Min (5)
              </p>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-line bg-frost/50 p-1">
                {MINUTES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => pickMinute(m)}
                    className={`block w-full rounded-lg px-2 py-1 text-left text-sm font-semibold ${
                      minute === m ? 'bg-berry text-white' : 'text-ink hover:bg-mist'
                    }`}
                  >
                    {pad(m)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 flex justify-between gap-2">
            <button
              type="button"
              className="text-sm font-semibold text-muted underline"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
            >
              Limpar
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => setOpen(false)}>
              Pronto
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Convert ISO → local datetime-local string for the field. */
export function isoToFieldValue(iso?: string | null) {
  return toDatetimeLocalValue(iso)
}
