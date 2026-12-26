import { describe, expect, it } from "vitest"
import { flightEnd, prepareFieldCreature } from "./fieldCreatures"

describe("azure bird flight corridor", () => {
  const bounds = { left: 0, right: 960, top: 0, bottom: 1080 }
  const wall = { left: 300, right: 330, top: 20, bottom: 400, kind: "wall" as const, walkable: false }

  it("reserves the wings on both approaches and never reverses at a flush wall", () => {
    expect(flightEnd(100, 200, 1, [wall], bounds)).toBe(279)
    expect(flightEnd(500, 200, -1, [wall], bounds)).toBe(351)
    expect(flightEnd(280, 200, 1, [wall], bounds)).toBe(280)
  })

  it("passes over a low obstacle and turns before the world edge", () => {
    expect(flightEnd(100, 200, 1, [{ ...wall, top: 215 }], bounds)).toBe(400)
    expect(flightEnd(800, 200, 1, [], bounds)).toBe(939)
    expect(flightEnd(100, 200, -1, [], bounds)).toBe(21)
  })
})

it("leaves companion archetypes and Endless on their existing paths", () => {
  // A read-only sprite will fail if setup attempts to mutate it or add a cue.
  for (const key of ["Story", "Endless"]) {
    const ids = ["star_wisp", "crater_crab", "pestle_sentry", "gale_magpie", "dust_mite"]
    if (key === "Endless") ids.push("mirror_mote", "ford_crab", "copper_sentry", "azure_bird", "jade_mite")
    for (const id of ids) {
      const sprite = { scene: { sys: { settings: { key } } }, getData: () => id }
      prepareFieldCreature(sprite as unknown as Parameters<typeof prepareFieldCreature>[0])
    }
  }
})
