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
  targetX: number
  targetY: number
  vx: number
  vy: number
  r: number
  targetR: number
  state: 'resting' | 'dragging' | 'thrown'
  surfaceKey: string | null
  offsetX: number
  targetOffsetX: number
  wobble: number
  targetWobble: number
  age: number
  idleFrames: number
}

interface Surface {
  key: string
  kind: 'card' | 'button' | 'bottom'
  x: number
  y: number
  width: number
  maxHeight: number
  heights: Float32Array
  /** Per-bin organic multiplier so piles grow into soft uneven lobes like real drifts */
  driftProfile: Float32Array
  binWidth: number
  active: boolean
}

const BIN_WIDTH = 6
const GRAVITY = 0.24

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function createSurface(
  key: string,
  kind: Surface['kind'],
  x: number,
  y: number,
  width: number,
  maxHeight: number,
  initialHeight: number,
): Surface {
  const bins = Math.max(10, Math.ceil(width / BIN_WIDTH) + 1)
  const heights = new Float32Array(bins)
  const driftProfile = new Float32Array(bins)
  const phaseA = Math.random() * Math.PI * 2
  const phaseB = Math.random() * Math.PI * 2

  for (let i = 0; i < bins; i++) {
    const t = i / (bins - 1)
    const edgeTaper =
      kind === 'bottom' ? 1 : Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.32
    // Organic rolling hills / lobes (similar to thick drifting snowbanks)
    const lobe =
      0.72 +
      0.26 * Math.sin(t * Math.PI * 3.2 + phaseA) +
      0.16 * Math.cos(t * Math.PI * 6.5 + phaseB)
    driftProfile[i] = Math.max(0.35, lobe) * edgeTaper
    heights[i] = Math.max(0, Math.min(maxHeight, initialHeight * driftProfile[i]))
  }

  return {
    key,
    kind,
    x,
    y,
    width,
    maxHeight,
    heights,
    driftProfile,
    binWidth: width / (bins - 1),
    active: true,
  }
}

function depositSnow(surface: Surface, worldX: number, amount: number, spreadBins = 5) {
  const localX = worldX - surface.x
  if (localX < 0 || localX > surface.width) return
  const center = Math.round(localX / surface.binWidth)
  for (let i = center - spreadBins; i <= center + spreadBins; i++) {
    if (i < 0 || i >= surface.heights.length) continue
    const dist = Math.abs(i - center) / (spreadBins + 1)
    const weight = Math.cos(dist * Math.PI * 0.5) ** 1.3
    const cap = surface.maxHeight * Math.min(1.15, surface.driftProfile[i]) + 1
    surface.heights[i] = Math.min(cap, surface.heights[i] + amount * weight)
  }
}

/** Smooth Gaussian carve so clearing feels soft and powdery instead of jagged. */
function carveSnow(surface: Surface, worldX: number, radiusPx: number, strength: number): number {
  const localX = worldX - surface.x
  if (localX < -radiusPx || localX > surface.width + radiusPx) return 0
  const center = localX / surface.binWidth
  const spread = Math.max(2, Math.ceil((radiusPx * 1.4) / surface.binWidth))
  const sigma = Math.max(1.2, radiusPx / (surface.binWidth * 1.45))
  let collected = 0

  for (let i = Math.floor(center) - spread; i <= Math.ceil(center) + spread; i++) {
    if (i < 0 || i >= surface.heights.length) continue
    const d = (i - center) / sigma
    const weight = Math.exp(-0.5 * d * d)
    if (weight < 0.04) continue
    const remove = Math.min(surface.heights[i], strength * weight)
    surface.heights[i] -= remove
    collected += remove
  }
  return collected
}

function relaxSnow(surface: Surface) {
  const h = surface.heights
  const maxSlope = surface.kind === 'bottom' ? 1.25 : 1.05
  for (let i = 0; i < h.length - 1; i++) {
    const diff = h[i] - h[i + 1]
    if (diff > maxSlope) {
      const shift = (diff - maxSlope) * 0.18
      h[i] -= shift
      h[i + 1] += shift
    } else if (diff < -maxSlope) {
      const shift = (-diff - maxSlope) * 0.18
      h[i] += shift
      h[i + 1] -= shift
    }
  }
}

