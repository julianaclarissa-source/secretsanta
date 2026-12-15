import { useEffect, useRef } from 'react'

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  homeY: number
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
  /** Share of viewport height filled from the bottom. */
  fillRatio?: number
  density?: number
}

export function SeasonalEmojiSandbox({ className = '', fillRatio = 0.65, density = 64 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const season = resolveSeason()
    const emojis = SEASON_SETS[season]
    const reduced = prefersReducedMotion()
    const pointer = { x: -9999, y: -9999, px: -9999, py: -9999, active: false }
    let particles: Particle[] = []
    let raf = 0
    let running = true
    let visible = true
    let last = performance.now()
    let w = 0
    let h = 0
    let seeded = false

    function fillTop() {
      return h * (1 - fillRatio)
    }

    function makeParticle(): Particle {
      const top = fillTop()
      const band = Math.max(1, h - top - 20)
      // Bias slightly denser toward the bottom while still covering the full 65% band
      const t = Math.pow(Math.random(), 0.72)
      const homeY = top + 10 + t * band
      const sizeRoll = Math.random()
      const size =
        sizeRoll < 0.35 ? 22 + Math.random() * 12 : sizeRoll < 0.75 ? 34 + Math.random() * 14 : 48 + Math.random() * 18
      return {
        x: 16 + Math.random() * Math.max(1, w - 32),
        y: homeY + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20,
        homeY,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        size,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.8,
      }
    }

    function seed() {
      const count = reduced ? Math.min(24, density) : density
      particles = Array.from({ length: count }, () => makeParticle())
      seeded = true
    }

    function resize() {
      const r = wrap!.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      canvas!.width = Math.max(1, Math.floor(r.width * dpr))
      canvas!.height = Math.max(1, Math.floor(r.height * dpr))
      canvas!.style.width = `${r.width}px`
      canvas!.style.height = `${r.height}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const wasEmpty = w < 2 || h < 2
      const grewALot = Math.abs(r.height - h) > 80
      w = r.width
      h = r.height
      if (!seeded || wasEmpty || grewALot) seed()
    }

    resize()
    const ro = new ResizeObserver(() => resize())
    ro.observe(wrap)

    function onPointer(e: PointerEvent) {
      const r = wrap!.getBoundingClientRect()
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      ) {
        pointer.active = false
        return
      }
      pointer.px = pointer.active ? pointer.x : e.clientX - r.left
      pointer.py = pointer.active ? pointer.y : e.clientY - r.top
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      pointer.active = true
    }

    function onVisibility() {
      visible = document.visibilityState === 'visible'
      if (visible) last = performance.now()
    }

    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)

    const damp = 0.94
    const spring = 4.2
    const bounce = 0.4

    function step(now: number) {
      if (!running) return
      raf = requestAnimationFrame(step)
      if (!visible || w < 2 || h < 2) return

      let dt = (now - last) / 1000
      last = now
      if (dt > 0.032) dt = 0.032

      ctx!.clearRect(0, 0, w, h)

      const top = fillTop()
      const floor = h - 14
      const pdx = pointer.active ? pointer.x - pointer.px : 0
      const pdy = pointer.active ? pointer.y - pointer.py : 0

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        if (!reduced) {
          // Soft spring toward homeY keeps the cloud filling the band (no floor pile)
          p.vy += (p.homeY - p.y) * spring * dt
          p.vx *= damp
          p.vy *= damp
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.rot += p.vr * dt

          if (pointer.active) {
            const dx = p.x - pointer.x
            const dy = p.y - pointer.y
            const distSq = dx * dx + dy * dy
            if (distSq < 160 * 160 && distSq > 0.01) {
              const dist = Math.sqrt(distSq)
              const near = (160 - dist) / 160
              p.vx += (dx / dist) * near * 780 * dt + pdx * near * 16
              p.vy += (dy / dist) * near * 780 * dt + pdy * near * 16
            }
          }

          if (p.x < 12) {
            p.x = 12
            p.vx = Math.abs(p.vx) * bounce
          } else if (p.x > w - 12) {
            p.x = w - 12
            p.vx = -Math.abs(p.vx) * bounce
          }

          if (p.y < top + 6) {
            p.y = top + 6
            if (p.vy < 0) p.vy *= -0.35
          } else if (p.y > floor) {
            p.y = floor
            if (p.vy > 0) p.vy *= -0.35
          }
        }

        ctx!.globalAlpha = 0.82
        ctx!.font = `${p.size}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`
        ctx!.textAlign = 'center'
        ctx!.textBaseline = 'middle'
        if (Math.abs(p.rot) > 0.02) {
          ctx!.save()
          ctx!.translate(p.x, p.y)
          ctx!.rotate(p.rot)
          ctx!.fillText(p.emoji, 0, 0)
          ctx!.restore()
        } else {
          ctx!.fillText(p.emoji, p.x, p.y)
        }
      }

      ctx!.globalAlpha = 1
      pointer.px = pointer.x
      pointer.py = pointer.y
    }

    raf = requestAnimationFrame(step)

    return () => {
      running = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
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
