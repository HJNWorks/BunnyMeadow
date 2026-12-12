import type { StoryChapterId } from "./path"

/**
 * The living story map: one quiet canvas over each chapter's painting. Points are in % of the
 * 1672×941 art, so they line up at any size. Kept subtle on purpose: low alpha, few particles,
 * no washes over the whole picture. Nothing runs under Reduced motion.
 */

type Pt = readonly [number, number]
type Box = readonly [number, number, number, number]

export type MapFxSpec = {
  /** Warm flicker: [x, y, size]. */
  lanterns: readonly (readonly [number, number, number])[]
  /** Slow breathing glow: [x, y, radius % of width, rgb, period s]. */
  glows: readonly (readonly [number, number, number, string, number])[]
  /** Falling water: [x, top, bottom]. */
  falls: readonly (readonly [number, number, number])[]
  /** Glints drifting along water. */
  glints: readonly { path: readonly Pt[]; n: number }[]
  fireflies: readonly { box: Box; n: number }[]
  petals: { box: Box; n: number; rgb: string } | null
  stars: { box: Box; n: number } | null
  /** A Crane Envoy silhouette crossing the moon every so often. */
  crane: { from: Pt; to: Pt; every: number } | null
}

export const MAP_FX: Record<StoryChapterId, MapFxSpec> = {
  ch1: {
    lanterns: [[45.5, 22.5, 1], [50.5, 24.5, 1], [53.5, 28.5, 0.8], [64.5, 33.5, 0.8], [39, 58, 0.9], [13.5, 77, 0.9], [29, 47, 0.7]],
    glows: [[86, 9, 9, "255,246,214", 9], [8, 76, 6, "255,196,110", 4.5]],
    falls: [[45.6, 37, 46], [61.6, 44, 50], [95.5, 58, 67]],
    glints: [{ path: [[44, 56], [47, 60], [52, 64], [57, 70], [62, 76], [67, 82], [72, 86], [80, 88], [88, 90]], n: 16 }],
    fireflies: [{ box: [34, 45, 56, 64], n: 9 }, { box: [0, 56, 22, 88], n: 7 }],
    petals: { box: [0, 10, 22, 38], n: 7, rgb: "240,150,150" },
    stars: null,
    crane: { from: [79, 12], to: [94, 5], every: 24 },
  },
  ch2: {
    lanterns: [],
    glows: [[89, 9, 4, "196,220,255", 3.2], [28, 30, 10, "255,214,120", 7], [89, 17, 6, "220,232,255", 5], [7, 56, 7, "255,220,160", 6]],
    falls: [[37, 55, 66], [32, 80, 88], [16, 90, 99]],
    glints: [
      { path: [[82, 17], [96, 17]], n: 6 },
      { path: [[74, 40], [80, 41]], n: 3 },
      { path: [[87, 41], [94, 41]], n: 3 },
      { path: [[80, 73], [92, 73]], n: 5 },
    ],
    fireflies: [],
    petals: { box: [18, 22, 38, 40], n: 8, rgb: "245,205,110" },
    stars: { box: [0, 0, 100, 14], n: 36 },
    crane: null,
  },
  ch3: {
    lanterns: [],
    glows: [[92, 6, 8, "255,236,190", 10], [16, 77, 5, "255,246,214", 6], [88, 24, 5, "230,240,255", 5]],
    falls: [[17, 27, 34], [6, 51, 58], [55, 12, 20], [49.5, 31, 39], [44, 89, 99], [50.5, 89, 99], [91, 63, 70], [71, 65, 72]],
    glints: [
      { path: [[13, 37], [19, 40], [25, 44], [30, 49], [33, 53]], n: 12 },
      { path: [[6, 74], [30, 79]], n: 8 },
    ],
    fireflies: [],
    petals: { box: [66, 36, 98, 52], n: 9, rgb: "246,176,196" },
    stars: null,
    crane: null,
  },
}

const rnd = (a: number, b: number): number => a + Math.random() * (b - a)

function along(path: readonly Pt[], u: number): Pt {
  const f = u * (path.length - 1)
  const i = Math.min(path.length - 2, Math.floor(f))
  const k = f - i
  const a = path[i]!
  const b = path[i + 1]!
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
}

