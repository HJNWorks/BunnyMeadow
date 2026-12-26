import { devices } from "@playwright/test"
import { feelsFair, retryIgnoresMash, thumbs } from "./feel"
import { expect, startScene, test } from "./game"

const { viewport: _viewport, ...phone } = devices["Pixel 7 landscape"]
test.use({ ...phone, viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })

test("jumps feel fair by touch", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await expect(game.locator("[data-touch=jump]")).toBeVisible()
  await feelsFair(game, await thumbs(game), (line) => console.log(`[touch] ${line}`))
})

test("a jump mashed during the retry fade does not fire at the Moon Pool, by touch", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await expect(game.locator("[data-touch=jump]")).toBeVisible()
  await retryIgnoresMash(game, await thumbs(game), (line) => console.log(`[touch] ${line}`))
})
