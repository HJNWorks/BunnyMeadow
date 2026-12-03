import { describe, expect, it } from "vitest"
import {
  canFrogHopInDir,
  computeWalkableSpan,
  computeWaterBounds,
  findFloorForSpawn,
  findNearestWalkablePad,
  findNearestWater,
  hasVerticalHeadroom,
  resolveSolidOverlap,
  type SolidRect,
} from "./creatureBounds"

const plat = (left: number, right: number, top: number, bottom = top + 100): SolidRect => ({
  left,
  right,
  top,
  bottom,
  kind: "platform",
  walkable: true,
})

const wall = (left: number, right: number, top: number, bottom: number): SolidRect => ({
  left,
  right,
  top,
  bottom,
  kind: "wall",
  walkable: false,
})

describe("creatureBounds", () => {
  it("findFloorForSpawn ignores walls and ceilings and seats onto the closest walkable floor", () => {
    const solids: SolidRect[] = [
      wall(560, 596, 430, 570),
      plat(560, 614, 580, 594),
      plat(0, 960, 980, 1080),
    ]
    const floor = findFloorForSpawn(585, 560, 36, solids)
    expect(floor?.top).toBe(580)
  })

  it("findFloorForSpawn ignores overhead platforms above a grounded spawn", () => {
    const solids: SolidRect[] = [
      plat(2880, 3840, 980, 1080),
      plat(3140, 3270, 900, 930),
    ]
    const floor = findFloorForSpawn(3220, 960, 36, solids)
    expect(floor?.top).toBe(980)
  })

  it("computeWalkableSpan merges abutting chunk platforms and clips against walls", () => {
    const solids: SolidRect[] = [
      plat(0, 960, 980, 1080),
      plat(960, 1640, 980, 1080),
      plat(1700, 2000, 980, 1080), // separated by a 60px gap
      wall(1400, 1440, 820, 980),
    ]
    const span = computeWalkableSpan(640, 980, 40, 32, solids)
    expect(span).not.toBeNull()
    expect(span!.left).toBe(21)
    expect(span!.right).toBe(1379) // stopped before the wall at x=1400
  })

  it("computeWalkableSpan keeps narrow platforms centered without inverting bounds", () => {
    const solids: SolidRect[] = [plat(500, 530, 600, 620)]
    const span = computeWalkableSpan(515, 600, 40, 32, solids)
    expect(span).toEqual({ left: 515, right: 515, floorY: 600 })
  })

  it("resolveSolidOverlap pushes a perched creature horizontally clear of an overlapping wall", () => {
    const solids: SolidRect[] = [
      wall(560, 596, 430, 570),
      plat(560, 614, 580, 594),
    ]
    const clear = resolveSolidOverlap(585, 562, 32, 36, solids, { axis: "x" })
    expect(clear.moved).toBe(true)
    expect(clear.x - 16).toBeGreaterThanOrEqual(596)
    expect(clear.y).toBe(562)
  })

  it("resolveSolidOverlap pushes a flying spawn clear of a solid platform", () => {
    const solids: SolidRect[] = [plat(3270, 3400, 150, 174)]
    const clear = resolveSolidOverlap(3380, 160, 40, 28, solids)
    expect(clear.moved).toBe(true)
    const ox = Math.min(clear.x + 20, 3400) - Math.max(clear.x - 20, 3270)
    const oy = Math.min(clear.y + 14, 174) - Math.max(clear.y - 14, 150)
    expect(ox <= 0 || oy <= 0).toBe(true)
  })

  it("findNearestWater binds a carp inside a wide lake to that lake, not a smaller pond nearby", () => {
    const waters = [
      { left: 210, right: 640, top: 990, bottom: 1080 },
      { left: 980, right: 4800, top: 1000, bottom: 1080 },
    ]
    const best = findNearestWater(1290, 1010, waters)
    expect(best?.left).toBe(980)
    expect(best?.right).toBe(4800)
  })

  it("computeWaterBounds keeps carp clear of surface skin pads and riverbanks", () => {
    const water = { left: 360, right: 960, top: 904, bottom: 1064 }
    const solids: SolidRect[] = [
      plat(0, 360, 920, 980),
      plat(600, 960, 900, 916), // Far Silver skin right over the water top
    ]
    const bounds = computeWaterBounds(water, 52, 26, solids)
    expect(bounds.homeY - 13).toBeGreaterThanOrEqual(916)
    expect(bounds.minX - 26).toBeGreaterThanOrEqual(360)
    expect(bounds.maxX + 26).toBeLessThanOrEqual(960)
  })

  it("hasVerticalHeadroom blocks breach when a solid platform is overhead", () => {
    const solids: SolidRect[] = [plat(440, 560, 840, 860)]
    expect(hasVerticalHeadroom(500, 910, 52, 180, solids)).toBe(false)
    expect(hasVerticalHeadroom(700, 910, 52, 180, solids)).toBe(true)
  })

  it("findNearestWalkablePad ignores walls and picks the walkable pad", () => {
    const solids: SolidRect[] = [
      wall(560, 596, 430, 570),
      plat(560, 614, 580, 594),
    ]
    expect(findNearestWalkablePad(585, 560, solids)?.top).toBe(580)
  })

  it("canFrogHopInDir refuses hops that would fall into a pit", () => {
    const solids: SolidRect[] = [plat(520, 960, 980, 1080)]
    expect(canFrogHopInDir(930, 980, 1, 65, 28, 36, 28, solids)).toBe(false)
    expect(canFrogHopInDir(930, 980, -1, 65, 28, 36, 28, solids)).toBe(true)
  })
})
