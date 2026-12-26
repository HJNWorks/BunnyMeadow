import { devices, type Page } from "@playwright/test"
import { freeze, keys, step, thumbs } from "./feel"
import { expect, type GameWindow, test } from "./game"

type Story = {
  ride: { leg: number; clock: number; mounted: boolean } | null
  health: number
  lost: boolean
  won: boolean
  craneDives: number
  cranePhase: string
}

const read = (page: Page) => page.evaluate(() => {
  const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
  const { ride, health, lost, won, craneDives, cranePhase } = scene
  return { leg: ride?.leg, clock: ride?.clock, mounted: ride?.mounted, health, lost, won, craneDives, cranePhase }
})

async function start(page: Page, levelId: string): Promise<void> {
  await freeze(page, "Story", { levelId })
  // Each test owns its page. Skip drawing the long crossings on CI's software renderer.
  await page.evaluate(() => { (window as unknown as GameWindow).__bmGame.renderer.render = () => {} })
}

for (const touch of [false, true]) {
  test.describe(touch ? "thumbs" : "keys", () => {
    if (touch) {
      const { defaultBrowserType: _browser, viewport: _viewport, ...phone } = devices["Pixel 7 landscape"]
      test.use({ ...phone, viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })
    }
    test("mount, miss a bird, hop three passes and reach the burrow", async ({ game }) => {
      await start(game, "w3_2_tiger_road")
      const hands = touch ? await thumbs(game) : keys(game)
      const advance = (n: number) => step(game, "Story", n)
      await hands.right(true)
      await advance(14)
      await hands.jump(true)
      await advance(27)
      await hands.right(false)
      await hands.jump(false)
      await advance(340)
      expect(await read(game)).toMatchObject({ leg: 1, mounted: true, health: 3 })
      for (const leg of [1, 3, 5]) {
        // Wait for the white arrow with a quarter second left before the crossing.
        const target = leg === 1 ? 1.4 : 1
        let state = await read(game)
        for (let i = 0; i < 180 && (state.leg !== leg || state.clock! < target || state.clock! > target + 0.09); i++) {
          await advance(5)
          state = await read(game)
        }
        expect(state).toMatchObject({ leg, mounted: true })
        await hands.jump(true)
        await advance(14)
        expect((await read(game)).mounted).toBe(false)
        await advance(20)
        await hands.jump(false)
        expect((await read(game)).mounted).toBe(true)
      }
      await advance(250)
      expect(await read(game)).toMatchObject({ leg: 6, health: 3 })
      await hands.right(true)
      await advance(60)
      await hands.jump(true)
      await advance(10)
      expect((await read(game)).won).toBe(true)
    })
  })
}

test("standing still loses to repeated gusts without scoring a dodge", async ({ game }) => {
  await start(game, "w3_3_crane_summit")
  await step(game, "Story", 500)
  expect(await read(game)).toMatchObject({ health: 0, lost: true, craneDives: 0, cranePhase: "dive" })
  await expect(game.locator("[data-ui=overlay]")).toBeVisible()
})

test("cross the court using both high bridges to earn the bow", async ({ game }) => {
  await start(game, "w3_3_crane_summit")
  const advance = (n: number) => step(game, "Story", n)
  const { jump, right } = keys(game)
  async function climb(direction: string): Promise<void> {
    await jump(true)
    await advance(12)
    await jump(false)
    await advance(1)
    await game.keyboard.down(direction)
    await jump(true)
    await advance(30)
    await jump(false)
    await game.keyboard.up(direction)
  }
  await right(true)
  await advance(36)
  await jump(true)
  await advance(25)
  await jump(false)
  await advance(17)
  await right(false)
  await advance(60)
  await climb("ArrowLeft")
  await advance(215)
  expect((await read(game)).craneDives).toBe(2)
  await right(true)
  await advance(70)
  await right(false)
  await advance(60)
  await right(true)
  await jump(true)
  await advance(20)
  await right(false)
  await jump(false)
  await advance(15)
  await climb("ArrowRight")
  await advance(190)
  expect((await read(game)).craneDives).toBe(4)
  await right(true)
  await advance(50)
  await right(false)
  await advance(150)
  expect(await read(game)).toMatchObject({ craneDives: 5, health: 3, cranePhase: "bow", lost: false })
})
