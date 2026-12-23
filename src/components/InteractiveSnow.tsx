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
  state: 'resting' | 'dragging' | 'falling'
  surfaceKey: string | null
  offsetX: number
  targetOffsetX: number
  angle: number
  angularVel: number
  /** Persistent organic radial multipliers so every snowball looks hand-packed */
  shapePoints: number[]
  /** Brief landing squash-and-stretch factor (1 = normal) */
  squashY: number
  /** Prevents falling snowball from instantly re-landing on the same card it fell off */
  ignoredSurfaceKey: string | null
  age: number
}

interface Surface {
  key: string
  kind: 'card' | 'button' | 'bottom'
  x: number
  y: number
  width: number
  maxHeight: number
  heights: Float32Array
  driftProfile: Float32Array
  binWidth: number
  active: boolean
}

const BIN_WIDTH = 6
const GRAVITY = 0.25
const MAX_SNOWBALL_R_CARD = 28
const MAX_SNOWBALL_R_BUTTON = 14
const MAX_SNOWBALL_R_BOTTOM = 30
const SHAPE_SEGMENTS = 14

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Generates a slightly lumpy, asymmetrical hand-packed snowball silhouette. */
function makeShapePoints(): number[] {
  const phase1 = Math.random() * Math.PI * 2
  const phase2 = Math.random() * Math.PI * 2
  const phase3 = Math.random() * Math.PI * 2
  const pts: number[] = []
  for (let i = 0; i < SHAPE_SEGMENTS; i++) {
    const a = (i / SHAPE_SEGMENTS) * Math.PI * 2
    const lump =
      1 +
      Math.sin(a * 2 + phase1) * 0.045 +
      Math.cos(a * 3 + phase2) * 0.038 +
      Math.sin(a * 5 + phase3) * 0.022 +
      (Math.random() - 0.5) * 0.028
    pts.push(Math.max(0.89, Math.min(1.09, lump)))
  }
  return pts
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
  return lerp(surface.heights[i0], surface.heights[i1], exact - i0)
}

