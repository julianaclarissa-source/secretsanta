import { useEffect, useState } from 'react'

function formatRemaining(ms: number) {
  if (ms <= 0) return 'O sorteio pode ser realizado a qualquer momento.'
  const totalSec = Math.floor(ms / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  const parts = []
  if (days) parts.push(`${days}d`)
  parts.push(`${hours.toString().padStart(2, '0')}h`)
  parts.push(`${mins.toString().padStart(2, '0')}m`)
  parts.push(`${secs.toString().padStart(2, '0')}s`)
  return parts.join(' ')
}

export function Countdown({ targetIso }: { targetIso: string | null | undefined }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!targetIso) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [targetIso])

  if (!targetIso) {
    return (
      <div className="rounded-2xl border border-dashed border-pine/30 bg-white/50 p-6 text-sm text-ink/70">
        O sorteio ainda não aconteceu. Aguarde o administrador disparar o sorteio.
      </div>
    )
  }

  const remaining = new Date(targetIso).getTime() - now
  return (
    <div className="rounded-2xl border border-dashed border-pine/30 bg-white/50 p-6 text-sm text-ink/70">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pine">Contagem regressiva</p>
      <p className="mt-2 font-display text-2xl text-pineDeep">{formatRemaining(remaining)}</p>
      <p className="mt-1 text-ink/50">até a data programada do sorteio</p>
    </div>
  )
}
