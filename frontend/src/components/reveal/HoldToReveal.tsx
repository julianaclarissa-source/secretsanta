import { useState } from 'react'
import type { Assignment } from '../../api/types'

type Props = {
  assignment: Assignment | null
  loading?: boolean
  onFirstReveal?: () => void
}

export function HoldToReveal({ assignment, loading, onFirstReveal }: Props) {
  const [holding, setHolding] = useState(false)
  const firstDone = Boolean(assignment?.first_revealed_at)

  if (loading) {
    return <div className="rounded-2xl bg-mist/80 p-6 text-sm text-ink/60">Carregando revelação…</div>
  }
  if (!assignment) {
    return (
      <div className="rounded-2xl border border-dashed border-pine/30 bg-white/50 p-6 text-sm text-ink/70">
        O sorteio ainda não aconteceu. Aguarde a contagem regressiva.
      </div>
    )
  }

  const show = !firstDone || holding

  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-pine to-pineDeep p-1 shadow-soft">
      <div className="rounded-[14px] bg-snow p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pine">Quem eu tirei</p>
        <div className="mt-4 min-h-24">
          {show ? (
            <div className={`flex items-center gap-4 ${!firstDone ? 'animate-scratchReveal' : ''}`}>
              {assignment.receiver.photo_url ? (
                <img
                  src={assignment.receiver.photo_url}
                  alt=""
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-gold"
                />
              ) : (
                <div className="grid h-16 w-16 place-items-center rounded-full bg-mist font-display text-xl text-pine">
                  {assignment.receiver.nickname.slice(0, 1)}
                </div>
              )}
              <div>
                <p className="font-display text-2xl text-ink">{assignment.receiver.nickname}</p>
                <p className="text-sm text-ink/60">{assignment.receiver.motto}</p>
              </div>
            </div>
          ) : (
            <p className="text-ink/50">Segure o botão para ver o nome e a foto.</p>
          )}
        </div>
        <button
          type="button"
          className="mt-4 w-full select-none rounded-xl bg-berry px-4 py-3 font-semibold text-white active:scale-[0.99]"
          onPointerDown={() => {
            setHolding(true)
            if (!firstDone) onFirstReveal?.()
          }}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
        >
          {firstDone ? 'Segure para ver quem tirei' : 'Revelar agora'}
        </button>
      </div>
    </div>
  )
}
