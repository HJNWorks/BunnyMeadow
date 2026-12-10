import { beforeEach, describe, expect, it, vi } from "vitest"
import { storyClockChapters } from "../../modes/story/path"
import { createDefaultSave } from "../save"
import { isName, isPlayerId } from "./names"
import { setSharing, shareRun } from "./share"

const submit = vi.fn(async () => true)
const board = { available: true, submit }
const dev = { on: false }
vi.mock("../platform", () => ({ getPlatform: () => ({ leaderboard: board }) }))
vi.mock("../devTools", () => ({ devToolsEnabled: () => dev.on }))

const station = storyClockChapters()[0]!.stations[0]!.id

beforeEach(() => {
  submit.mockClear()
  board.available = true
  dev.on = false
})

describe("sharing", () => {
  it("makes an id and a name the first time it turns on, and keeps them", () => {
    const save = createDefaultSave(0)
    setSharing(save, true)
    const { boardId, boardName } = save.player
    expect(isPlayerId(boardId)).toBe(true)
    expect(isName(boardName)).toBe(true)
    setSharing(save, false)
    setSharing(save, true)
    expect(save.player.boardId).toBe(boardId)
    expect(save.settings.shareTimes).toBe(true)
  })

  it("sends a plain run while sharing", () => {
    const save = createDefaultSave(0)
    setSharing(save, true)
    shareRun(save, { kind: "story", station, ms: 30_000 })
    expect(submit).toHaveBeenCalledWith(save.player.boardId, save.player.boardName, { kind: "story", station, ms: 30_000 })
  })

  it("keeps runs home when sharing is off, assisted, dev, editor, refused or offline", () => {
    const save = createDefaultSave(0)
    const run = { kind: "story", station, ms: 30_000 } as const
    shareRun(save, run)
    setSharing(save, true)
    save.settings.accessibility.invincible = true
    shareRun(save, run)
    save.settings.accessibility.invincible = false
    shareRun(save, run, { editor: true })
    shareRun(save, { kind: "story", station: "nowhere", ms: 30_000 })
    shareRun(save, { kind: "endless", difficulty: "hopper", meters: 0, ms: 9000, seed: 1 })
    dev.on = true
    shareRun(save, run)
    dev.on = false
    board.available = false
    shareRun(save, run)
    expect(submit).not.toHaveBeenCalled()
  })
})