function sampleHeight(surface: Surface, worldX: number): number {
  const localX = worldX - surface.x
  if (localX < 0 || localX > surface.width) return 0
  const exact = localX / surface.binWidth
  const i0 = Math.min(surface.heights.length - 1, Math.max(0, Math.floor(exact)))
  const i1 = Math.min(surface.heights.length - 1, i0 + 1)
  const frac = exact - i0
  return lerp(surface.heights[i0], surface.heights[i1], frac)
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
  if (peak < 0.6) return

  const baseY = surface.y + (surface.kind === 'bottom' ? 0 : 2)

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(surface.x, baseY)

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

  // Plush soft shaded snow gradient
  const grad = ctx.createLinearGradient(0, baseY - peak, 0, baseY)
  if (resolvedTheme === 'dark') {
    grad.addColorStop(0, 'rgba(244, 247, 251, 0.97)')
    grad.addColorStop(0.55, 'rgba(226, 232, 240, 0.94)')
    grad.addColorStop(1, 'rgba(196, 205, 218, 0.9)')
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.99)')
    grad.addColorStop(0.6, 'rgba(240, 245, 251, 0.97)')
    grad.addColorStop(1, 'rgba(216, 226, 240, 0.95)')
  }

  if (resolvedTheme === 'light') {
    ctx.shadowColor = 'rgba(100, 116, 139, 0.22)'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 1
  }

  ctx.fillStyle = grad
  ctx.fill()

  if (resolvedTheme === 'light') {
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)'
    ctx.lineWidth = 0.85
    ctx.stroke()
  }

  ctx.restore()
}

