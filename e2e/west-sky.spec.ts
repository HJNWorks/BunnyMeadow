import { readdirSync } from "node:fs"
import type Phaser from "phaser"
import type { MoverState } from "../src/modes/story/shared/moversHazards"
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

test("Cloud Crossing keeps a contrasting sky behind the first three white cloud tops", async ({ game }) => {
  await startScene(game, "Story", { levelId: "ch3_ridges_3_cloud" })
  const ratios = await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as Phaser.Scene & {
      movers: MoverState[]
    }
    const sky = scene.textures.get("story_west_sky") as Phaser.Textures.CanvasTexture
    const ctx = sky.getContext()
    const cam = scene.cameras.main
    const linear = (v: number) => v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
    // Sweep each trajectory against the fixed painting, independent of wind and frame timing.
    return scene.movers.filter(m => m.kind === "cloud").slice(0, 3).map(m => {
      let worst = Infinity
      for (let offset = -m.amplitude; offset <= m.amplitude; offset++) {
        const x = m.baseX + (m.axis === "x" ? offset : 0) - cam.scrollX
        const y = m.baseY + (m.axis === "y" ? offset : 0) - m.sprite.displayHeight / 2 - cam.scrollY
        const [r, g, b] = ctx.getImageData(x * ctx.canvas.width / cam.width, y * ctx.canvas.height / cam.height, 1, 1).data
        const luminance = 0.2126 * linear(r!) + 0.7152 * linear(g!) + 0.0722 * linear(b!)
        worst = Math.min(worst, 1.05 / (luminance + 0.05))
      }
      return worst
    })
  })
  expect(ratios).toHaveLength(3)
  ratios.forEach((ratio, i) => expect(ratio, `cloud ${i + 1}`).toBeGreaterThan(1.5))
})
