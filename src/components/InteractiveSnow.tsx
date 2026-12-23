import { useEffect, useRef } from 'react'

interface InteractiveSnowProps {
  resolvedTheme: 'light' | 'dark'
}

interface Flake {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
  opacity: number
}

interface Puff {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  life: number
  maxLife: number
}

interface Snowball {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  state: 'resting' | 'thrown'
  surfaceKey: string | null
  offsetX: number
  wobble: number
}

interface Surface {
  key: string
  kind: 'card' | 'button' | 'bottom'
  x: number
  y: number
  width: number
  maxHeight: number
  heights: Float32Array
  binWidth: number
  active: boolean
}

const BIN_WIDTH = 6
const GRAVITY = 0.28

function createSurface(
  key: string,
  kind: Surface['kind'],
  x: number,
  y: number,
  width: number,
  maxHeight: number,
  initialHeight: number,
): Surface {
  const bins = Math.max(8, Math.ceil(width / BIN_WIDTH) + 1)
  const heights = new Float32Array(bins)
  for (let i = 0; i < bins; i++) {
    const t = i / (bins - 1)
    // Gentle rounded edges on cards/buttons, soft organic roll everywhere
    const edgeTaper = kind === 'bottom' ? 1 : Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.35
    const noise =
      Math.sin(t * 11 + x * 0.03) * 0.22 +
      Math.cos(t * 23 + y * 0.02) * 0.14 +
      1
    heights[i] = Math.max(0, Math.min(maxHeight, initialHeight * edgeTaper * noise))
  }
  return { key, kind, x, y, width, maxHeight, heights, binWidth: width / (bins - 1), active: true }
}

function depositSnow(surface: Surface, worldX: number, amount: number) {
  const localX = worldX - surface.x
  if (localX < 0 || localX > surface.width) return
  const center = Math.round(localX / surface.binWidth)
  const spread = surface.kind === 'bottom' ? 5 : 4
  for (let i = center - spread; i <= center + spread; i++) {
    if (i < 0 || i >= surface.heights.length) continue
    const dist = Math.abs(i - center) / (spread + 1)
    const weight = Math.cos(dist * Math.PI * 0.5)
    const t = i / (surface.heights.length - 1)
    const edgeTaper = surface.kind === 'bottom' ? 1 : Math.sin(t * Math.PI) ** 0.3
    const next = surface.heights[i] + amount * weight * edgeTaper
    surface.heights[i] = Math.min(surface.maxHeight * edgeTaper + 1, next)
  }
}

function carveSnow(surface: Surface, worldX: number, radiusPx: number, strength: number): number {
  const localX = worldX - surface.x
  if (localX < -radiusPx || localX > surface.width + radiusPx) return 0
  const center = Math.round(localX / surface.binWidth)
  const spread = Math.max(2, Math.ceil(radiusPx / surface.binWidth))
  let collected = 0
  for (let i = center - spread; i <= center + spread; i++) {
    if (i < 0 || i >= surface.heights.length) continue
    const dist = Math.abs(i - center) / (spread + 1)
    const factor = Math.max(0, 1 - dist * dist)
    const remove = Math.min(surface.heights[i], strength * factor)
    surface.heights[i] -= remove
    collected += remove
  }
  return collected
}

function relaxSnow(surface: Surface) {
  const h = surface.heights
  const maxSlope = surface.kind === 'bottom' ? 1.15 : 1.05
  for (let i = 0; i < h.length - 1; i++) {
    const diff = h[i] - h[i + 1]
    if (diff > maxSlope) {
      const shift = (diff - maxSlope) * 0.25
      h[i] -= shift
      h[i + 1] += shift
    } else if (diff < -maxSlope) {
      const shift = (-diff - maxSlope) * 0.25
      h[i] += shift
      h[i + 1] -= shift
    }
  }
}

function sampleHeight(surface: Surface, worldX: number): number {
  const localX = worldX - surface.x
  if (localX < 0 || localX > surface.width) return 0
  const idx = Math.min(
    surface.heights.length - 1,
    Math.max(0, Math.round(localX / surface.binWidth)),
  )
  return surface.heights[idx]
}

