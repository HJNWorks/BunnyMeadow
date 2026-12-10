import { expect, startScene, test } from "./game"

// Contrast of every bar, Story's included, lives in play-bars.spec.ts.
test("story bar leaves the field the screen and keeps the goal in Pause", async ({ game }) => {
  await game.setViewportSize({ width: 1440, height: 900 })
  await startScene(game, "Story", { levelId: "w4_2_no_return" })
  await expect(game.locator("[data-ui=levelName]")).toHaveText("No Return")

  await expect
    .poll(() =>
      game.evaluate(() => Math.round(document.querySelector("canvas")!.parentElement!.getBoundingClientRect().top)),
    )
    .toBeLessThanOrEqual(72)

  await game.locator("[data-ui=pauseBtn]").click()
  await expect(game.locator("[data-ui=pauseGoal]")).toHaveText("Climb. A fall into the cloud restarts the station.")
})