/** Mounts the layer into the map frame. Returns a stop function for the scene's shutdown. */
export function mountMapFx(frame: HTMLElement, chapter: StoryChapterId, options: { reducedMotion: boolean }): () => void {
  const os = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
  if (options.reducedMotion || os || document.documentElement.classList.contains("a11y-reduced-motion")) {
    return () => {}
  }
  const spec = MAP_FX[chapter]
  const canvas = document.createElement("canvas")
  canvas.className = "story-map-fx"
  canvas.setAttribute("aria-hidden", "true")
  const sky = frame.querySelector(".story-map-sky")
  if (sky) {
    sky.after(canvas)
  } else {
    frame.prepend(canvas)
  }
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    canvas.remove()
    return () => {}
  }

  const glowCache = new Map<string, HTMLCanvasElement>()
  const glowOf = (rgb: string): HTMLCanvasElement => {
    let hit = glowCache.get(rgb)
    if (!hit) {
      hit = document.createElement("canvas")
      hit.width = hit.height = 64
      const g = hit.getContext("2d")!
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      grad.addColorStop(0, `rgba(${rgb},1)`)
      grad.addColorStop(0.4, `rgba(${rgb},0.45)`)
      grad.addColorStop(1, `rgba(${rgb},0)`)
      g.fillStyle = grad
      g.fillRect(0, 0, 64, 64)
      glowCache.set(rgb, hit)
    }
    return hit
  }

  const flies = spec.fireflies.flatMap(({ box, n }) =>
    Array.from({ length: n }, () => ({ x: rnd(box[0], box[2]), y: rnd(box[1], box[3]), p: rnd(0, 6.3), s: rnd(0.4, 1) })),
  )
  const glints = spec.glints.flatMap(({ path, n }) =>
    Array.from({ length: n }, () => ({ path, u: Math.random(), off: rnd(-1, 1), s: rnd(0.008, 0.02), p: rnd(0, 6.3) })),
  )
  const petals = spec.petals
    ? Array.from({ length: spec.petals.n }, () => ({ x: rnd(spec.petals!.box[0], spec.petals!.box[2]), y: rnd(spec.petals!.box[1], spec.petals!.box[3]), s: rnd(0.6, 1.4), p: rnd(0, 6.3) }))
    : []
  const stars = spec.stars
    ? Array.from({ length: spec.stars.n }, () => ({ x: rnd(spec.stars!.box[0], spec.stars!.box[2]), y: rnd(spec.stars!.box[1], spec.stars!.box[3]), p: rnd(0, 6.3), s: rnd(0.5, 1.6) }))
    : []

  let cw = 0
  let ch = 0
  const resize = (): void => {
    const rect = frame.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cw = rect.width
    ch = rect.height
    canvas.width = Math.max(1, Math.round(cw * dpr))
    canvas.height = Math.max(1, Math.round(ch * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(frame)
  resize()

  const X = (x: number): number => (x / 100) * cw
  const Y = (y: number): number => (y / 100) * ch
  const sprite = (rgb: string, x: number, y: number, r: number, alpha: number): void => {
    if (alpha <= 0.01 || r <= 0) return
    ctx.globalAlpha = Math.min(1, alpha)
    ctx.drawImage(glowOf(rgb), x - r, y - r, r * 2, r * 2)
  }

  let raf = 0
  let last = 0
  let disposed = false
  const draw = (now: number): void => {
    raf = 0
    if (disposed || document.hidden) return
    raf = requestAnimationFrame(draw)
    if (now - last < 33) return // ~30 fps is plenty for ambience
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    const t = now / 1000
    ctx.clearRect(0, 0, cw, ch)
    ctx.globalCompositeOperation = "lighter"
    for (const [x, y, r, rgb, period] of spec.glows) {
      sprite(rgb, X(x), Y(y), (r / 100) * cw, 0.16 + 0.07 * Math.sin((t / period) * Math.PI * 2))
    }
    spec.lanterns.forEach(([x, y, k], i) => {
      const f = 0.62 + 0.22 * Math.sin(t * 3.1 + i * 1.7) + 0.1 * Math.sin(t * 7.3 + i * 2.3)
      sprite("255,176,84", X(x), Y(y), cw * 0.026 * k, 0.42 * f)
    })
    for (const f of flies) {
      const x = X(f.x + Math.sin(t * 0.5 * f.s + f.p) * 1.2)
      const y = Y(f.y + Math.cos(t * 0.4 * f.s + f.p) * 1.4)
      sprite("255,236,150", x, y, Math.max(3, cw * 0.004), 0.35 + 0.35 * Math.sin(t * 2.1 * f.s + f.p))
    }
    for (const s of stars) {
      const a = 0.25 + 0.35 * Math.max(0, Math.sin(t * s.s + s.p))
      sprite("235,240,255", X(s.x), Y(s.y), Math.max(2, cw * 0.0022), a)
    }
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 1
    ctx.strokeStyle = "rgba(255,255,255,0.4)"
    ctx.lineWidth = Math.max(1, cw * 0.0009)
    spec.falls.forEach(([x, y0, y1], i) => {
      for (let k = 0; k < 4; k += 1) {
        const ph = (t * 0.8 + k / 4 + i * 0.37) % 1
        const yy = Y(y0) + (Y(y1) - Y(y0)) * ph
        const xx = X(x) + (k - 1.5) * cw * 0.0016
        ctx.beginPath()
        ctx.moveTo(xx, yy)
        ctx.lineTo(xx, Math.min(Y(y1), yy + ch * 0.015))
        ctx.stroke()
      }
    })
    for (const g of glints) {
      g.u = (g.u + g.s * dt) % 1
      const [x, y] = along(g.path, g.u)
      ctx.fillStyle = `rgba(240,248,255,${0.4 * (0.5 + 0.5 * Math.sin(t * 3.6 + g.p))})`
      ctx.fillRect(X(x + g.off), Y(y + g.off * 0.4), cw * 0.007, Math.max(1, ch * 0.0016))
    }
    if (spec.petals) {
      const [x0, y0, x1, y1] = spec.petals.box
      ctx.fillStyle = `rgba(${spec.petals.rgb},0.75)`
      for (const p of petals) {
        p.y += 1.1 * p.s * dt
        p.x += (0.5 * p.s + Math.sin(t + p.p) * 0.4) * dt
        if (p.y > y1 + 8 || p.x > x1 + 6) {
          p.y = rnd(y0 - 4, y0 + 4)
          p.x = rnd(x0, x1)
        }
        ctx.save()
        ctx.translate(X(p.x), Y(p.y))
        ctx.rotate(t * p.s * 0.7 + p.p)
        ctx.beginPath()
        ctx.ellipse(0, 0, cw * 0.0019, cw * 0.0009, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    if (spec.crane) {
      const k = (t % spec.crane.every) / 5
      if (k < 1) {
        const [ax, ay] = spec.crane.from
        const [bx, by] = spec.crane.to
        const x = X(ax + (bx - ax) * k)
        const y = Y(ay + (by - ay) * k + Math.sin(k * 6) * 0.4)
        const s = cw * 0.006
        const flap = Math.sin(t * 8) * s * 0.6
        ctx.fillStyle = "rgba(42,48,82,0.7)"
        ctx.beginPath()
        ctx.moveTo(x - s * 1.6, y)
        ctx.quadraticCurveTo(x - s * 0.3, y - s - flap, x + s, y - s * 0.15)
        ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.4 + flap, x - s * 1.6, y)
        ctx.fill()
        ctx.fillRect(x + s * 0.7, y - s * 0.3, s * 1.3, Math.max(1, s * 0.22))
      }
    }
    ctx.globalAlpha = 1
  }
  const wake = (): void => {
    if (!disposed && !document.hidden && raf === 0) {
      last = performance.now()
      raf = requestAnimationFrame(draw)
    }
  }
  document.addEventListener("visibilitychange", wake)
  wake()

  return () => {
    disposed = true
    if (raf !== 0) cancelAnimationFrame(raf)
    observer.disconnect()
    document.removeEventListener("visibilitychange", wake)
    canvas.remove()
  }
}