function drawSurfacePile(
  ctx: CanvasRenderingContext2D,
  surface: Surface,
  resolvedTheme: 'light' | 'dark',
) {
  const h = surface.heights
  const n = h.length
  let peak = 0
  for (let i = 0; i < n; i++) {
    if (h[i] > peak) peak = h[i]
  }
  if (peak < 0.8) return

  const baseY = surface.y + (surface.kind === 'bottom' ? 0 : 2)

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(surface.x, baseY)

  // Smooth curve across top ridge
  for (let i = 0; i < n; i++) {
    const px = surface.x + i * surface.binWidth
    const py = baseY - h[i]
    if (i === 0) {
      ctx.lineTo(px, py)
    } else {
      const prevX = surface.x + (i - 1) * surface.binWidth
      const prevY = baseY - h[i - 1]
      const midX = (prevX + px) * 0.5
      const midY = (prevY + py) * 0.5
      ctx.quadraticCurveTo(prevX, prevY, midX, midY)
    }
  }
  ctx.lineTo(surface.x + surface.width, baseY - h[n - 1])
  ctx.lineTo(surface.x + surface.width, baseY)
  ctx.closePath()

  // Soft shaded snow gradient matching reference look
  const grad = ctx.createLinearGradient(0, baseY - peak, 0, baseY)
  if (resolvedTheme === 'dark') {
    grad.addColorStop(0, 'rgba(241, 244, 248, 0.96)')
    grad.addColorStop(0.65, 'rgba(222, 228, 236, 0.92)')
    grad.addColorStop(1, 'rgba(195, 203, 214, 0.88)')
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)')
    grad.addColorStop(0.7, 'rgba(241, 245, 250, 0.96)')
    grad.addColorStop(1, 'rgba(220, 228, 240, 0.94)')
  }

  if (resolvedTheme === 'light') {
    ctx.shadowColor = 'rgba(100, 116, 139, 0.22)'
    ctx.shadowBlur = 4
    ctx.shadowOffsetY = 1
  }

  ctx.fillStyle = grad
  ctx.fill()

  if (resolvedTheme === 'light') {
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  ctx.restore()
}

