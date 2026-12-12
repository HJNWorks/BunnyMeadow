import { describe, expect, it } from "vitest"
import { createDefaultSave } from "../../core/save"
import { listStoryLevels } from "./levels"
import { lanternMark, levelHaul } from "./mapProgress"

describe("levelHaul", () => {
  it("counts carrots and spots the seed in Closing Gale", () => {
    const haul = levelHaul("w4_3_closing_gale")
    expect(haul.carrots).toBe(15)
    expect(haul.seed).toBe(true)
  })

  it("is empty for an unknown level", () => {
    expect(levelHaul("nope")).toEqual({ carrots: 0, seed: false })
  })
})

describe("lanternMark", () => {
  const id = "w4_3_closing_gale"

  it("climbs from none to gold as the level is cleared, swept and its seed found", () => {
    const save = createDefaultSave()
    expect(lanternMark(save, id)).toBe(0)
    save.progress.story.cleared.push(id)
    expect(lanternMark(save, id)).toBe(1)
    save.progress.story.carrots[id] = 15
    expect(lanternMark(save, id)).toBe(2)
    save.progress.story.keepsakes.push(id)
    expect(lanternMark(save, id)).toBe(3)
  })

  it("treats a seedless level as gold once every carrot is in", () => {
    const save = createDefaultSave()
    const seedless = listStoryLevels().find((level) => !levelHaul(level.id).seed && levelHaul(level.id).carrots > 0)!.id
    save.progress.story.cleared.push(seedless)
    expect(lanternMark(save, seedless)).toBe(2)
    save.progress.story.carrots[seedless] = levelHaul(seedless).carrots
    expect(lanternMark(save, seedless)).toBe(3)
  })
})
