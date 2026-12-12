import { expect, startScene, test } from "./game"
import { createDefaultSave } from "../src/core/save"

async function loadSave(game: import("@playwright/test").Page, edit: (save: ReturnType<typeof createDefaultSave>) => void): Promise<void> {
  const save = createDefaultSave(0)
  edit(save)
  await game.evaluate((json) => localStorage.setItem("bunnymeadow.save.0", json), JSON.stringify(save))
  await game.reload()
  await expect(game.locator("[data-ui=play]")).toBeVisible({ timeout: 30_000 })
}

test("world pins replace the cards; locked worlds sit under clouds and explain themselves", async ({ game }) => {
  await loadSave(game, (save) => {
    save.progress.story.cleared = ["w0_setting", "w0_lore_moon", "w0_controls"]
    save.progress.story.mapSeen = ["w0"]
  })
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await expect(game.locator(".story-pin")).toHaveCount(6)
  await expect(game.locator(".story-pin.is-locked")).toHaveCount(4)
  await expect(game.locator(".story-map-cloud")).toHaveCount(5)
  await expect(game.locator(".story-map-cloud.is-parting")).toHaveCount(1)
  await game.locator("[data-world=w2]").click()
  await expect(game.locator("[data-ui=hint]")).toContainText("Clear Meadow and Hedgerows")
  const seen = await game.evaluate(() => JSON.parse(localStorage.getItem("bunnymeadow.save.0")!).progress.story.mapSeen as string[])
  expect(seen).toContain("w1")
})

test("cleared stations show their lantern, best time, carrots and seed", async ({ game }) => {
  await loadSave(game, (save) => {
    const story = save.progress.story
    story.cleared = ["w0_setting", "w0_lore_moon", "w0_controls", "w1_1_soft_paths"]
    story.times.best = { w1_1_soft_paths: 61_200 }
    story.carrots = { w1_1_soft_paths: 2 }
    story.keepsakes = ["w1_1_soft_paths"]
  })
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await game.locator("[data-world=w1]").click()
  const meta = game.locator("[data-station=w1_1_soft_paths] .story-path-meta")
  await expect(meta).toContainText("Silver lantern")
  await expect(meta).toContainText("1:01.2")
  await expect(meta).toContainText("2/13 carrots")
  await expect(meta).toContainText("Seed found")
})

test("the living map runs normally and stays off under Reduced motion", async ({ game }) => {
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await expect(game.locator(".story-map-fx")).toHaveCount(1)
  await loadSave(game, (save) => {
    save.settings.accessibility.reducedMotion = true
  })
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await expect(game.locator(".story-pin").first()).toBeVisible()
  await expect(game.locator(".story-map-fx")).toHaveCount(0)
})
