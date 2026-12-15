import { useEffect, useRef } from 'react'

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  emoji: string
  size: number
  rot: number
  vr: number
}

const SEASON_SETS: Record<string, string[]> = {
  christmas: ['🎄', '🎁', '❄️', '⭐', '🎅', '🦌', '🕯️', '🔔', '🧦', '✨', '🎀', '☃️'],
  halloween: ['🎃', '👻', '🦇', '🕷️', '🕸️', '🍬', '🌙', '🧙'],
  vacation: ['☀️', '🏖️', '🌴', '🍉', '🍦', '🕶️', '🌊', '✈️'],
  party: ['🎉', '🎊', '🎈', '🥳', '✨', '🎀', '🍾', '💫'],
}

function resolveSeason(d = new Date()): keyof typeof SEASON_SETS {
  const m = d.getMonth() + 1
  if (m === 12 || m === 1) return 'christmas'
  if (m === 10) return 'halloween'
  if (m >= 6 && m <= 8) return 'vacation'
  return 'party'
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

type Props = {
  className?: string
  /** Share of the viewport height the emoji pile may occupy (from the bottom). */
  fillRatio?: number
  density?: number
}

export function SeasonalEmojiSandbox({ className = '', fillRatio = 0.65, density = 48 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const season = resolveSeason()
    const emojis = SEASON_SETS[season]
    const reduced = prefersReducedMotion()
    const pointer = { x: -9999, y: -9999, px: -9999, py: -9999, active: false }
    let particles: Particle[] = []
    let raf = 0
    let running = true
    let last = performance.now()
    let w = 0
    let h = 0

    function resize() {
      const r = wrap!.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = Math.max(1, Math.floor(r.width * dpr))
      canvas!.height = Math.max(1, Math.floor(r.height * dpr))
      canvas!.style.width = `${r.width}px`
      canvas!.style.height = `${r.height}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      w = r.width
      h = r.height
    }

    /** Top of the fill zone — emojis settle between this line and the bottom. */
    function fillTop() {
      return h * (1 - fillRatio)
    }

    function makeParticle(fromTop = true): Particle {
      const sizeRoll = Math.random()
      const size =
        sizeRoll < 0.35 ? 14 + Math.random() * 10 : sizeRoll < 0.75 ? 24 + Math.random() * 14 : 38 + Math.random() * 24
      return {
        x: Math.random() * w,
        y: fromTop ? -40 - Math.random() * 180 : fillTop() + Math.random() * (h - fillTop()),
        vx: (Math.random() - 0.5) * 80,
        vy: 30 + Math.random() * 70,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        size,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 2,
      }
    }

    resize()
    const count = reduced ? Math.min(18, density) : density
    particles = Array.from({ length: count }, (_, i) => makeParticle(i % 3 !== 0))

    function onPointer(e: PointerEvent) {
      const r = wrap!.getBoundingClientRect()
      const inside =
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      if (!inside) {
        pointer.active = false
        return
      }
      pointer.px = pointer.x
      pointer.py = pointer.y
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      pointer.active = true
    }

    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('resize', resize)

    const gravity = 1100
    const bounce = 0.32
    const air = 0.988
    const floorPad = 10

    function step(now: number) {
      if (!running) return
      let dt = (now - last) / 1000
      last = now
      if (dt > 0.033) dt = 0.033

      ctx!.clearRect(0, 0, w, h)

      const top = fillTop()
      const floor = h - floorPad
      const pointerDx = pointer.active ? pointer.x - pointer.px : 0
      const pointerDy = pointer.active ? pointer.y - pointer.py : 0
      const pointerSpeed = Math.hypot(pointerDx, pointerDy)

      for (const p of particles) {
        if (!reduced) {
          p.vy += gravity * dt
          p.vx *= air
          p.vy *= air
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.rot += p.vr * dt

          // Cursor stirs settled emojis — push in motion direction + local scatter
          if (pointer.active) {
            const dx = p.x - pointer.x
            const dy = p.y - pointer.y
            const dist = Math.hypot(dx, dy) || 1
            if (dist < 160) {
              const near = (160 - dist) / 160
              const push = near * 900
              p.vx += (dx / dist) * push * dt
              p.vy += (dy / dist) * push * dt
              if (pointerSpeed > 0.5) {
                p.vx += pointerDx * near * 18
                p.vy += pointerDy * near * 18
              }
            }
          }

          if (p.x < 8) {
            p.x = 8
            p.vx *= -bounce
          } else if (p.x > w - 8) {
            p.x = w - 8
            p.vx *= -bounce
          }

          // Soft ceiling of the fill zone once mostly settled (keeps pile ~65%)
          if (p.y < top && Math.abs(p.vy) < 40 && Math.abs(p.vx) < 40) {
            p.y = top + Math.random() * 8
            p.vy = Math.abs(p.vy) * 0.2
          }

          if (p.y > floor) {
            p.y = floor
            p.vy *= -bounce
            p.vx *= 0.9
            if (Math.abs(p.vy) < 40) p.vy = 0
          }

          // Light particle–particle separation so they don't form a single line
          for (const q of particles) {
            if (q === p) continue
            const dx = p.x - q.x
            const dy = p.y - q.y
            const min = (p.size + q.size) * 0.38
            const d = Math.hypot(dx, dy) || 1
            if (d < min) {
              const overlap = (min - d) / d
              p.x += dx * overlap * 0.5
              p.y += dy * overlap * 0.5
              q.x -= dx * overlap * 0.5
              q.y -= dy * overlap * 0.5
            }
          }
        }

        ctx!.save()
        ctx!.translate(p.x, p.y)
        ctx!.rotate(p.rot)
        ctx!.globalAlpha = 0.72
        ctx!.font = `${p.size}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`
        ctx!.textAlign = 'center'
        ctx!.textBaseline = 'middle'
        ctx!.fillText(p.emoji, 0, 0)
        ctx!.restore()
      }

      // Keep a trickle of fallers until the lower zone feels full
      if (!reduced && Math.random() < 0.015) {
        const resting = particles.filter((p) => p.y > top && Math.abs(p.vy) < 50).length
        if (resting < density * 0.85) {
          const i = Math.floor(Math.random() * particles.length)
          particles[i] = makeParticle(true)
        }
      }

      pointer.px = pointer.x
      pointer.py = pointer.y

      raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)

    return () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', resize)
    }
  }, [fillRatio, density])

  return (
    <div
      ref={wrapRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  )
}