function drawSnowball(
  ctx: CanvasRenderingContext2D,
  ball: Snowball,
  resolvedTheme: 'light' | 'dark',
) {
  if (ball.r < 1) return
  ctx.save()
  ctx.translate(ball.x, ball.y)
  ctx.rotate(ball.wobble)

  const grad = ctx.createRadialGradient(-ball.r * 0.3, -ball.r * 0.35, ball.r * 0.08, 0, 0, ball.r)
  if (resolvedTheme === 'dark') {
    grad.addColorStop(0, '#f8fafc')
    grad.addColorStop(0.68, '#e4eaf2')
    grad.addColorStop(1, '#c9d3e0')
    ctx.shadowColor = 'rgba(0, 0, 0, 0.36)'
    ctx.shadowBlur = 7
    ctx.shadowOffsetY = 2
  } else {
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.7, '#eef3f9')
    grad.addColorStop(1, '#ccd7e6')
    ctx.shadowColor = 'rgba(71, 85, 105, 0.24)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 2
  }

  ctx.beginPath()
  ctx.ellipse(0, 0, ball.r, ball.r * 0.96, 0, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()

  if (resolvedTheme === 'light') {
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)'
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
    const elementKeys = new WeakMap<HTMLElement, string>()
    let nextElementKey = 1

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

      // Bottom edge snowbank — grows generously over time
      const existingBottom = surfaces.get('bottom')
      if (!existingBottom || Math.abs(existingBottom.width - width) > 20) {
        surfaces.set('bottom', createSurface('bottom', 'bottom', 0, height, width, 92, 16))
      } else {
        existingBottom.y = height
        existingBottom.active = true
      }

      // Every opted-in element on the current page (Home, History, Settings)
      const nodes = document.querySelectorAll<HTMLElement>('[data-snow-surface]')
      nodes.forEach((el) => {
        const rect = el.getBoundingClientRect()
        if (rect.width < 28 || rect.height < 14) return
        if (rect.bottom < -40 || rect.top > height + 40) return

        let key = elementKeys.get(el)
        if (!key) {
          key = `el-${nextElementKey++}`
          elementKeys.set(el, key)
        }

        const kind = el.dataset.snowSurface === 'button' ? 'button' : 'card'
        const pad = kind === 'button' ? 8 : 2
        const x = rect.left + pad
        const w = Math.max(24, rect.width - pad * 2)
        const y = rect.top
        const maxH = kind === 'button' ? 18 : 54
        const initH = kind === 'button' ? 3.5 : 10

        const existing = surfaces.get(key)
        if (!existing || Math.abs(existing.width - w) > 24) {
          surfaces.set(key, createSurface(key, kind, x, y, w, maxH, initH))
        } else {
          existing.x = x
          existing.y = y
          existing.active = true
        }
      })

      // Drop resting snowballs if their element unmounted (e.g. switched tabs)
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        if (b.state === 'resting' && b.surfaceKey) {
          const s = surfaces.get(b.surfaceKey)
          if (!s || !s.active) {
            snowballs.splice(i, 1)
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
        r: tiny ? 0.65 + Math.random() * 0.72 : 1.15 + Math.random() * 0.65,
        speed: tiny ? 0.16 + Math.random() * 0.18 : 0.26 + Math.random() * 0.22,
        drift: 0.08 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
        opacity: tiny ? 0.35 + Math.random() * 0.32 : 0.48 + Math.random() * 0.34,
      }
    })

    const spawnPuffs = (x: number, y: number, count: number, spread = 2.0) => {
      for (let i = 0; i < count; i++) {
        puffs.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * spread * 1.9,
          vy: -0.5 - Math.random() * spread,
          r: 0.8 + Math.random() * 1.7,
          life: 0,
          maxLife: 24 + Math.random() * 26,
        })
      }
    }

    let draggingBall: Snowball | null = null
    let pointerDown = false
    let lastX = 0
    let lastY = 0
    let hasLast = false
    let velX = 0
    let velY = 0
    let hoverBall: Snowball | null = null
    let hoverSurfaceKey: string | null = null

    const hitSnowball = (px: number, py: number): Snowball | null => {
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        if (Math.hypot(px - b.x, py - b.y) <= b.r + 12) return b
      }
      return null
    }

    const sweepPoint = (px: number, py: number, dx: number) => {
      let touchedSurfaceKey: string | null = null

      for (const s of surfaces.values()) {
        if (!s.active) continue
        const topEdge = s.y - Math.max(s.maxHeight, 22) - 8
        const botEdge = s.y + (s.kind === 'bottom' ? 6 : 14)
        if (px < s.x - 10 || px > s.x + s.width + 10) continue
        if (py < topEdge || py > botEdge) continue

        touchedSurfaceKey = s.key
        const pileH = sampleHeight(s, px)
        if (pileH < 1.2) continue

        const removed = carveSnow(s, px, s.kind === 'button' ? 18 : 28, 1.35)
        if (removed > 0.12) {
          const pileY = s.y - sampleHeight(s, px)
          if (Math.random() < 0.72) {
            spawnPuffs(px, pileY, 1, 1.35)
          }

          if (!hoverBall || hoverSurfaceKey !== s.key || hoverBall.state !== 'resting') {
            const nearby = snowballs.find(
              (b) => b.state === 'resting' && b.surfaceKey === s.key && Math.abs(b.targetX - px) < 120,
            )
            if (nearby) {
              hoverBall = nearby
              hoverSurfaceKey = s.key
            } else if (snowballs.length < 8) {
              const offsetX = Math.max(10, Math.min(s.width - 10, px - s.x))
              const ball: Snowball = {
                x: s.x + offsetX,
                y: s.y - 4,
                targetX: s.x + offsetX,
                targetY: s.y - 6,
                vx: 0,
                vy: 0,
                r: 2,
                targetR: 5.5,
                state: 'resting',
                surfaceKey: s.key,
                offsetX,
                targetOffsetX: offsetX,
                wobble: 0,
                targetWobble: 0,
                age: 0,
                idleFrames: 0,
              }
              snowballs.push(ball)
              hoverBall = ball
              hoverSurfaceKey = s.key
            }
          }

          if (hoverBall) {
            const maxR = s.kind === 'button' ? 11 : s.kind === 'bottom' ? 24 : 23
            hoverBall.targetR = Math.min(maxR, hoverBall.targetR + removed * 0.16)
            hoverBall.targetOffsetX = Math.max(
              hoverBall.targetR,
              Math.min(s.width - hoverBall.targetR, px - s.x + (dx >= 0 ? 12 : -12)),
            )
            hoverBall.targetWobble += dx * 0.045
            hoverBall.idleFrames = 0
          }
        }
      }

      if (!touchedSurfaceKey) {
        hoverBall = null
        hoverSurfaceKey = null
      }
    }

    const sweepSegment = (x0: number, y0: number, x1: number, y1: number) => {
      const dist = Math.hypot(x1 - x0, y1 - y0)
      const steps = Math.min(8, Math.max(1, Math.ceil(dist / 10)))
      const stepDx = (x1 - x0) / steps
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        sweepPoint(lerp(x0, x1, t), lerp(y0, y1, t), stepDx)
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = true
      lastX = e.clientX
      lastY = e.clientY
      hasLast = true
      velX = 0
      velY = 0

      const hit = hitSnowball(e.clientX, e.clientY)
      if (hit) {
        draggingBall = hit
        hit.state = 'dragging'
        hit.surfaceKey = null
        hit.vx = 0
        hit.vy = 0
        hit.targetX = e.clientX
        hit.targetY = e.clientY
      } else {
        sweepPoint(e.clientX, e.clientY, 0)
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!hasLast) {
        lastX = e.clientX
        lastY = e.clientY
        hasLast = true
      }
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      velX = lerp(velX, dx, 0.5)
      velY = lerp(velY, dy, 0.5)

      if (draggingBall) {
        draggingBall.targetX = e.clientX
        draggingBall.targetY = e.clientY
        draggingBall.targetWobble += dx * 0.05
        lastX = e.clientX
        lastY = e.clientY
        return
      }

      // Hover clears & packs snowballs on desktop automatically; touch works on drag!
      const isMouseHover = e.pointerType === 'mouse'
      if ((isMouseHover || pointerDown) && Math.hypot(dx, dy) > 0.5) {
        sweepSegment(lastX, lastY, e.clientX, e.clientY)
      }

      lastX = e.clientX
      lastY = e.clientY
    }

    const onPointerUp = () => {
      if (draggingBall) {
        draggingBall.state = 'thrown'
        draggingBall.vx = Math.max(-14, Math.min(14, velX * 1.15))
        draggingBall.vy = Math.max(-15, Math.min(9, velY * 1.15 - 2.2))
        if (Math.hypot(draggingBall.vx, draggingBall.vy + 2.2) < 2) {
          draggingBall.vx = (Math.random() - 0.5) * 8
          draggingBall.vy = -8 - Math.random() * 2.5
        }
        draggingBall = null
      }
      pointerDown = false
    }

    const onDoubleClick = (e: MouseEvent) => {
      for (const s of surfaces.values()) {
        if (!s.active) continue
        if (e.clientX < s.x || e.clientX > s.x + s.width) continue
        if (e.clientY < s.y - s.maxHeight - 16 || e.clientY > s.y + 18) continue
        const cleared = carveSnow(s, e.clientX, 46, 14)
        if (cleared > 0.5) {
          spawnPuffs(e.clientX, s.y - 4, 14, 2.5)
          if (snowballs.length < 8) {
            const r = Math.min(s.kind === 'button' ? 11 : 22, Math.max(9, cleared * 0.2))
            const offsetX = Math.max(r, Math.min(s.width - r, e.clientX - s.x))
            snowballs.push({
              x: s.x + offsetX,
              y: s.y - r * 0.4,
              targetX: s.x + offsetX,
              targetY: s.y - r + 3,
              vx: 0,
              vy: 0,
              r: 3,
              targetR: r,
              state: 'resting',
              surfaceKey: s.key,
              offsetX,
              targetOffsetX: offsetX,
              wobble: 0,
              targetWobble: 0,
              age: 0,
              idleFrames: 0,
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
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    window.addEventListener('dblclick', onDoubleClick)
    window.addEventListener('resize', onResize)

    let t = 0
    let frame = 0
    let lastTime = performance.now()

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      frame += 1

      if (frame % 12 === 0) syncSurfaces()

      ctx.clearRect(0, 0, width, height)
      const theme = themeRef.current
      t += dt * 0.65

      // 1. Steady time-based winter accumulation (makes piles grow noticeably plush over time!)
      if (!reducedMotion) {
        for (const s of surfaces.values()) {
          if (!s.active) continue
          const growthRate =
            s.kind === 'bottom' ? 0.55 : s.kind === 'button' ? 0.22 : 0.48
          const step = growthRate * dt
          for (let i = 0; i < s.heights.length; i++) {
            const cap = s.maxHeight * Math.min(1.12, s.driftProfile[i])
            if (s.heights[i] < cap) {
              // Slightly faster growth along natural drift lobes
              s.heights[i] = Math.min(cap, s.heights[i] + step * s.driftProfile[i])
            }
          }
        }
      }

      // 2. Falling snow specks
      if (!reducedMotion) {
        for (const f of flakes) {
          f.y += f.speed
          f.x += Math.sin(t + f.phase) * f.drift

          let landed = false
          for (const s of surfaces.values()) {
            if (!s.active) continue
            if (f.x >= s.x && f.x <= s.x + s.width) {
              const pileTop = s.y - sampleHeight(s, f.x)
              if (f.y + f.r >= pileTop && f.y - f.speed <= pileTop + 4) {
                depositSnow(s, f.x, s.kind === 'bottom' ? 0.35 : 0.5, 4)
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
            ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.96, f.opacity + 0.2)})`
            ctx.fill()
            ctx.lineWidth = 0.55
            ctx.strokeStyle = `rgba(100, 116, 139, ${f.opacity * 0.65})`
            ctx.stroke()
          }
        }
      }

      // 3. Relax & draw accumulated snow piles
      for (const s of surfaces.values()) {
        if (!s.active) continue
        if (frame % 3 === 0) relaxSnow(s)
        drawSurfacePile(ctx, s, theme)
      }

      // 4. Smoothly interpolate & draw snowballs
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        b.age += 1

        if (b.state === 'resting' && b.surfaceKey) {
          const s = surfaces.get(b.surfaceKey)
          if (s && s.active) {
            b.offsetX = lerp(b.offsetX, b.targetOffsetX, 0.16)
            b.targetX = s.x + Math.max(b.r, Math.min(s.width - b.r, b.offsetX))
            b.targetY = s.y - sampleHeight(s, b.targetX) * 0.42 - b.r + 3
            b.x = lerp(b.x, b.targetX, 0.2)
            b.y = lerp(b.y, b.targetY, 0.18)
            b.r = lerp(b.r, b.targetR, 0.14)
            b.wobble = lerp(b.wobble, b.targetWobble, 0.14)
            b.idleFrames += 1
          }
        } else if (b.state === 'dragging') {
          b.x = lerp(b.x, b.targetX, 0.35)
          b.y = lerp(b.y, b.targetY, 0.35)
          b.r = lerp(b.r, b.targetR, 0.2)
          b.wobble = lerp(b.wobble, b.targetWobble, 0.2)
        } else if (b.state === 'thrown') {
          b.vy += GRAVITY
          b.x += b.vx
          b.y += b.vy
          b.wobble += b.vx * 0.04
          b.r = lerp(b.r, b.targetR, 0.2)

          const bottom = surfaces.get('bottom')
          const groundY = bottom ? height - sampleHeight(bottom, b.x) : height
          if (b.y + b.r * 0.6 >= groundY) {
            if (bottom) depositSnow(bottom, b.x, b.r * 0.65, 6)
            spawnPuffs(b.x, groundY - 2, 16, 3.0)
            snowballs.splice(i, 1)
            continue
          }
          if (b.x < -50 || b.x > width + 50) {
            snowballs.splice(i, 1)
            continue
          }
        }
        drawSnowball(ctx, b, theme)
      }

      // 5. Update & draw snow puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]
        p.life += 1
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1)
          continue
        }
        p.vy += 0.06
        p.x += p.vx
        p.y += p.vy
        const alpha = (1 - p.life / p.maxLife) ** 1.4 * 0.85
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle =
          theme === 'dark'
            ? `rgba(241, 245, 249, ${alpha})`
            : `rgba(220, 228, 240, ${alpha})`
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
