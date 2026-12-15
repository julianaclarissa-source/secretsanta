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
  /** Share of viewport height filled from the bottom. */
  fillRatio?: number
  density?: number
}

export function SeasonalEmojiSandbox({ className = '', fillRatio = 0.65, density = 28 }: Props) {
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

    function makeParticle(settle = false): Particle {
      const sizeRoll = Math.random()
      const size = sizeRoll < 0.4 ? 16 + Math.random() * 10 : sizeRoll < 0.8 ? 26 + Math.random() * 12 : 36 + Math.random() * 14
      const top = fillTop()
      return {
        x: 12 + Math.random() * Math.max(1, w - 24),
        y: settle
          ? top + Math.random() * Math.max(1, h - top - 16)
          : -20 - Math.random() * 100,
        vx: (Math.random() - 0.5) * 40,
        vy: settle ? (Math.random() - 0.5) * 10 : 40 + Math.random() * 60,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        size,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 1.2,
      }
    }

    function seed() {
      const count = reduced ? Math.min(12, density) : density
      particles = Array.from({ length: count }, () => makeParticle(true))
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
      w = r.width
      h = r.height
      if (!seeded || wasEmpty) seed()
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

    const gravity = 900
    const bounce = 0.35
    const damp = 0.985

    function step(now: number) {
      if (!running) return
      raf = requestAnimationFrame(step)
      if (!visible || w < 2 || h < 2) return

      let dt = (now - last) / 1000
      last = now
      if (dt > 0.032) dt = 0.032

      ctx!.clearRect(0, 0, w, h)

      const top = fillTop()
      const floor = h - 12
      const pdx = pointer.active ? pointer.x - pointer.px : 0
      const pdy = pointer.active ? pointer.y - pointer.py : 0

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        if (!reduced) {
          p.vy += gravity * dt
          p.vx *= damp
          p.vy *= damp
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.rot += p.vr * dt

          if (pointer.active) {
            const dx = p.x - pointer.x
            const dy = p.y - pointer.y
            const distSq = dx * dx + dy * dy
            if (distSq < 140 * 140 && distSq > 0.01) {
              const dist = Math.sqrt(distSq)
              const near = (140 - dist) / 140
              p.vx += (dx / dist) * near * 720 * dt + pdx * near * 14
              p.vy += (dy / dist) * near * 720 * dt + pdy * near * 14
            }
          }

          if (p.x < 10) {
            p.x = 10
            p.vx = Math.abs(p.vx) * bounce
          } else if (p.x > w - 10) {
            p.x = w - 10
            p.vx = -Math.abs(p.vx) * bounce
          }

          if (p.y > floor) {
            p.y = floor
            p.vy = -Math.abs(p.vy) * bounce
            p.vx *= 0.92
            if (Math.abs(p.vy) < 28) p.vy = 0
          }

          // Keep pile inside the lower fill band
          if (p.y < top) {
            p.y = top
            if (p.vy < 0) p.vy *= -0.25
          }
        }

        ctx!.globalAlpha = 0.78
        ctx!.font = `${p.size}px "Apple Color Emoji","Segoe UI Emoji",sans-serif`
        ctx!.textAlign = 'center'
        ctx!.textBaseline = 'middle'
        if (Math.abs(p.rot) > 0.01) {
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
