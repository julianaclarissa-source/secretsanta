const KEY = 'as_date_format'

export type DateFormatPref = 'pt-BR' | 'en-GB' | 'en-US' | 'ISO'

export function getDateFormat(): DateFormatPref {
  const v = localStorage.getItem(KEY)
  if (v === 'pt-BR' || v === 'en-GB' || v === 'en-US' || v === 'ISO') return v
  return 'pt-BR'
}

export function setDateFormat(v: DateFormatPref) {
  localStorage.setItem(KEY, v)
}

function parseUtc(iso: string) {
  const hasTz = /[zZ]|[+-]\d{2}:?\d{2}$/.test(iso)
  return new Date(hasTz ? iso : `${iso}Z`)
}

export function formatDateTime(iso?: string | null, withTime = true): string {
  if (!iso) return '—'
  const d = parseUtc(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pref = getDateFormat()
  if (pref === 'ISO') {
    return withTime ? d.toISOString().replace('T', ' ').slice(0, 16) : d.toISOString().slice(0, 10)
  }
  const locale = pref
  if (withTime) {
    return d.toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }
  return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Value for `<input type="datetime-local">` in local timezone. */
export function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return ''
  const d = parseUtc(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
