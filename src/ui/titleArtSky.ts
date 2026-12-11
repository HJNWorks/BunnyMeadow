/** Normalized coordinates and pure helpers for the 1800x600 title painting. */

export const TITLE_ART_W = 1800
export const TITLE_ART_H = 600
/** Matches `background-position: center 42%` in menu.css. */
export const TITLE_ART_ALIGN_X = 0.5
export const TITLE_ART_ALIGN_Y = 0.42

/** Pond shoreline polygon (normalized UV), clear of boulders and the left grass slope. */
export const WATER_POLY: readonly (readonly [number, number])[] = [
  [0.568, 0.806],
  [0.724, 0.806],
  [0.765, 0.817],
  [0.816, 0.817],
  [0.886, 0.835],
  [0.916, 0.882],
  [0.946, 0.948],
  [0.946, 0.998],
  [0.746, 0.998],
  [0.696, 0.935],
  [0.632, 0.885],
  [0.568, 0.832],
]

/** Distant Lantern Village / mountain-foot windows (normalized UV). */
export const PAVILION_WINDOWS: readonly (readonly [number, number])[] = [
  [0.6778, 0.6967],
  [0.7033, 0.6867],
  [0.6511, 0.7367],
  [0.6356, 0.7033],
  [0.62, 0.7067],
  [0.6622, 0.6533],
  [0.6156, 0.7467],
  [0.7178, 0.6767],
]

export type StarSpec = {
  sx: number
  sy: number
  cx: number
  cy: number
  tx: number
  ty: number
  size: number
  delay: number
  dur: number
  phase: number
  speed: number
}

const STAR_TARGETS: readonly (readonly [number, number, number])[] = [
  [0.565, 0.042, 1.4],
  [0.588, 0.088, 1.1],
  [0.608, 0.032, 1.6],
  [0.628, 0.024, 1.9],
  [0.645, 0.068, 1.3],
  [0.66, 0.125, 1.5],
  [0.674, 0.083, 2.2],
  [0.691, 0.042, 2.5],
  [0.704, 0.128, 1.6],
  [0.713, 0.032, 1.8],
  [0.717, 0.112, 2.1],
  [0.726, 0.232, 1.5],
  [0.731, 0.03, 2.3],
  [0.741, 0.07, 1.9],
  [0.747, 0.278, 1.7],
  [0.832, 0.029, 2.0],
  [0.844, 0.086, 1.4],
  [0.822, 0.295, 1.3],
  [0.622, 0.165, 1.2],
  [0.684, 0.188, 1.4],
  [0.652, 0.235, 1.1],
  [0.76, 0.312, 1.3],
  [0.808, 0.335, 1.5],
  [0.598, 0.135, 1.2],
]

export function buildStarSpecs(): StarSpec[] {
  return STAR_TARGETS.map(([tx, ty, size], i) => {
    const fromRight = i % 3 !== 0
    const sx = fromRight ? 0.88 + (i % 5) * 0.03 : 0.5 - (i % 3) * 0.03
    const sy = fromRight ? 0.24 + (i % 4) * 0.05 : -0.05 - (i % 3) * 0.02
    const cx = (sx + tx) * 0.5 + (fromRight ? -0.06 : 0.05)
    const cy = Math.max(0.01, (sy + ty) * 0.5 - 0.14 + (i % 3) * 0.03)
    return {
      sx,
      sy,
      cx,
      cy,
      tx,
      ty,
      size,
      delay: 120 + i * 52,
      dur: 1150 + (i % 5) * 150,
      phase: i * 1.7,
      speed: 1.6 + (i % 4) * 0.55,
    }
  })
}

export function quadPoint(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t
  return u * u * p0 + 2 * u * t * p1 + t * t * p2
}

export function starTrajectoryPoint(
  star: StarSpec,
  elapsedMs: number,
): { nx: number; ny: number; visible: boolean; settled: boolean; local: number } {
  const local = (elapsedMs - star.delay) / star.dur
  if (local < 0) {
    return { nx: star.sx, ny: star.sy, visible: false, settled: false, local }
  }
  if (local >= 1) {
    return { nx: star.tx, ny: star.ty, visible: true, settled: true, local }
  }
  const e = 1 - (1 - local) ** 3
  return {
    nx: quadPoint(star.sx, star.cx, star.tx, e),
    ny: quadPoint(star.sy, star.cy, star.ty, e),
    visible: true,
    settled: false,
    local,
  }
}