function maxRadiusForKind(kind: Surface['kind']): number {
  if (kind === 'button') return MAX_SNOWBALL_R_BUTTON
  if (kind === 'bottom') return MAX_SNOWBALL_R_BOTTOM
  return MAX_SNOWBALL_R_CARD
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

/** Draws an organic, hand-packed lumpy snowball with subtle lighting and contact shadow. */
function drawSnowball(
  ctx: CanvasRenderingContext2D,
  ball: Snowball,
  resolvedTheme: 'light' | 'dark',
) {
  if (ball.r < 1) return

  // Soft seated contact shadow when resting in snow
  if (ball.state === 'resting') {
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(ball.x, ball.y + ball.r * 0.78, ball.r * 0.78, ball.r * 0.22, 0, 0, Math.PI * 2)
    ctx.fillStyle =
      resolvedTheme === 'dark' ? 'rgba(0, 0, 0, 0.28)' : 'rgba(71, 85, 105, 0.16)'
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  ctx.translate(ball.x, ball.y)
  const scaleX = 1 / Math.sqrt(Math.max(0.75, ball.squashY))
  const scaleY = ball.squashY
  ctx.scale(scaleX, scaleY)
  ctx.rotate(ball.angle)

  const pts = ball.shapePoints
  const n = pts.length
  const coords: { x: number; y: number }[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const rad = ball.r * pts[i]
    coords.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad })
  }

  // Smooth closed quadratic curve through organic radial points
  ctx.beginPath()
  const firstMidX = (coords[n - 1].x + coords[0].x) * 0.5
  const firstMidY = (coords[n - 1].y + coords[0].y) * 0.5
  ctx.moveTo(firstMidX, firstMidY)
  for (let i = 0; i < n; i++) {
    const next = coords[(i + 1) % n]
    const midX = (coords[i].x + next.x) * 0.5
    const midY = (coords[i].y + next.y) * 0.5
    ctx.quadraticCurveTo(coords[i].x, coords[i].y, midX, midY)
  }
  ctx.closePath()

  // Directional soft snow lighting
  const grad = ctx.createRadialGradient(
    -ball.r * 0.28,
    -ball.r * 0.34,
    ball.r * 0.08,
    ball.r * 0.08,
    ball.r * 0.1,
    ball.r * 1.15,
  )
  if (resolvedTheme === 'dark') {
    grad.addColorStop(0, '#f7f9fc')
    grad.addColorStop(0.58, '#e5ebf2')
    grad.addColorStop(1, '#c5cfdc')
    ctx.shadowColor = 'rgba(0, 0, 0, 0.32)'
    ctx.shadowBlur = 7
    ctx.shadowOffsetY = 2
  } else {
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.62, '#eef3f9')
    grad.addColorStop(1, '#c9d5e5')
    ctx.shadowColor = 'rgba(71, 85, 105, 0.22)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 2
  }

  ctx.fillStyle = grad
  ctx.fill()

  // Subtle hand-packed surface dimples (clipped inside the snowball)
  ctx.shadowColor = 'transparent'
  ctx.clip()
  ctx.fillStyle =
    resolvedTheme === 'dark' ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.18)'
  ctx.beginPath()
  ctx.ellipse(ball.r * 0.22, ball.r * 0.18, ball.r * 0.32, ball.r * 0.2, 0.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(-ball.r * 0.3, ball.r * 0.28, ball.r * 0.22, ball.r * 0.14, -0.3, 0, Math.PI * 2)
  ctx.fill()

  if (resolvedTheme === 'light') {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
    ctx.lineWidth = 1.1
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

      const existingBottom = surfaces.get('bottom')
      if (!existingBottom || Math.abs(existingBottom.width - width) > 20) {
        surfaces.set('bottom', createSurface('bottom', 'bottom', 0, height, width, 92, 16))
      } else {
        existingBottom.y = height
        existingBottom.active = true
      }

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

      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        if (b.state === 'resting' && b.surfaceKey) {
          const s = surfaces.get(b.surfaceKey)
          if (!s || !s.active) snowballs.splice(i, 1)
        }
      }
    }

    syncCanvasSize()
    syncSurfaces()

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

    const pushBallOffEdge = (ball: Snowball, s: Surface, direction: number, speedHint: number) => {
      ball.state = 'falling'
      ball.ignoredSurfaceKey = s.key
      ball.surfaceKey = null
      const baseSpeed = Math.max(1.8, Math.min(6.5, Math.abs(speedHint) * 0.55 + 1.6))
      ball.vx = direction * baseSpeed
      ball.vy = -1.2
      ball.angularVel = (ball.vx / Math.max(6, ball.r)) * 0.85
      spawnPuffs(ball.x, s.y - 2, 5, 1.4)
      if (hoverBall === ball) {
        hoverBall = null
        hoverSurfaceKey = null
      }
    }

    const sweepPoint = (px: number, py: number, dx: number) => {
      let touchedSurfaceKey: string | null = null

      for (const s of surfaces.values()) {
        if (!s.active) continue
        const topEdge = s.y - Math.max(s.maxHeight, 24) - 10
        const botEdge = s.y + (s.kind === 'bottom' ? 6 : 16)
        if (px < s.x - 18 || px > s.x + s.width + 18) continue
        if (py < topEdge || py > botEdge) continue

        touchedSurfaceKey = s.key

        // If hovering near the edge with a snowball, allow rolling it right off!
        if (
          s.kind !== 'bottom' &&
          hoverBall &&
          hoverSurfaceKey === s.key &&
          hoverBall.state === 'resting'
        ) {
          const pushTargetX = px - s.x + (dx >= 0 ? 10 : -10)
          hoverBall.targetOffsetX = pushTargetX
          if (pushTargetX > s.width + 4) {
            pushBallOffEdge(hoverBall, s, 1, dx)
            continue
          }
          if (pushTargetX < -4) {
            pushBallOffEdge(hoverBall, s, -1, dx)
            continue
          }
        }

        const pileH = sampleHeight(s, px)
        if (pileH < 1.2) continue

        const removed = carveSnow(s, px, s.kind === 'button' ? 18 : 28, 1.35)
        if (removed > 0.12) {
          const pileY = s.y - sampleHeight(s, px)
          if (Math.random() < 0.72) spawnPuffs(px, pileY, 1, 1.35)

          if (!hoverBall || hoverSurfaceKey !== s.key || hoverBall.state !== 'resting') {
            const nearby = snowballs.find(
              (b) => b.state === 'resting' && b.surfaceKey === s.key && Math.abs(b.x - px) < 95,
            )
            if (nearby) {
              hoverBall = nearby
              hoverSurfaceKey = s.key
            } else if (snowballs.length < 10) {
              const offsetX = Math.max(8, Math.min(s.width - 8, px - s.x))
              const ball: Snowball = {
                x: s.x + offsetX,
                y: s.y - 4,
                targetX: s.x + offsetX,
                targetY: s.y - 6,
                vx: 0,
                vy: 0,
                r: 2.5,
                targetR: 5.5,
                state: 'resting',
                surfaceKey: s.key,
                offsetX,
                targetOffsetX: offsetX,
                angle: Math.random() * Math.PI * 2,
                angularVel: 0,
                shapePoints: makeShapePoints(),
                squashY: 1,
                ignoredSurfaceKey: null,
                age: 0,
              }
              snowballs.push(ball)
              hoverBall = ball
              hoverSurfaceKey = s.key
            }
          }

          if (hoverBall && hoverBall.state === 'resting') {
            const maxR = maxRadiusForKind(s.kind)
            hoverBall.targetR = Math.min(maxR, hoverBall.targetR + removed * 0.16)
            const nextOffset = px - s.x + (dx >= 0 ? 12 : -12)
            hoverBall.targetOffsetX = nextOffset
            hoverBall.angle += dx / Math.max(6, hoverBall.r)

            // Tip over the card/button edge naturally instead of getting stuck!
            if (s.kind !== 'bottom') {
              if (hoverBall.offsetX > s.width + 2 && dx >= -0.2) {
                pushBallOffEdge(hoverBall, s, 1, dx)
              } else if (hoverBall.offsetX < -2 && dx <= 0.2) {
                pushBallOffEdge(hoverBall, s, -1, dx)
              }
            }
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
      const steps = Math.min(10, Math.max(1, Math.ceil(dist / 9)))
      const stepDx = (x1 - x0) / steps
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        sweepPoint(lerp(x0, x1, t), lerp(y0, y1, t), stepDx)
      }
    }

    /** Real-world snowball merging: combine areas when two snowballs touch! */
    const mergeOverlappingSnowballs = () => {
      for (let i = 0; i < snowballs.length; i++) {
        const a = snowballs[i]
        if (a.r < 3) continue
        for (let j = i + 1; j < snowballs.length; j++) {
          const b = snowballs[j]
          if (b.r < 3) continue
          // Don't merge two snowballs if one is falling past a far-away one unless actually overlapping
          const dist = Math.hypot(a.x - b.x, a.y - b.y)
          const touchDist = (a.r + b.r) * 0.72
          if (dist < touchDist) {
            // Keep the bigger/dragged snowball as the survivor
            const survivor =
              a.state === 'dragging'
                ? a
                : b.state === 'dragging'
                  ? b
                  : a.targetR >= b.targetR
                    ? a
                    : b
            const absorbed = survivor === a ? b : a
            const absorbedIdx = survivor === a ? j : i

            const sObj = survivor.surfaceKey ? surfaces.get(survivor.surfaceKey) : null
            const maxR = sObj ? maxRadiusForKind(sObj.kind) + 5 : MAX_SNOWBALL_R_BOTTOM + 6
            const combinedR = Math.hypot(survivor.targetR, absorbed.targetR)
            survivor.targetR = Math.min(maxR, combinedR)
            survivor.squashY = 0.86 // satisfying soft pack squish!
            spawnPuffs(
              (survivor.x + absorbed.x) * 0.5,
              (survivor.y + absorbed.y) * 0.5,
              9,
              2.2,
            )

            if (hoverBall === absorbed) {
              hoverBall = survivor
              hoverSurfaceKey = survivor.surfaceKey
            }
            snowballs.splice(absorbedIdx, 1)
            return
          }
        }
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
        hit.ignoredSurfaceKey = null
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
        draggingBall.angle += dx / Math.max(6, draggingBall.r)
        lastX = e.clientX
        lastY = e.clientY
        return
      }

      const isMouseHover = e.pointerType === 'mouse'
      if ((isMouseHover || pointerDown) && Math.hypot(dx, dy) > 0.5) {
        sweepSegment(lastX, lastY, e.clientX, e.clientY)
      }

      lastX = e.clientX
      lastY = e.clientY
    }

    const onPointerUp = () => {
      if (draggingBall) {
        draggingBall.state = 'falling'
        draggingBall.vx = Math.max(-14, Math.min(14, velX * 1.15))
        draggingBall.vy = Math.max(-15, Math.min(9, velY * 1.15 - 2.2))
        draggingBall.angularVel = draggingBall.vx * 0.045
        // Gentle click/tap on a snowball pops it up playfully!
        if (Math.hypot(draggingBall.vx, draggingBall.vy + 2.2) < 2.2) {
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
          if (snowballs.length < 10) {
            const r = Math.min(maxRadiusForKind(s.kind), Math.max(9, cleared * 0.22))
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
              angle: Math.random() * Math.PI * 2,
              angularVel: 0,
              shapePoints: makeShapePoints(),
              squashY: 0.9,
              ignoredSurfaceKey: null,
              age: 0,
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

      // 1. Steady time-based winter accumulation
      if (!reducedMotion) {
        for (const s of surfaces.values()) {
          if (!s.active) continue
          const growthRate =
            s.kind === 'bottom' ? 0.55 : s.kind === 'button' ? 0.22 : 0.48
          const step = growthRate * dt
          for (let i = 0; i < s.heights.length; i++) {
            const cap = s.maxHeight * Math.min(1.12, s.driftProfile[i])
            if (s.heights[i] < cap) {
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

      // 4. Update & merge snowballs
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i]
        b.age += 1
        b.squashY = lerp(b.squashY, 1, 0.16)

        if (b.state === 'resting' && b.surfaceKey) {
          const s = surfaces.get(b.surfaceKey)
          if (s && s.active) {
            b.offsetX = lerp(b.offsetX, b.targetOffsetX, 0.18)

            // If pushed past the card/button edge, roll off naturally!
            if (s.kind !== 'bottom' && (b.offsetX < -3 || b.offsetX > s.width + 3)) {
              const dir = b.offsetX > s.width ? 1 : -1
              pushBallOffEdge(b, s, dir, (b.targetOffsetX - b.offsetX) * 0.5 + dir * 2)
            } else {
              const clampedOffset =
                s.kind === 'bottom'
                  ? Math.max(b.r, Math.min(s.width - b.r, b.offsetX))
                  : b.offsetX
              b.targetX = s.x + clampedOffset
              b.targetY = s.y - sampleHeight(s, b.targetX) * 0.42 - b.r + 3
              b.x = lerp(b.x, b.targetX, 0.22)
              b.y = lerp(b.y, b.targetY, 0.2)
              b.r = lerp(b.r, b.targetR, 0.14)
            }
          }
        } else if (b.state === 'dragging') {
          b.x = lerp(b.x, b.targetX, 0.35)
          b.y = lerp(b.y, b.targetY, 0.35)
          b.r = lerp(b.r, b.targetR, 0.2)
        } else if (b.state === 'falling') {
          const prevY = b.y
          b.vy += GRAVITY
          b.x += b.vx
          b.y += b.vy
          b.angle += b.angularVel
          b.r = lerp(b.r, b.targetR, 0.18)

          // Check landing on any lower card/button when moving downward
          let landedOnCard = false
          if (b.vy > 0) {
            for (const s of surfaces.values()) {
              if (!s.active || s.kind === 'bottom' || s.key === b.ignoredSurfaceKey) continue
              if (b.x < s.x || b.x > s.x + s.width) continue
              const surfTop = s.y - sampleHeight(s, b.x) * 0.45
              if (prevY + b.r * 0.7 <= surfTop + 8 && b.y + b.r * 0.7 >= surfTop) {
                b.state = 'resting'
                b.surfaceKey = s.key
                b.ignoredSurfaceKey = null
                b.offsetX = b.x - s.x
                b.targetOffsetX = b.offsetX
                b.vx = 0
                b.vy = 0
                b.squashY = 0.8
                spawnPuffs(b.x, surfTop, 8, 1.8)
                landedOnCard = true
                break
              }
            }
          }

          if (!landedOnCard) {
            const bottom = surfaces.get('bottom')
            const groundY = bottom ? height - sampleHeight(bottom, b.x) : height
            if (b.y + b.r * 0.6 >= groundY) {
              // Softly splat into the bottom snowbank & leave a real bump!
              if (bottom) depositSnow(bottom, b.x, b.r * 0.75, 6)
              spawnPuffs(b.x, groundY - 2, 16, 3.0)
              snowballs.splice(i, 1)
              continue
            }
          }

          if (b.x < -60 || b.x > width + 60) {
            snowballs.splice(i, 1)
            continue
          }
        }
      }

      mergeOverlappingSnowballs()

      for (const b of snowballs) {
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
