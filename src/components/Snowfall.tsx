import { useEffect, useRef } from 'react'

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
  opacity: number
  layer: 0 | 1
}

interface SnowfallProps {
  resolvedTheme: 'light' | 'dark'
}

export function Snowfall({ resolvedTheme }: SnowfallProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()

    const count = width < 640 ? 40 : 68
    const flakes: Flake[] = Array.from({ length: count }, (_, i) => {
      const layer: 0 | 1 = i % 3 === 0 ? 1 : 0
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: layer === 1 ? 2 + Math.random() * 1.9 : 1.1 + Math.random() * 1.3,
        speed: layer === 1 ? 0.55 + Math.random() * 0.45 : 0.28 + Math.random() * 0.28,
        drift: layer === 1 ? 0.35 + Math.random() * 0.35 : 0.15 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        opacity:
          resolvedTheme === 'dark'
            ? layer === 1
              ? 0.55 + Math.random() * 0.3
              : 0.25 + Math.random() * 0.25
            : layer === 1
              ? 0.65 + Math.random() * 0.25
              : 0.38 + Math.random() * 0.28,
        layer,
      }
    })

    let t = 0
    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      t += 0.012

      for (const f of flakes) {
        f.y += f.speed
        f.x += Math.sin(t + f.phase) * f.drift

        if (f.y > height + 8) {
          f.y = -8
          f.x = Math.random() * width
        }
        if (f.x > width + 8) f.x = -8
        if (f.x < -8) f.x = width + 8

        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)

        if (resolvedTheme === 'dark') {
          ctx.fillStyle = `rgba(232, 238, 250, ${f.opacity})`
          ctx.fill()
        } else {
          // Subtle frosted blue-slate outline/tint so flakes show cleanly on #F5F6F8
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, f.opacity + 0.15)})`
          ctx.fill()
          ctx.lineWidth = 0.6
          ctx.strokeStyle = `rgba(148, 163, 184, ${f.opacity * 0.65})`
          ctx.stroke()
        }
      }

      rafId = window.requestAnimationFrame(draw)
    }

    rafId = window.requestAnimationFrame(draw)
    window.addEventListener('resize', resize)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [resolvedTheme])

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
      />
      {/* Gentle bottom snowbank */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="block h-10 w-full sm:h-12"
        >
          <path
            d="M0,40 C160,12 310,56 500,34 C690,12 860,54 1060,30 C1230,10 1350,42 1440,28 L1440,72 L0,72 Z"
            fill="var(--snow-bank-back)"
          />
          <path
            d="M0,52 C190,34 360,62 580,44 C790,26 980,60 1200,40 C1320,30 1390,46 1440,42 L1440,72 L0,72 Z"
            fill="var(--snow-bank-front)"
          />
        </svg>
      </div>
    </>
  )
}
