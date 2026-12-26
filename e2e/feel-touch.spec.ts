import type Phaser from "phaser"
import { devices } from "@playwright/test"
import { feelsFair, freeze, retryIgnoresMash, step, thumbs } from "./feel"
import { expect, type GameWindow, startScene, test } from "./game"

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

type RetryScene = { lost: boolean; player: Phaser.Physics.Arcade.Sprite }

for (const gesture of ["hold", "lift", "cancel"] as const) {
  test(`touch steering through quick retry: ${gesture} during fade-out`, async ({ game }) => {
    await freeze(game, "Story", { levelId: "w1_1_soft_paths" })
    const state = () => game.evaluate(() => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as RetryScene
      return { lost: scene.lost, vx: scene.player.body!.velocity.x }
    })
    const cdp = await game.context().newCDPSession(game)
    const right = game.locator("[data-side=right]")
    const box = (await right.boundingBox())!
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    })
    await step(game, "Story", 10)
    expect(await state()).toEqual({ lost: false, vx: 260 })
    await game.evaluate(() => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as RetryScene
      scene.player.setPosition(scene.player.x, 1130)
    })
    await step(game, "Story", 4)
    expect((await state()).lost).toBe(true)
    if (gesture !== "hold") {
      await cdp.send("Input.dispatchTouchEvent", {
        type: gesture === "lift" ? "touchEnd" : "touchCancel", touchPoints: [],
      })
    }
    await step(game, "Story", 36)
    expect(await state()).toEqual({ lost: false, vx: gesture === "hold" ? 260 : 0 })
    if (gesture === "hold") {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
      await step(game, "Story", 10)
      expect((await state()).vx).toBe(0)
    }
  })
}