/** Maps a client pointer on `.bm-title-art` (`cover`, `center 42%`) to normalized painting UV. */
export function clientToTitleArtUv(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { nx: number; ny: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { nx: -1, ny: -1 }
  }
  const scale = Math.max(rect.width / TITLE_ART_W, rect.height / TITLE_ART_H)
  const drawnW = TITLE_ART_W * scale
  const drawnH = TITLE_ART_H * scale
  const offsetX = (rect.width - drawnW) * TITLE_ART_ALIGN_X
  const offsetY = (rect.height - drawnH) * TITLE_ART_ALIGN_Y
  return {
    nx: (clientX - rect.left - offsetX) / drawnW,
    ny: (clientY - rect.top - offsetY) / drawnH,
  }
}

export function isPointInPond(nx: number, ny: number): boolean {
  let inside = false
  for (let i = 0, j = WATER_POLY.length - 1; i < WATER_POLY.length; j = i++) {
    const [xi, yi] = WATER_POLY[i]!
    const [xj, yj] = WATER_POLY[j]!
    const hits = yi > ny !== yj > ny && nx < ((xj - xi) * (ny - yi)) / (yj - yi) + xi
    if (hits) {
      inside = !inside
    }
  }
  return inside
}

/** True inside the smooth twilight/night sky, excluding moon, canopy, logo and bamboo. */
export function inCleanSky(nx: number, ny: number): boolean {
  if (((nx - 0.785) / 0.049) ** 2 + ((ny - 0.1555) / 0.147) ** 2 < 1) return false
  if (nx < 0.552) return false
  if (nx < 0.58 && ny > 0.12) return false
  if (nx < 0.76 && ny > 0.27 + (nx - 0.58) * 0.48) return false
  if (nx < 0.79 && ny > 0.382) return false
  if (nx > 0.852 || ny > 0.44 || ny < 0) return false
  return true
}

/** Inpaints static sky stars and static yellow blossoms from surrounding sky pixels. */
export function healSkyPixels(
  buf: Uint8ClampedArray,
  sw: number,
  sh: number,
  sx0: number,
  sy0: number,
): void {
  for (const radius of [24, 15, 9]) {
    const src = new Uint8ClampedArray(buf)
    const ring: [number, number][] = []
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12
      ring.push([Math.round(radius * Math.cos(a)), Math.round(radius * Math.sin(a))])
    }
    for (let y = 2; y < sh - 2; y++) {
      const ny = (sy0 + y) / TITLE_ART_H
      for (let x = 2; x < sw - 2; x++) {
        const i = (y * sw + x) * 4
        const r = src[i]!
        const g = src[i + 1]!
        const b = src[i + 2]!
        if (r < 92 && g < 118 && b < 138) continue
        const nx = (sx0 + x) / TITLE_ART_W
        if (!inCleanSky(nx, ny)) continue
        let srSum = 0
        let sgSum = 0
        let sbSum = 0
        let cnt = 0
        for (let k = 0; k < 12; k++) {
          const [dx, dy] = ring[k]!
          const rx = Math.max(0, Math.min(sw - 1, x + dx))
          const ry = Math.max(0, Math.min(sh - 1, y + dy))
          const ri = (ry * sw + rx) * 4
          const cr = src[ri]!
          const cg = src[ri + 1]!
          const cb = src[ri + 2]!
          if (cb >= cr - 20 && cr + cg + cb < 525) {
            srSum += cr
            sgSum += cg
            sbSum += cb
            cnt++
          }
        }
        if (cnt >= 4) {
          const mr = srSum / cnt
          const mg = sgSum / cnt
          const mb = sbSum / cnt
          const diff = Math.max(r - mr, g - mg, b - mb)
          if (diff > 12) {
            const a = Math.min(1, (diff - 8) / 15)
            buf[i] = r * (1 - a) + mr * a
            buf[i + 1] = g * (1 - a) + mg * a
            buf[i + 2] = b * (1 - a) + mb * a
          }
        }
      }
    }
  }
}
