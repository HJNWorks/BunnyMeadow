import { describe, expect, it } from "vitest"
import {
  buildStarSpecs,
  clientToTitleArtUv,
  healSkyPixels,
  inCleanSky,
  isPointInPond,
  starTrajectoryPoint,
  TITLE_ART_H,
  TITLE_ART_W,
} from "./titleArtSky"

describe("titleArtSky", () => {
  it("flies stars in along curved trajectories and settles them on target", () => {
    const stars = buildStarSpecs()
    expect(stars.length).toBeGreaterThan(20)
    const first = stars[0]!

    const before = starTrajectoryPoint(first, 0)
    expect(before.visible).toBe(false)
    expect(before.settled).toBe(false)

    const mid = starTrajectoryPoint(first, first.delay + first.dur * 0.4)
    expect(mid.visible).toBe(true)
    expect(mid.settled).toBe(false)
    expect(Math.hypot(mid.nx - first.tx, mid.ny - first.ty)).toBeGreaterThan(0.01)

    const done = starTrajectoryPoint(first, first.delay + first.dur + 10)
    expect(done.visible).toBe(true)
    expect(done.settled).toBe(true)
    expect(done.nx).toBeCloseTo(first.tx, 6)
    expect(done.ny).toBeCloseTo(first.ty, 6)
  })

  it("maps client coordinates under cover + center 42% alignment", () => {
    // Exact 3:1 container -> direct linear mapping
    const exact = clientToTitleArtUv(900, 300, { left: 0, top: 0, width: 1800, height: 600 })
    expect(exact.nx).toBeCloseTo(0.5, 5)
    expect(exact.ny).toBeCloseTo(0.5, 5)

    // Wide container (1800x300): width scales 1x, drawnH=600, offsetY = (300 - 600) * 0.42 = -126
    const wide = clientToTitleArtUv(1400, 300 - 1, { left: 0, top: 0, width: 1800, height: 300 })
    expect(wide.nx).toBeCloseTo(1400 / 1800, 5)
    expect(wide.ny).toBeCloseTo((299 + 126) / 600, 5)

    // Tall container (900x600): height scales 1x, drawnW=1800, offsetX = (900 - 1800) * 0.5 = -450
    const tall = clientToTitleArtUv(450, 510, { left: 0, top: 0, width: 900, height: 600 })
    expect(tall.nx).toBeCloseTo(0.5, 5)
    expect(tall.ny).toBeCloseTo(510 / 600, 5)
  })

  it("detects clicks inside the pond shoreline and rejects shore rocks and meadow", () => {
    expect(isPointInPond(0.78, 0.88)).toBe(true)
    expect(isPointInPond(0.66, 0.86)).toBe(true)
    expect(isPointInPond(0.2, 0.7)).toBe(false)
    expect(isPointInPond(0.84, 0.78)).toBe(false)
    expect(isPointInPond(0.785, 0.155)).toBe(false)
  })

  it("heals bright blossom/star specks in clean sky while preserving the moon disc", () => {
    expect(inCleanSky(0.68, 0.12)).toBe(true)
    expect(inCleanSky(0.785, 0.155)).toBe(false)

    const sx0 = Math.floor(0.545 * TITLE_ART_W)
    const sy0 = 0
    const sw = 320
    const sh = 180
    const buf = new Uint8ClampedArray(sw * sh * 4)
    // Fill with dark twilight teal sky (42, 78, 102)
    for (let i = 0; i < buf.length; i += 4) {
      buf[i] = 42
      buf[i + 1] = 78
      buf[i + 2] = 102
      buf[i + 3] = 255
    }
    // Paint a bright yellow 5x5 blossom at local (140, 72) -> nx ≈ 0.623, ny = 0.12 (clean sky)
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const idx = ((72 + dy) * sw + (140 + dx)) * 4
        buf[idx] = 252
        buf[idx + 1] = 212
        buf[idx + 2] = 80
      }
    }

    healSkyPixels(buf, sw, sh, sx0, sy0)
    const center = (72 * sw + 140) * 4
    expect(buf[center]!).toBeLessThan(65)
    expect(buf[center + 1]!).toBeLessThan(95)
    expect(buf[center + 2]!).toBeGreaterThan(90)
  })

  it("keeps moon pixels untouched even if bright", () => {
    const sx0 = Math.floor(0.545 * TITLE_ART_W)
    const sy0 = 0
    const sw = Math.ceil(0.32 * TITLE_ART_W)
    const sh = Math.ceil(0.3 * TITLE_ART_H)
    const buf = new Uint8ClampedArray(sw * sh * 4)
    const mx = Math.round(0.785 * TITLE_ART_W) - sx0
    const my = Math.round(0.155 * TITLE_ART_H) - sy0
    const idx = (my * sw + mx) * 4
    buf[idx] = 250
    buf[idx + 1] = 240
    buf[idx + 2] = 190
    buf[idx + 3] = 255

    healSkyPixels(buf, sw, sh, sx0, sy0)
    expect(buf[idx]).toBe(250)
    expect(buf[idx + 1]).toBe(240)
    expect(buf[idx + 2]).toBe(190)
  })
})
