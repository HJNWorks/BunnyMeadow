import { describe, expect, it } from "vitest"
import exceptions from "../../../data/reach-exceptions.json"
import type { ChunkDef } from "../../../systems/ChunkAssembler"
import { listStoryLevels } from "../levels"
import { feltGravity, HAN_MOON_TOP, LOW_GRAVITY } from "./jumpModel"
import { buildReachWorld, endlessReach, type Pad, ReachSim, type ReachWorld, stationReach } from "./reachGraph"

const pad = (id: string, x: number, y: number, w: number, more: Partial<Pad> = {}): Pad => ({
  id, x, y, w, h: 24, solid: true, floor: true, ...more,
})

function reaches(pads: Pad[], more: Partial<ReachWorld> = {}): boolean {
  const last = pads[pads.length - 1]!
  return new ReachSim({
    width: 4000,
    top: -3000,
    pads,
    water: [],
    tides: [],
    boosts: [],
    glides: [],
    wallBounce: false,
    gravityAt: () => feltGravity(1),
    spawn: { x: 100, y: 860 },
    exit: { x: last.x + last.w - 30, y: last.y - 20 },
    portal: { dx: 24, dy: 24 },
    ...more,
  }).run().connected
}

const START = pad("start", 0, 900, 300)
const across = (gap: number, rise: number): Pad => pad("goal", 300 + gap, 900 - rise, 200)

describe("hops", () => {
  // Replayed in the running game on 2026-12-01 with frame-perfect input: 300 px flat works, 320
  // does not. At +60, 285 px works and 295 does not. The check keeps 14 px off the edge.
  it.each([
    [200, 0, true],
    [290, 0, true],
    [320, 0, false],
    [260, 60, true],
    [300, 60, false],
    [40, 130, true],
    [40, 170, false],
  ])("gap %i at +%i is %s", (gap, rise, ok) => {
    expect(reaches([START, across(gap, rise)])).toBe(ok)
  })

  it("goes further and higher on the moon", () => {
    const moon = { gravityAt: () => feltGravity(LOW_GRAVITY) }
    expect(reaches([START, across(560, 0)], moon)).toBe(true)
    expect(reaches([START, across(40, 330)], moon)).toBe(true)
    expect(reaches([START, across(700, 0)], moon)).toBe(false)
  })

  it("climbs a wall only where wall bounce is on", () => {
    const wall = pad("wall", 340, 300, 40, { h: 700 })
    const goal = pad("goal", 380, 300, 200)
    expect(reaches([START, wall, goal], { wallBounce: true })).toBe(true)
    expect(reaches([START, wall, goal])).toBe(false)
  })

  it("rides a mover to the far end of its travel", () => {
    const stop = (x: number): Pad => pad(`mover@${x}`, x, 900, 100, { solid: false, group: "mover" })
    expect(reaches([START, stop(400), stop(700), pad("goal", 1000, 900, 200)])).toBe(true)
    expect(reaches([START, stop(400), pad("goal", 1000, 900, 200)])).toBe(false)
  })

  it("does not stand on a reed mat", () => {
    const reed = pad("reed", 500, 900, 80, { solid: false, floor: false })
    expect(reaches([START, reed, pad("goal", 800, 900, 200)])).toBe(false)
  })

  it("rides a vent up, and not one that has no lift", () => {
    const vent = (lift: number) => ({ tides: [{ x: 320, y: 300, w: 100, h: 700, current: 0, lift, on: Infinity }] })
    const goal = pad("goal", 430, 420, 200)
    expect(reaches([START, goal], vent(380))).toBe(true)
    expect(reaches([START, goal], vent(0))).toBe(false)
  })

  it("bonks on a ceiling", () => {
    const goal = pad("goal", 340, 770, 160, { h: 100 })
    expect(reaches([START, goal])).toBe(true)
    expect(reaches([START, pad("lid", 0, 820, 340, { floor: false }), goal])).toBe(false)
  })

  it("stops at deep water", () => {
    const pool = { water: [{ x: 300, y: 900, w: 500, h: 180 }] }
    expect(reaches([START, pad("bed", 300, 1060, 500), pad("goal", 800, 900, 200)], pool)).toBe(false)
  })
})

describe("shipped maps", () => {
  const known: Record<string, string> = exceptions.stations
  const knownEndless: Record<string, string> = exceptions.endless
  const chunks = Object.values(
    import.meta.glob<{ default: ChunkDef }>("../../../data/chunks/endless/*.json", { eager: true }),
  ).map((m) => m.default)

  it.each(listStoryLevels().map((def) => [def.id, def] as const))("%s", (id, def) => {
    const result = stationReach(def)
    if (known[id]) {
      expect(result.connected, `${id} is proven now. Remove it from reach-exceptions.json`).toBe(false)
      return
    }
    expect(result.connected, `${id} stops at ${result.nearest}, ${result.gap} px from the exit`).toBe(true)
  })

  it.each(chunks.map((chunk) => [chunk.id, chunk] as const))("%s", (id, chunk) => {
    const result = endlessReach(chunk)
    if (knownEndless[id]) {
      expect(result.connected, `${id} is proven now. Remove it from reach-exceptions.json`).toBe(false)
      return
    }
    expect(result.connected, `${id} stops at ${result.nearest}, ${result.gap} px from the far side`).toBe(true)
  })

  it("lists only exceptions that exist", () => {
    const ids = new Set([...listStoryLevels().map((d) => d.id), ...chunks.map((c) => c.id)])
    expect([...Object.keys(known), ...Object.keys(knownEndless)].filter((id) => !ids.has(id))).toEqual([])
  })

  it("ends Guanghan on Han's moon, not at the burrow", () => {
    const def = listStoryLevels().find((d) => d.id === "moon_guanghan")!
    const world = buildReachWorld(def)
    expect(world.exit).toEqual({ x: 8300, y: 600 - HAN_MOON_TOP - 8 })
    expect(world.pads.some((p) => p.id === "hanMoon")).toBe(true)
  })

  it("does not need a pickup that never comes back", () => {
    for (const def of listStoryLevels()) {
      const world = buildReachWorld(def)
      if (world.glides.length > 0) {
        expect(new ReachSim({ ...world, glides: [] }).run().connected, def.id).toBe(true)
      }
    }
  })
})