function drawSnowball(
  ctx: CanvasRenderingContext2D,
  ball: Snowball,
  resolvedTheme: 'light' | 'dark',
) {
  ctx.save()
  ctx.translate(ball.x, ball.y)
  ctx.rotate(ball.wobble)

  const grad = ctx.createRadialGradient(-ball.r * 0.3, -ball.r * 0.35, ball.r * 0.1, 0, 0, ball.r)
  if (resolvedTheme === 'dark') {
    grad.addColorStop(0, '#f8fafc')
    grad.addColorStop(0.7, '#e2e8f0')
    grad.addColorStop(1, '#cbd5e1')
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 2
  } else {
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.72, '#eef2f7')
    grad.addColorStop(1, '#cfd9e6')
    ctx.shadowColor = 'rgba(71, 85, 105, 0.25)'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 2
  }

  // Slightly organic hand-packed contour
  ctx.beginPath()
  ctx.ellipse(0, 0, ball.r, ball.r * 0.96, 0, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()

  if (resolvedTheme === 'light') {
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  ctx.restore()
}

export function InteractiveSnow({ resolvedTheme }: InteractiveSnowProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const themeRef = useRef(resolvedTheme)
  themeRef.current = resolvedTheme

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let rafId = 0

    const surfaces = new Map<string, Surface>()
    const puffs: Puff[] = []
    const snowballs: Snowball[] = []

    const syncCanvasSize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const syncSurfaces = () => {
      for (const s of surfaces.values()) s.active = false

      // Bottom edge snowbank
      const existingBottom = surfaces.get('bottom')
      if (!existingBottom || Math.abs(existingBottom.width - width) > 20) {
        surfaces.set('bottom', createSurface('bottom', 'bottom', 0, height, width, 42, 10))
      } else {
        existingBottom.y = height
        existingBottom.active = true
      }

      // DOM elements opting in with data-snow-surface
      const nodes = document.querySelectorAll<HTMLElement>('[data-snow-surface]')
      nodes.forEach((el, idx) => {
        const rect = el.getBoundingClientRect()
        if (rect.width < 20 || rect.height < 12) return
        const kind = el.dataset.snowSurface === 'button' ? 'button' : 'card'
        const key = `${kind}-${idx}`
        const pad = kind === 'button' ? 10 : 4
        const x = rect.left + pad
        const w = Math.max(24, rect.width - pad * 2)
        const y = rect.top
        const maxH = kind === 'button' ? 13 : 28
        const initH = kind === 'button' ? 2.8 : 6.5

        const existing = surfaces.get(key)
        if (!existing || Math.abs(existing.width - w) > 24) {
          surfaces.set(key, createSurface(key, kind, x, y, w, maxH, initH))
        } else {
          existing.x = x
          existing.y = y
          existing.active = true
        }
      })

      // Keep resting snowballs anchored to their surface
      for (const ball of snowballs) {
        if (ball.state === 'resting' && ball.surfaceKey) {
          const s = surfaces.get(ball.surfaceKey)
          if (s && s.active) {
            ball.x = s.x + Math.max(ball.r, Math.min(s.width - ball.r, ball.offsetX))
            ball.y = s.y - sampleHeight(s, ball.x) * 0.45 - ball.r + 3
          }
        }
      }
    }

    syncCanvasSize()
    syncSurfaces()

    // Tiny, slow, gentle winter specks
    const flakeCount = width < 640 ? 55 : 95
    const flakes: Flake[] = Array.from({ length: flakeCount }, () => {
      const tiny = Math.random() < 0.72
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: tiny ? 0.65 + Math.random() * 0.75 : 1.2 + Math.random() * 0.7,
        speed: tiny ? 0.16 + Math.random() * 0.2 : 0.28 + Math.random() * 0.24,
        drift: 0.08 + Math.random() * 0.16,
        phase: Math.random() * Math.PI * 2,
        opacity: tiny ? 0.35 + Math.random() * 0.35 : 0.5 + Math.random() * 0.35,
      }
    })

    const spawnPuffs = (x: number, y: number, count: number, spread = 2.2) => {
      for (let i = 0; i < count; i++) {
        puffs.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * spread * 2,
          vy: -0.6 - Math.random() * spread,
          r: 0.9 + Math.random() * 1.8,
          life: 0,
          maxLife: 24 + Math.random() * 24,
        })
      }
    }

    // Pointer interaction: sweep snow to clear & pack a snowball; drag snowball to toss it
    let draggingBall: Snowball | null = null
    let pointerDown = false
    let lastX = 0
    let lastY = 0
    let velX = 0
    let velY = 0
    let activeSweepBall: Snowball | null = null
    let activeSweepKey: string | null = null

    const hitSnowball = (px: number, py: number): Snowball | null => {
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        if (Math.hypot(px - b.x, py - b.y) <= b.r + 12) return b
      }
      return null
    }

    const sweepAt = (px: number, py: number, dx: number) => {
      for (const s of surfaces.values()) {
        if (!s.active) continue
        const topEdge = s.y - s.maxHeight - 10
        const botEdge = s.y + (s.kind === 'bottom' ? 6 : 12)
        if (px < s.x - 10 || px > s.x + s.width + 10) continue
        if (py < topEdge || py > botEdge) continue

        const removed = carveSnow(s, px, s.kind === 'button' ? 16 : 24, 2.2)
        if (removed > 0.25) {
          const pileY = s.y - sampleHeight(s, px)
          spawnPuffs(px, pileY, 3, 1.5)

          // Pack cleared snow into a growing snowball on the same surface
          if (!activeSweepBall || activeSweepKey !== s.key) {
            // Reuse existing small resting ball on same surface if nearby
            const nearby = snowballs.find(
              (b) => b.state === 'resting' && b.surfaceKey === s.key && Math.abs(b.x - px) < 90,
            )
            if (nearby) {
              activeSweepBall = nearby
              activeSweepKey = s.key
            } else if (snowballs.length < 6) {
              const offsetX = Math.max(12, Math.min(s.width - 12, px - s.x))
              const ball: Snowball = {
                x: s.x + offsetX,
                y: s.y - 6,
                vx: 0,
                vy: 0,
                r: 5,
                state: 'resting',
                surfaceKey: s.key,
                offsetX,
                wobble: 0,
              }
              snowballs.push(ball)
              activeSweepBall = ball
              activeSweepKey = s.key
            }
          }

          if (activeSweepBall) {
            const maxR = s.kind === 'button' ? 10 : 21
            activeSweepBall.r = Math.min(maxR, activeSweepBall.r + removed * 0.14)
            activeSweepBall.offsetX = Math.max(
              activeSweepBall.r,
              Math.min(s.width - activeSweepBall.r, activeSweepBall.offsetX + dx * 0.35),
            )
            activeSweepBall.wobble += dx * 0.04
          }
        }
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = true
      lastX = e.clientX
      lastY = e.clientY
      velX = 0
      velY = 0
      activeSweepBall = null
      activeSweepKey = null

      const hit = hitSnowball(e.clientX, e.clientY)
      if (hit) {
        draggingBall = hit
        hit.state = 'thrown'
        hit.surfaceKey = null
        hit.vx = 0
        hit.vy = 0
      } else {
        sweepAt(e.clientX, e.clientY, 0)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      velX = dx
      velY = dy
      lastX = e.clientX
      lastY = e.clientY

      if (draggingBall) {
        draggingBall.x = e.clientX
        draggingBall.y = e.clientY
        draggingBall.wobble += dx * 0.05
        return
      }

      if (pointerDown) {
        sweepAt(e.clientX, e.clientY, dx)
      }
    }

    const onPointerUp = () => {
      if (draggingBall) {
        draggingBall.vx = Math.max(-14, Math.min(14, velX * 0.9))
        draggingBall.vy = Math.max(-16, Math.min(10, velY * 0.9 - 2.5))
        // If user just tapped a resting snowball, give it a playful arc toss!
        if (Math.hypot(draggingBall.vx, draggingBall.vy + 2.5) < 2) {
          draggingBall.vx = (Math.random() - 0.5) * 8
          draggingBall.vy = -8.5 - Math.random() * 2.5
        }
        draggingBall = null
      }
      pointerDown = false
      activeSweepBall = null
      activeSweepKey = null
    }

    const onDoubleClick = (e: MouseEvent) => {
      for (const s of surfaces.values()) {
        if (!s.active) continue
        if (e.clientX < s.x || e.clientX > s.x + s.width) continue
        if (e.clientY < s.y - s.maxHeight - 16 || e.clientY > s.y + 18) continue
        const cleared = carveSnow(s, e.clientX, 42, 12)
        if (cleared > 0.5) {
          spawnPuffs(e.clientX, s.y - 4, 14, 2.8)
          if (snowballs.length < 6) {
            const r = Math.min(s.kind === 'button' ? 10 : 20, Math.max(9, cleared * 0.25))
            const offsetX = Math.max(r, Math.min(s.width - r, e.clientX - s.x))
            snowballs.push({
              x: s.x + offsetX,
              y: s.y - r,
              vx: 0,
              vy: 0,
              r,
              state: 'resting',
              surfaceKey: s.key,
              offsetX,
              wobble: 0,
            })
          }
        }
      }
    }

    const onResize = () => {
      syncCanvasSize()
      syncSurfaces()
    }

    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('dblclick', onDoubleClick)
    window.addEventListener('resize', onResize)

    let t = 0
    let frame = 0

    const render = () => {
      frame += 1
      if (frame % 15 === 0) syncSurfaces()

      ctx.clearRect(0, 0, width, height)
      const theme = themeRef.current
      t += 0.008

      // 1. Update & draw falling flakes
      if (!reducedMotion) {
        for (const f of flakes) {
          f.y += f.speed
          f.x += Math.sin(t + f.phase) * f.drift

          // Check collision with active snow surfaces
          let landed = false
          for (const s of surfaces.values()) {
            if (!s.active) continue
            if (f.x >= s.x && f.x <= s.x + s.width) {
              const pileTop = s.y - sampleHeight(s, f.x)
              if (f.y + f.r >= pileTop && f.y - f.speed <= pileTop + 4) {
                depositSnow(s, f.x, s.kind === 'bottom' ? 0.5 : 0.72)
                landed = true
                break
              }
            }
          }

          if (landed || f.y > height + 6) {
            f.y = -4 - Math.random() * 14
            f.x = Math.random() * width
          }
          if (f.x > width + 6) f.x = -6
          if (f.x < -6) f.x = width + 6

          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
          if (theme === 'dark') {
            ctx.fillStyle = `rgba(232, 238, 248, ${f.opacity})`
            ctx.fill()
          } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, f.opacity + 0.2)})`
            ctx.fill()
            ctx.lineWidth = 0.55
            ctx.strokeStyle = `rgba(100, 116, 139, ${f.opacity * 0.65})`
            ctx.stroke()
          }
        }
      }

      // 2. Gently relax and draw accumulated snow piles
      for (const s of surfaces.values()) {
        if (!s.active) continue
        if (frame % 4 === 0) relaxSnow(s)
        drawSurfacePile(ctx, s, theme)
      }

      // 3. Update & draw snowballs
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        if (b.state === 'thrown' && b !== draggingBall) {
          b.vy += GRAVITY
          b.x += b.vx
          b.y += b.vy
          b.wobble += b.vx * 0.04

          // Check landing on bottom snowbank
          const bottom = surfaces.get('bottom')
          const groundY = bottom ? height - sampleHeight(bottom, b.x) : height
          if (b.y + b.r * 0.6 >= groundY) {
            if (bottom) depositSnow(bottom, b.x, b.r * 0.55)
            spawnPuffs(b.x, groundY - 2, 16, 3.2)
            snowballs.splice(i, 1)
            continue
          }
          if (b.x < -40 || b.x > width + 40) {
            snowballs.splice(i, 1)
            continue
          }
        }
        drawSnowball(ctx, b, theme)
      }

      // 4. Update & draw snow puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]
        p.life += 1
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1)
          continue
        }
        p.vy += 0.08
        p.x += p.vx
        p.y += p.vy
        const alpha = (1 - p.life / p.maxLife) * 0.9
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle =
          theme === 'dark'
            ? `rgba(241, 245, 249, ${alpha})`
            : `rgba(226, 232, 240, ${alpha})`
        ctx.fill()
      }

      rafId = window.requestAnimationFrame(render)
    }

    rafId = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('dblclick', onDoubleClick)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20"
    />
  )
}
