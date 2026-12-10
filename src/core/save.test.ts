import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Platform } from "./platform"
import { createDefaultSave, migrateSave } from "./save"

const data = new Map<string, string>()
const full = { on: false }
const unlocked: string[] = []
const platform = {
  kind: "web",
  save: {
    read: async (key: string) => data.get(key) ?? null,
    write: async (key: string, value: string) => {
      if (full.on) throw new Error("quota")
      data.set(key, value)
    },
    remove: async (key: string) => void data.delete(key),
    listKeys: async (prefix = "") => [...data.keys()].filter((key) => key.startsWith(prefix)),
  },
  achievements: {
    unlock: async (id: string) => {
      if (full.on) throw new Error("quota")
      return unlocked.push(id) > 0
    },
    isUnlocked: async (id: string) => unlocked.includes(id),
    listUnlocked: async () => [...unlocked],
  },
} as unknown as Platform

vi.mock("./platform", () => ({ getPlatform: () => platform }))
vi.mock("./a11y", () => ({ applyAccessibilityDom: () => {}, applyThemeDom: () => {} }))

const SLOT = "bunnymeadow.save.0"
const backups = () => [...data.keys()].filter((key) => key.startsWith("bunnymeadow.backup.0."))

async function boot() {
  vi.resetModules()
  const session = await import("./session")
  await session.initSession()
  return session
}

beforeEach(() => {
  data.clear()
  unlocked.length = 0
  full.on = false
})

describe("loading a save", () => {
  it.each([["broken JSON", "{oops"], ["a newer version", JSON.stringify({ version: 2 })]])(
    "keeps a copy of %s before it starts fresh",
    async (_label, raw) => {
      data.set(SLOT, raw)
      const session = await boot()
      await session.persistSave()
      expect(backups().map((key) => data.get(key))).toEqual([raw])
      expect(session.getSaveNotice()).toBe("backedUp")
    },
  )

  it("does not copy the same data twice", async () => {
    data.set(SLOT, "{oops")
    await boot()
    await boot()
    expect(backups()).toHaveLength(1)
  })

  it("keeps the newest three copies", async () => {
    for (let n = 1; n <= 4; n += 1) data.set(`bunnymeadow.backup.0.${n}`, `old ${n}`)
    data.set(SLOT, "{oops")
    await boot()
    expect(backups().map((key) => data.get(key))).toEqual(["old 3", "old 4", "{oops"])
  })

  it("never overwrites the original when the copy fails", async () => {
    data.set(SLOT, "{oops")
    full.on = true
    const session = await boot()
    full.on = false
    await session.persistSave()
    expect(data.get(SLOT)).toBe("{oops")
    expect(session.getSaveNotice()).toBe("protected")
  })

  it("loads a good save without a notice", async () => {
    const save = createDefaultSave(0)
    save.player.name = "Yue"
    data.set(SLOT, JSON.stringify(save))
    const session = await boot()
    expect(session.getSave().player.name).toBe("Yue")
    expect(session.getSaveNotice()).toBeNull()
    expect(backups()).toEqual([])
  })

  it("still starts when storage is full", async () => {
    const save = createDefaultSave(0)
    save.progress.pantryLevel = 5
    data.set(SLOT, JSON.stringify(save))
    full.on = true
    const session = await boot()
    expect(session.getSave().progress.achievements).toContain("PANTRY_5")
  })

  it("gives an old save the achievements it already earned", async () => {
    const save = createDefaultSave(0)
    save.progress.pantryLevel = 5
    data.set(SLOT, JSON.stringify(save))
    const session = await boot()
    expect(session.getSave().progress.achievements).toEqual(expect.arrayContaining(["PANTRY_5", "ALL_MAPS"]))
    expect(unlocked).toContain("PANTRY_5")
  })
})

describe("global board fields", () => {
  it("start with sharing off and no id", () => {
    const save = createDefaultSave(0)
    expect(save.settings.shareTimes).toBe(false)
    expect(save.player.boardId).toBe("")
  })

  it("keep good values and drop broken ones", () => {
    const id = "c".repeat(32)
    const kept = migrateSave({ version: 1, settings: { shareTimes: true }, player: { boardId: id, boardName: 37 } })
    expect([kept.settings.shareTimes, kept.player.boardId, kept.player.boardName]).toEqual([true, id, 37])
    const fixed = migrateSave({ version: 1, settings: { shareTimes: "yes" }, player: { boardId: "me", boardName: 999 } })
    expect([fixed.settings.shareTimes, fixed.player.boardId, fixed.player.boardName]).toEqual([false, "", 0])
  })
})
