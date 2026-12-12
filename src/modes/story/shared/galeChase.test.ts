import { describe, expect, it } from "vitest"
import { advanceGale, GALE_EASE_PX } from "./galeChase"
import level from "../../../data/story/w4/w4_3_closing_gale.json"

function run(holdX: number | undefined, seconds: number, speed = 78, start = -220): number {
  let x = start
  for (let t = 0; t < seconds; t += 1 / 60) {
    x = advanceGale(x, speed, 1 / 60, holdX)
  }
  return x
}

describe("advanceGale", () => {
  it("advances at full speed without a hold line", () => {
    expect(advanceGale(0, 78, 1)).toBe(78)
  })

  it("keeps full speed until the ease zone, then slows", () => {
    expect(advanceGale(0, 100, 1, 1000)).toBe(100)
    const inEase = advanceGale(1000 - GALE_EASE_PX / 2, 100, 1, 1000) - (1000 - GALE_EASE_PX / 2)
    expect(inEase).toBeCloseTo(50)
  })

  it("never passes the hold line", () => {
    expect(run(1760, 600)).toBe(1760)
    expect(advanceGale(1760, 78, 1, 1760)).toBe(1760)
  })

  it("Closing Gale holds short of the stair's right column", () => {
    const chase = level.leftChase as { holdX?: number }
    expect(chase.holdX).toBeDefined()
    const reach = 500 * 0.78 // full-width gale radius in StoryScene.applyGale
    // Stair right column starts at chunk 2 origin (1920) + 620.
    expect((chase.holdX ?? 0) + reach).toBeLessThan(1920 + 620)
  })
})
