import { useState } from 'react'
import type { Assignment } from '../../api/types'

type Props = {
  assignment: Assignment | null
  loading?: boolean
  onFirstReveal?: () => void | Promise<void>
  compact?: boolean
}

function ReceiverCard({
  assignment,
  animClass,
  compact,
}: {
  assignment: Assignment
  animClass: string
  compact?: boolean
}) {
  return (
    <div className={`flex items-center gap-3 ${animClass}`}>
      {assignment.receiver.photo_url ? (
        <img
          src={assignment.receiver.photo_url}
          alt=""
          className={`rounded-full object-cover ring-2 ring-berry/30 ${compact ? 'h-10 w-10' : 'h-14 w-14'}`}
        />
      ) : (
        <div
          className={`grid place-items-center rounded-full bg-mist font-display text-forest ${
            compact ? 'h-10 w-10 text-sm' : 'h-14 w-14 text-lg'
          }`}
        >
          {assignment.receiver.nickname.slice(0, 1)}
        </div>
      )}
      <div className="min-w-0">
        <p className={`font-display font-bold text-ink ${compact ? 'text-lg' : 'text-xl'}`}>
          {assignment.receiver.nickname}
        </p>
        {assignment.receiver.motto && (
          <p className="truncate text-xs text-muted">{assignment.receiver.motto}</p>
        )}
      </div>
    </div>
  )
}

export function HoldToReveal({ assignment, loading, onFirstReveal, compact }: Props) {
  const [holding, setHolding] = useState(false)
  const [scratching, setScratching] = useState(false)
  const [faceFading, setFaceFading] = useState(false)
  const firstDone = Boolean(assignment?.first_revealed_at)
  const mode = assignment?.reveal_mode === 'face' ? 'face' : 'scratch'

  if (loading) {
    return <div className="panel p-4 text-sm text-muted">Carregando revelação…</div>
  }
  if (!assignment) {
    return (
      <div
        className={`rounded-xl border border-dashed border-line bg-snow/80 text-sm text-muted ${
          compact ? 'px-3 py-2' : 'p-4'
        }`}
      >
        Sorteio ainda não realizado — “Quem eu tirei” aparece aqui depois.
      </div>
    )
  }

  const showHoldContent = firstDone && holding
  const showFirstScratch = !firstDone && mode === 'scratch' && scratching

  async function startFirstReveal() {
    if (firstDone || !onFirstReveal) return
    if (mode === 'scratch') {
      setScratching(true)
      await onFirstReveal()
      return
    }
    setFaceFading(true)
    await onFirstReveal()
  }

  return (
    <div className={`panel overflow-hidden border-forest/15 ${compact ? 'p-3' : 'p-4'}`}>
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-forest">
        Quem eu tirei
      </p>
      <div className={`relative ${compact ? 'mt-2 min-h-12' : 'mt-3 min-h-16'}`}>
        {!firstDone && mode === 'scratch' && !scratching && (
          <button
            type="button"
            className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-[repeating-linear-gradient(135deg,#e86a6a_0_10px,#3d8f6e_10px_20px)] text-xs font-extrabold text-white shadow-depth"
            onClick={() => startFirstReveal()}
          >
            Raspe para revelar
          </button>
        )}

        {!firstDone && mode === 'face' && !faceFading && (
          <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={() => startFirstReveal()}>
            Revelar (Face Reveal)
          </button>
        )}

        {(showHoldContent || showFirstScratch || (mode === 'face' && faceFading)) && (
          <ReceiverCard
            assignment={assignment}
            compact={compact}
            animClass={
              mode === 'face' && !firstDone
                ? 'animate-[fadeUp_0.9s_ease-out]'
                : !firstDone
                  ? 'animate-scratchReveal'
                  : ''
            }
          />
        )}

        {firstDone && !holding && (
          <p className="text-xs text-muted">Segure o botão para ver.</p>
        )}
      </div>

      {firstDone && (
        <button
          type="button"
          className="btn-accent mt-2 w-full select-none py-2 text-sm"
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
        >
          Segure para ver quem tirei
        </button>
      )}
    </div>
  )
}
