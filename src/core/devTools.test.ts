import { afterEach, describe, expect, it, vi } from "vitest"
import { isChapterUnlocked, isStationUnlocked, isWorldUnlocked } from "../modes/story/path"
import { devToolsEnabled } from "./devTools"
import { createDefaultSave } from "./save"

afterEach(() => vi.unstubAllEnvs())

describe("dev tools", () => {
  it.each([
    [true, "", true],
    [false, "", false],
    [false, "?dev=1", true],
    [false, "?dev=0", false],
  ])("dev build %s with %j is %s", (dev, search, expected) => {
    expect(devToolsEnabled(dev, search)).toBe(expected)
  })

  it("ignores a leftover unlock in a player build", () => {
    vi.stubEnv("DEV", false)
    const save = createDefaultSave()
    save.progress.story.devUnlockAll = true
    expect(isChapterUnlocked(save, "ch3")).toBe(false)
    expect(isWorldUnlocked(save, "w4")).toBe(false)
    expect(isStationUnlocked(save, "ch3_pool_1_court")).toBe(false)
  })
})
