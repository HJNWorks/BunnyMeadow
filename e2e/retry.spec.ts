import type { Page } from "@playwright/test"
import { freeze, keys, step } from "./feel"
import { expect, type GameWindow, startScene, test } from "./game"

// CI renders a few frames a second. Wait for the effect, never for a time.
const until = { timeout: 15_000 }

type Story = {
  lost: boolean
  checkpoint: { x: number; y: number } | null
  player: { x: number; y: number; setPosition: (x: number, y: number) => void; body: { setAllowGravity: (on: boolean) => void } }
  physics: { world: { isPaused: boolean } }
  cameras: { main: { midPoint: { x: number }; zoom: number; fadeEffect: { isRunning: boolean; alpha: number } } }
  han: unknown
}

const story = <T>(page: Page, read: (scene: Story) => T): Promise<T> =>
  page.evaluate(
    (source) => (new Function(`return (${source})`)() as (scene: Story) => T)((window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story),
    read.toString(),
  )

/** Drops Mei below the world, which is how a missed jump ends. */
const fall = (page: Page): Promise<void> => story(page, (scene) => scene.player.setPosition(scene.player.x, 1130))

test("a fall on the path is undone without a button", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await expect.poll(() => story(game, (scene) => scene.player.y), until).toBeGreaterThan(900)
  const start = await story(game, (scene) => ({ x: scene.player.x, y: scene.player.y }))

  // From the start.
  await story(game, (scene) => scene.player.setPosition(scene.player.x + 300, 1130))
  await expect.poll(() => story(game, (scene) => !scene.lost && Math.abs(scene.player.x - 120) < 4 && scene.player.y < 1000), until).toBe(true)
  await expect(game.locator("[data-ui=overlay]")).toBeHidden()
  expect(await story(game, (scene) => scene.physics.world.isPaused)).toBe(false)

  // From the last Moon Pool.
  const pool = { x: start.x + 200, y: start.y }
  await game.evaluate((at) => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    scene.checkpoint = at
  }, pool)
  await fall(game)
  await expect.poll(() => story(game, (scene) => !scene.lost && Math.round(scene.player.x)), until).toBe(pool.x)
  await expect(game.locator("[data-ui=overlay]")).toBeHidden()

  // And she can move again at once.
  await game.keyboard.down("ArrowRight")
  await expect.poll(() => story(game, (scene) => scene.player.x), until).toBeGreaterThan(pool.x + 30)
  await game.keyboard.up("ArrowRight")
})

for (const levelId of ["w3_3_crane_summit", "w1_3_cart_chase", "w4_3_closing_gale"]) {
  test(`${levelId} keeps the Retry card`, async ({ game }) => {
    await startScene(game, "Story", { levelId })
    await expect.poll(() => story(game, (scene) => scene.player.y), until).toBeGreaterThan(600)
    await fall(game)
    await expect(game.locator("[data-ui=overlay]")).toBeVisible(until)
    expect(await story(game, (scene) => scene.lost)).toBe(true)
    await game.locator("[data-ui=overlay] [data-ui=play]").click()
    await expect(game.locator("[data-ui=overlay]")).toBeHidden()
    await expect.poll(() => story(game, (scene) => !scene.lost && scene.player.y < 1100), until).toBe(true)
  })
}

test("the walk up to Han is path, not fight: it retries at once", async ({ game }) => {
  await startScene(game, "Story", { levelId: "moon_guanghan" })
  await expect.poll(() => story(game, (scene) => scene.player.y), until).toBeGreaterThan(600)
  expect(await story(game, (scene) => !!scene.han)).toBe(false)
  await fall(game)
  // The station starts over (as its Retry button did), and nothing is left faded out.
  await expect.poll(() => story(game, (scene) => !scene.lost && scene.player.y < 1100 && !scene.cameras.main.fadeEffect.isRunning), until).toBe(true)
  expect(await story(game, (scene) => scene.cameras.main.fadeEffect.alpha)).toBe(0)
  await expect(game.locator("[data-ui=overlay]")).toBeHidden()
})

test("the camera looks ahead of Mei and keeps the whole screen", async ({ game }) => {
  await freeze(game, "Story", { levelId: "w1_1_soft_paths" })
  const lead = (): Promise<number> => story(game, (scene) => scene.cameras.main.midPoint.x - scene.player.x)
  expect(await story(game, (scene) => scene.cameras.main.zoom)).toBe(1)
  // Float her through open sky in the middle of the station: no pad, pit or creature decides this.
  await story(game, (scene) => {
    scene.player.body.setAllowGravity(false)
    scene.player.setPosition(1500, 300)
  })
  const hands = keys(game)
  await hands.right(true)
  await step(game, "Story", 150)
  await hands.right(false)
  const ahead = await lead()
  expect(ahead).toBeGreaterThan(60)
  expect(ahead).toBeLessThan(160)
  console.log(`[camera] after 2.5 s running right the view is ${ahead.toFixed(0)} px ahead of Mei`)
})
