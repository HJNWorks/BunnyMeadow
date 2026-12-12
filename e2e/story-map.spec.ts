import { expect, startScene, test, type GameWindow } from "./game"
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

test("lore spots, the Moon Pool and keepsake blossoms answer taps", async ({ game }) => {
  await loadSave(game, (save) => {
    save.progress.story.keepsakes = ["w0_lore_moon", "w1_1_soft_paths"]
  })
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await expect(game.locator(".story-map-bloom")).toHaveCount(2)
  await game.locator("[data-lore=fox]").click()
  await expect(game.locator("[data-ui=hint]")).toContainText("Fox Hu")
  await game.locator("[data-ui=pool]").click()
  await expect(game.locator("[data-ui=hint]")).toContainText("The water shows Burrow Eve")
})

test("finding the hidden blossom in every chapter unlocks the osmanthus dash", async ({ game }) => {
  await loadSave(game, (save) => {
    save.progress.story.devUnlockAll = true
  })
  for (const chapter of ["ch1", "ch2", "ch3"]) {
    await startScene(game, "WorldMap", { chapter })
    await game.locator("[data-ui=hiddenBloom]").click()
    await expect(game.locator("[data-ui=hiddenBloom]")).toHaveCount(0)
  }
  await expect(game.locator("[data-ui=hint]")).toContainText("osmanthus dash")
  await expect
    .poll(() => game.evaluate(() => JSON.parse(localStorage.getItem("bunnymeadow.save.0")!).progress.achievements as string[]))
    .toContain("MAP_BLOSSOMS")
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await expect(game.locator("[data-ui=hiddenBloom]")).toHaveCount(0)
})

const activeScene = (game: import("@playwright/test").Page, key: string) =>
  game.evaluate((name) => (window as unknown as GameWindow).__bmGame.scene.isActive(name), key)

test("a station zooms into its world, and a chapter switch flies the crane", async ({ game }) => {
  await loadSave(game, (save) => {
    save.progress.story.devUnlockAll = true
  })
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await game.locator("[data-world=w1]").click()
  await game.locator("[data-station=w1_1_soft_paths]").click()
  await expect(game.locator(".story-path-frame.is-zooming")).toHaveCount(1)
  await expect.poll(() => activeScene(game, "Story")).toBe(true)
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await game.locator("[data-chapter=ch2]").click()
  await expect(game.locator(".story-map-crane")).toHaveCount(1)
  await expect(game.locator("[data-chapter=ch2].is-on")).toBeVisible()
})

test("under Reduced motion the map changes scenes at once", async ({ game }) => {
  await loadSave(game, (save) => {
    save.progress.story.devUnlockAll = true
    save.settings.accessibility.reducedMotion = true
  })
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await game.locator("[data-chapter=ch2]").click()
  await expect(game.locator("[data-chapter=ch2].is-on")).toBeVisible()
  await expect(game.locator(".story-map-crane")).toHaveCount(0)
})
