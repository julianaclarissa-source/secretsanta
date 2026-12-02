import { useState } from 'react'
import type { Assignment } from '../../api/types'

type Props = {
  assignment: Assignment | null
  loading?: boolean
  onFirstReveal?: () => void | Promise<void>
}

function ReceiverCard({
  assignment,
  animClass,
}: {
  assignment: Assignment
  animClass: string
}) {
  return (
    <div className={`flex items-center gap-4 ${animClass}`}>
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
  )
}

export function HoldToReveal({ assignment, loading, onFirstReveal }: Props) {
  const [holding, setHolding] = useState(false)
  const [scratching, setScratching] = useState(false)
  const [faceFading, setFaceFading] = useState(false)
  const firstDone = Boolean(assignment?.first_revealed_at)
  const mode = assignment?.reveal_mode === 'face' ? 'face' : 'scratch'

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
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-pine to-pineDeep p-1 shadow-soft">
      <div className="rounded-[14px] bg-snow p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pine">Quem eu tirei</p>
        <div className="mt-4 min-h-24 relative">
          {!firstDone && mode === 'scratch' && !scratching && (
            <button
              type="button"
              className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-[repeating-linear-gradient(135deg,#c4a35a_0_12px,#b8923f_12px_24px)] text-sm font-bold text-pineDeep shadow-inner"
              onClick={() => startFirstReveal()}
            >
              Raspe aqui para revelar
            </button>
          )}

          {!firstDone && mode === 'face' && !faceFading && (
            <div className="space-y-3">
              <div className="grid h-20 w-20 place-items-center rounded-full bg-mist text-ink/30 font-display text-3xl">
                ?
              </div>
              <button
                type="button"
                className="rounded-xl bg-berry px-4 py-3 font-semibold text-white"
                onClick={() => startFirstReveal()}
              >
                Revelar foto (Face Reveal)
              </button>
            </div>
          )}

          {(showHoldContent || showFirstScratch || (mode === 'face' && faceFading)) && (
            <ReceiverCard
              assignment={assignment}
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
            <p className="text-ink/50">Segure o botão para ver o nome e a foto.</p>
          )}
        </div>

        {firstDone && (
          <button
            type="button"
            className="mt-4 w-full select-none rounded-xl bg-berry px-4 py-3 font-semibold text-white active:scale-[0.99]"
            onPointerDown={() => setHolding(true)}
            onPointerUp={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
            onPointerCancel={() => setHolding(false)}
          >
            Segure para ver quem tirei
          </button>
        )}
      </div>
    </div>
  )
}
