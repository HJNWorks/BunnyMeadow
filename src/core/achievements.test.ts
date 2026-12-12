import { describe, expect, it } from "vitest"
import de from "../data/i18n/de.json"
import en from "../data/i18n/en.json"
import zh from "../data/i18n/zh.json"
import { ChunkAssembler } from "../systems/ChunkAssembler"
import { listStoryLevels } from "../modes/story/levels"
import { earnedFromSave, earnsPerfectHearts, KEEPSAKE_TOTAL, listAchievements } from "./achievements"
import { createDefaultSave } from "./save"

const EVENT_IDS = ["FIRST_HOP", "BASKET_FULL", "HOME_SAFE", "PERFECT_HEARTS"]

function finishedSave() {
  const save = createDefaultSave()
  save.progress.pantryLevel = 5
  save.progress.endlessBest = 1000
  save.progress.story.keepsakes = Array.from({ length: KEEPSAKE_TOTAL }, (_, n) => `seed${n}`)
  save.progress.story.mapBlossoms = ["ch1", "ch2", "ch3"]
  save.progress.story.cleared = [
    "w1_3_cart_chase", "w2_3_raft_gauntlet", "w3_3_crane_summit", "w4_3_closing_gale",
    "moon_guanghan", "ch2_silver_3_one_pool", "ch3_pool_1_court",
  ]
  return save
}

describe("achievements", () => {
  it("has a way to earn every listed achievement", () => {
    const earnable = new Set([...earnedFromSave(finishedSave()), ...EVENT_IDS])
    expect(listAchievements().map((item) => item.id).filter((id) => !earnable.has(id))).toEqual([])
  })

  it("lists every achievement it can award", () => {
    const listed = listAchievements().map((item) => item.id)
    expect(earnedFromSave(finishedSave()).filter((id) => !listed.includes(id))).toEqual([])
  })

  it("has copy in every language", () => {
    for (const copy of [en, de, zh] as Record<string, string>[]) {
      for (const { id } of listAchievements()) {
        expect(copy[`ach.${id}.name`], id).toBeTruthy()
        expect(copy[`ach.${id}.desc`], id).toBeTruthy()
      }
    }
  })

  it("gives a new save nothing", () => {
    expect(earnedFromSave(createDefaultSave())).toEqual([])
  })

  it.each([
    [{ world: 1, stumbled: false, invincible: false }, true],
    [{ world: 1, stumbled: true, invincible: false }, false],
    [{ world: 1, stumbled: false, invincible: true }, false],
    [{ world: 0, stumbled: false, invincible: false }, false],
  ])("Soft Landing for %o is %s", (run, expected) => {
    expect(earnsPerfectHearts(run)).toBe(expected)
  })

  it("matches KEEPSAKE_TOTAL to shipped story stations with an osmanthus_seed", () => {
    const assembler = new ChunkAssembler()
    const stationsWithSeed = listStoryLevels().filter((level) =>
      assembler.assemble(level.chunks).items.some((item) => item.id === "osmanthus_seed"),
    )
    expect(KEEPSAKE_TOTAL).toBe(stationsWithSeed.length)
  })
})
