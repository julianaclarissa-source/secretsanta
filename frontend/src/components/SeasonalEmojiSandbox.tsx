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
  christmas: ['🎄', '🎁', '❄️', '⭐', '🎅', '🦌', '🕯️', '🔔', '🧦', '✨'],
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

export function SeasonalEmojiSandbox({ className = '' }: { className?: string }) {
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
    const pointer = { x: -9999, y: -9999, active: false }
    let particles: Particle[] = []
    let raf = 0
    let running = true

    function resize() {
      const r = wrap!.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = Math.max(1, Math.floor(r.width * dpr))
      canvas!.height = Math.max(1, Math.floor(r.height * dpr))
      canvas!.style.width = `${r.width}px`
      canvas!.style.height = `${r.height}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      return { w: r.width, h: r.height }
    }

    function spawn(count: number, w: number, h: number) {
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.4 - 40,
        vx: (Math.random() - 0.5) * 0.6,
        vy: Math.random() * 0.8 + 0.2,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        size: 18 + Math.random() * 16,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.04,
      }))
    }

    let { w, h } = resize()
    spawn(reduced ? 12 : 28, w, h)

    function onPointer(e: PointerEvent) {
      const r = wrap!.getBoundingClientRect()
      const inside =
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      if (!inside) {
        pointer.active = false
        return
      }
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      pointer.active = true
    }

    // Track pointer on document so sandbox reacts without stealing clicks from hub content.
    window.addEventListener('pointermove', onPointer)

    const onResize = () => {
      ;({ w, h } = resize())
    }
    window.addEventListener('resize', onResize)

    const gravity = 0.08
    const bounce = 0.55
    const friction = 0.995

    function step() {
      if (!running) return
      ctx!.clearRect(0, 0, w, h)

      for (const p of particles) {
        if (!reduced) {
          p.vy += gravity
          p.vx *= friction
          p.vy *= friction
          p.x += p.vx
          p.y += p.vy
          p.rot += p.vr

          if (pointer.active) {
            const dx = p.x - pointer.x
            const dy = p.y - pointer.y
            const dist = Math.hypot(dx, dy) || 1
            if (dist < 120) {
              const force = ((120 - dist) / 120) * 1.4
              p.vx += (dx / dist) * force
              p.vy += (dy / dist) * force
            }
          }

          if (p.x < 0) {
            p.x = 0
            p.vx *= -bounce
          } else if (p.x > w) {
            p.x = w
            p.vx *= -bounce
          }
          if (p.y > h - 8) {
            p.y = h - 8
            p.vy *= -bounce
            p.vx *= 0.9
            if (Math.abs(p.vy) < 0.4) p.vy = 0
          }
          if (p.y < -60) {
            p.y = -40
            p.vy = Math.abs(p.vy) * 0.3
          }
        }

        ctx!.save()
        ctx!.translate(p.x, p.y)
        ctx!.rotate(p.rot)
        ctx!.globalAlpha = 0.72
        ctx!.font = `${p.size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
        ctx!.textAlign = 'center'
        ctx!.textBaseline = 'middle'
        ctx!.fillText(p.emoji, 0, 0)
        ctx!.restore()
      }

      raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)

    return () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', onResize)
    }
  }, [])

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
