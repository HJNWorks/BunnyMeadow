import { expect, startScene, test, type GameWindow } from "./game"

test("tasks menu shows only Bunny Jump and Endless", async ({ game }) => {
  await startScene(game, "TaskSelect")
  await expect(game.locator("[data-task=bunny_jump]")).toBeVisible()
  await expect(game.locator("[data-ui=endless]")).toBeVisible()
  await expect(game.locator("[data-ui=meadow], [data-task=night_watch], [data-task=hide_and_seek]")).toHaveCount(0)
  await expect(game.locator("[role=tablist]")).toHaveCount(0)
})

test("Closing Gale eases to a stop at its hold line", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w4_3_closing_gale" })
  const x = await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
      galeWall: { x: number }
      tickGale: (dt: number) => void
    }
    for (let i = 0; i < 60 * 90; i += 1) {
      scene.tickGale(1 / 60)
    }
    return scene.galeWall.x
  })
  expect(x).toBe(1760)
})
