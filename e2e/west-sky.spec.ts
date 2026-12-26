import { readdirSync } from "node:fs"
import type Phaser from "phaser"
import { createDefaultSave } from "../src/core/save"
import { expect, startScene, test, type GameWindow } from "./game"

const stations = readdirSync("src/data/story/ch3").map((file) => file.replace(".json", ""))

test("western skies cover every edge through station changes and a retry", async ({ game }) => {
  for (const id of [...stations, stations.at(-1)!]) {
    const previous = await game.evaluateHandle(() =>
      (window as unknown as GameWindow).__bmGame.textures.get("story_west_sky"),
    )
    await startScene(game, "Story", { levelId: id })
    // Story can restart in place, even on the same station.
    await game.waitForFunction((old) => {
      const textures = (window as unknown as GameWindow).__bmGame.textures
      return textures.exists("story_west_sky") && textures.get("story_west_sky") !== old
    }, previous)
    await previous.dispose()
    const coverage = await game.evaluate(() => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story")
      const sky = scene.children.list.find((obj) =>
        "texture" in obj && (obj as Phaser.GameObjects.Image).texture.key === "story_west_sky",
      ) as Phaser.GameObjects.Image
      const cam = scene.cameras.main
      const pixels = (sky.texture as Phaser.Textures.CanvasTexture).getContext()
      const { width, height } = pixels.canvas
      const data = pixels.getImageData(0, 0, width, height).data
      return {
        full: sky.visible && sky.alpha === 1 && sky.getBounds().contains(0, 0)
          && sky.getBounds().right >= cam.width && sky.getBounds().bottom >= cam.height,
        fixed: sky.scrollFactorX === 0 && sky.scrollFactorY === 0,
        opaque: data.every((value, i) => i % 4 !== 3 || value === 255),
      }
    })
    expect(coverage, id).toEqual({ full: true, fixed: true, opaque: true })
  }
})

test("reduced motion keeps the ridge painting and drops the moving wind", async ({ game }) => {
  await startScene(game, "Story", { levelId: "ch3_ridges_1_pins" })
  expect(await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story")
    return !!scene.children.getByName("west_weather")
  })).toBe(true)
  const save = createDefaultSave(0)
  save.settings.accessibility.reducedMotion = true
  await game.evaluate((json) => localStorage.setItem("bunnymeadow.save.0", json), JSON.stringify(save))
  await game.reload()
  await expect(game.locator("[data-ui=play]")).toBeVisible()
  await startScene(game, "Story", { levelId: "ch3_ridges_1_pins" })
  expect(await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story")
    return scene.textures.exists("story_west_sky")
      && !scene.children.getByName("west_weather")
  })).toBe(true)
})
