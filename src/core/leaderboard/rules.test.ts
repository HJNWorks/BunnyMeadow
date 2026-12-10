import { describe, expect, it } from "vitest"
import { boardKey, boardValue, lowerWins, parseScope, type StoryChapter } from "./boards"
import { checkRun, eligible, type ShareSettings } from "./rules"

const CHAPTERS: StoryChapter[] = [
  { id: "ch1", stations: ["w1_1", "w1_2"] },
  { id: "ch2", stations: ["w5_1"] },
]

describe("board keys and scopes", () => {
  it("stores Story per station and the others per difficulty", () => {
    expect(boardKey({ kind: "story", station: "w1_1", ms: 9000 })).toBe("story:w1_1")
    expect(boardKey({ kind: "endless", difficulty: "hopper", meters: 80, ms: 60_000, seed: 7 })).toBe("endless:hopper")
    expect(boardValue({ kind: "jump", difficulty: "sprout", meters: 40, ms: 30_000 })).toBe(40)
    expect(lowerWins("story:w1_1")).toBe(true)
    expect(lowerWins("jump:sprout")).toBe(false)
  })

  it("reads total, chapter, station and difficulty scopes", () => {
    expect(parseScope("story:total", CHAPTERS)).toEqual({ kind: "sum", boards: ["story:w1_1", "story:w1_2", "story:w5_1"] })
    expect(parseScope("story:ch1", CHAPTERS)).toEqual({ kind: "sum", boards: ["story:w1_1", "story:w1_2"] })
    expect(parseScope("story:w5_1", CHAPTERS)).toEqual({ kind: "single", board: "story:w5_1" })
    expect(parseScope("endless:moonlit", CHAPTERS)).toEqual({ kind: "single", board: "endless:moonlit" })
  })

  it("rejects unknown scopes", () => {
    for (const scope of ["story:nope", "endless:easy", "jump", "meadow:hopper", "story:"]) {
      expect(parseScope(scope, CHAPTERS), scope).toBeNull()
    }
  })
})

describe("checkRun", () => {
  it("takes believable runs", () => {
    expect(checkRun({ kind: "story", station: "w1_2", ms: 42_000 }, CHAPTERS)).toBeNull()
    expect(checkRun({ kind: "endless", difficulty: "hopper", meters: 300, ms: 120_000, seed: 12345 }, CHAPTERS)).toBeNull()
    expect(checkRun({ kind: "jump", difficulty: "sprout", meters: 120, ms: 90_000 }, CHAPTERS)).toBeNull()
  })

  it("rejects stations it does not know and times out of range", () => {
    expect(checkRun({ kind: "story", station: "w9_9", ms: 42_000 }, CHAPTERS)).toBe("unknown station")
    expect(checkRun({ kind: "story", station: "w1_1", ms: 900 }, CHAPTERS)).toBe("time out of range")
    expect(checkRun({ kind: "story", station: "w1_1", ms: 12.5 }, CHAPTERS)).toBe("time out of range")
  })

  it("rejects distance no one can cover in the time", () => {
    expect(checkRun({ kind: "endless", difficulty: "hopper", meters: 5000, ms: 10_000, seed: 1 }, CHAPTERS)).toBe("too far for the time")
    expect(checkRun({ kind: "jump", difficulty: "hopper", meters: 900, ms: 10_000 }, CHAPTERS)).toBe("too far for the time")
    expect(checkRun({ kind: "endless", difficulty: "easy" as "hopper", meters: 10, ms: 10_000, seed: 1 }, CHAPTERS)).toBe("unknown difficulty")
    expect(checkRun({ kind: "endless", difficulty: "hopper", meters: 10, ms: 10_000, seed: -1 }, CHAPTERS)).toBe("bad seed")
  })
})

describe("eligible", () => {
  const base: ShareSettings = {
    shareTimes: true,
    accessibility: { invincible: false, slowTime: false, autoDash: false },
    difficultyOverrides: {},
  }
  const plain = { dev: false, editor: false }

  it("sends only with sharing on and nothing that changes the run", () => {
    expect(eligible(base, plain)).toBe(true)
    expect(eligible({ ...base, shareTimes: false }, plain)).toBe(false)
    expect(eligible({ ...base, shareTimes: undefined }, plain)).toBe(false)
    for (const assist of ["invincible", "slowTime", "autoDash"] as const) {
      expect(eligible({ ...base, accessibility: { ...base.accessibility, [assist]: true } }, plain), assist).toBe(false)
    }
    expect(eligible({ ...base, difficultyOverrides: { hearts: 9 } }, plain)).toBe(false)
    expect(eligible(base, { dev: true, editor: false })).toBe(false)
    expect(eligible(base, { dev: false, editor: true })).toBe(false)
  })
})
