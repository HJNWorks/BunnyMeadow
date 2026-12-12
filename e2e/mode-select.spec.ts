import { expect, startScene, test, type GameWindow } from "./game"

test("mode select offers exactly Story, Bunny Jump and Endless", async ({ game }) => {
  await startScene(game, "ModeSelect")
  const cards = game.locator(".bm-grid .bm-card")
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0)).toHaveAttribute("data-ui", "story")
  await expect(cards.nth(1)).toHaveAttribute("data-ui", "bunnyJump")
  await expect(cards.nth(2)).toHaveAttribute("data-ui", "endless")
  await cards.nth(1).click()
  await expect.poll(() => game.evaluate(() => (window as unknown as GameWindow).__bmGame.scene.isActive("BunnyJump"))).toBe(true)
})

test("Closing Gale reaches its hold line, then crawls over the stair", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w4_3_closing_gale" })
  const [at35, at60] = await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
      galeWall: { x: number }
      tickGale: (dt: number) => void
    }
    const run = (frames: number): number => {
      for (let i = 0; i < frames; i += 1) {
        scene.tickGale(1 / 60)
      }
      return scene.galeWall.x
    }
    return [run(60 * 35), run(60 * 25)]
  })
  expect(at35).toBeGreaterThanOrEqual(1760)
  expect(at35).toBeLessThan(1840)
  expect(at60).toBeGreaterThan(2100)
  expect(at60).toBeLessThan(2250)
})
