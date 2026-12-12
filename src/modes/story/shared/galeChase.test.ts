import { describe, expect, it } from "vitest"
import { advanceGale, galeArrival, GALE_EASE_PX } from "./galeChase"
import level from "../../../data/story/w4/w4_3_closing_gale.json"

/** Full-width gale radius in StoryScene.applyGale (displayWidth 500 * 0.78). */
const REACH = 390
/** Final stair columns in world x: chunk 2 origin (1920) + platform x. */
const STAIR_RIGHT = 1920 + 620

describe("advanceGale", () => {
  it("advances at full speed without a hold line", () => {
    expect(advanceGale(0, 78, 1)).toBe(78)
  })

  it("keeps full speed until the ease zone, then slows toward the crawl", () => {
    expect(advanceGale(0, 100, 1, 1000)).toBe(100)
    const mid = 1000 - GALE_EASE_PX / 2
    expect(advanceGale(mid, 100, 1, 1000) - mid).toBeCloseTo(50)
  })

  it("parks at the hold line without a crawl and creeps past it with one", () => {
    expect(advanceGale(1760, 78, 1, 1760)).toBe(1760)
    expect(advanceGale(1760, 78, 1, 1760, 14)).toBe(1774)
  })
})

describe("Closing Gale timing", () => {
  const chase = level.leftChase as { startX: number; speed: number; holdX?: number; crawl?: number }

  it("closes over the final stair's right column after about 60 seconds", () => {
    const t = galeArrival(STAIR_RIGHT - REACH, chase.startX, chase.speed, chase.holdX, chase.crawl)
    expect(t).toBeGreaterThan(55)
    expect(t).toBeLessThan(65)
  })

  it("still keeps the right column clear when Mei reaches the stair", () => {
    expect((chase.holdX ?? 0) + REACH).toBeLessThan(STAIR_RIGHT)
  })
})
