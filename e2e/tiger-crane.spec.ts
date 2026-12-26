import { devices, type Page } from "@playwright/test"
import { freeze, keys, step, thumbs } from "./feel"
import { expect, type GameWindow, test } from "./game"

type Story = {
  ride: { leg: number; clock: number; mounted: boolean; pendingLanding: boolean; finished: boolean; sprite: { x: number } } | null
  health: number
  lost: boolean
  won: boolean
  craneDives: number
  cranePhase: string
}

const read = (page: Page) => page.evaluate(() => {
  const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
  const { ride, health, lost, won, craneDives, cranePhase } = scene
  return {
    tigerX: ride?.sprite.x, finished: ride?.finished, pendingLanding: ride?.pendingLanding,
    leg: ride?.leg, clock: ride?.clock, mounted: ride?.mounted, health, lost, won, craneDives, cranePhase,
  }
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
    test("a rescue after jumping over a bird still requires a real landing", async ({ game }) => {
      await start(game, "w3_2_tiger_road")
      const { right, jump } = touch ? await thumbs(game) : keys(game)
      const advance = (n: number) => step(game, "Story", n)
      async function hop(n: number) {
        await jump(true)
        await advance(n)
        await jump(false)
      }
      await right(true)
      await advance(14)
      await hop(27)
      await right(false)
      await advance(277)
      await hop(34)
      await advance(535)

      for (const leg of [3, 5]) {
        const tigerX = leg === 3 ? 2220 : 3710
        await right(true)
        if (leg === 3) {
          await hop(16)
          await advance(37)
        } else {
          await advance(3)
          await hop(20)
          await advance(5)
          await hop(20)
          await advance(50)
        }
        await right(false)
        await advance(leg === 3 ? 40 : 170)
        const missed = await read(game)
        expect(missed).toMatchObject({ leg, tigerX, mounted: false, finished: false })
        await advance(leg === 3 ? 210 : 40)
        const rescued = await read(game)
        expect(rescued).toMatchObject({ leg, tigerX, mounted: true, finished: false, health: 3 })
        expect(missed.pendingLanding).toBe(true)
        expect(rescued.pendingLanding).toBe(false)
        expect(rescued.clock).toBeGreaterThan(0)
        expect(rescued.clock).toBeLessThan(0.35)
        await advance(Math.round((1 - rescued.clock!) * 60))
        await hop(34)
        expect(await read(game)).toMatchObject({ mounted: true, finished: leg === 5 })
        expect((await read(game)).tigerX).toBeGreaterThan(tigerX)
        await advance(leg === 3 ? 569 : 250)
      }
      await right(true)
      await advance(60)
      await jump(true)
      await advance(10)
      expect(await read(game)).toMatchObject({ won: true, health: 3 })
    })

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
  // A fall on the walk out should keep the earned bow.
  await game.locator("[data-ui=continue]").click()
  await advance(3)
  await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story")
    const { player } = scene as unknown as { player: { y: number } }
    player.y = 1130
  })
  await advance(1)
  expect((await read(game)).lost).toBe(true)
  await advance(35)
  expect(await read(game)).toMatchObject({ craneDives: 5, health: 3, cranePhase: "bow", lost: false })
})

test("missing the last bird and taking the bridge returns Mei to the waiting tiger", async ({ game }) => {
  await start(game, "w3_2_tiger_road")
  const { right, jump } = keys(game)
  const advance = (n: number) => step(game, "Story", n)
  async function hop(n: number) {
    await jump(true)
    await advance(n)
    await jump(false)
  }
  await right(true)
  await advance(14)
  await hop(27)
  await right(false)
  await advance(277)
  await hop(34)
  await advance(535)
  await hop(34)
  await advance(590)
  expect(await read(game)).toMatchObject({ leg: 5, mounted: true })
  await right(true)
  await advance(14)
  for (const run of [50, 84]) {
    await hop(16)
    await advance(1)
    await hop(20)
    await advance(run)
  }
  await hop(10)
  await right(false)
  expect(await read(game)).toMatchObject({ won: false, health: 3, leg: 5 })
  await advance(60)
  expect(await read(game)).toMatchObject({ mounted: true, leg: 5 })
  const clock = (await read(game)).clock!
  expect(clock).toBeCloseTo(1)
  expect((await read(game)).won).toBe(false)
  await hop(34)
  await advance(250)
  await right(true)
  await advance(53)
  await hop(10)
  expect(await read(game)).toMatchObject({ won: true, health: 3, leg: 6 })
})

test("Retry starts a new crane tell after a scored loss and another idle loss", async ({ game }) => {
  await start(game, "w3_3_crane_summit")
  const { right, jump } = keys(game)
  const advance = (n: number) => step(game, "Story", n)
  await right(true)
  await advance(36)
  await jump(true)
  await advance(25)
  await jump(false)
  await advance(17)
  await right(false)
  for (const score of [1, 0]) {
    await advance(800)
    expect(await read(game)).toMatchObject({ lost: true, craneDives: score })
    await game.locator("[data-ui=overlay] [data-ui=play]").click()
    await advance(5)
    expect(await read(game)).toMatchObject({ lost: false, health: 3, craneDives: 0, cranePhase: "dive" })
    const elapsed = await game.evaluate(() => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story")
      return (scene as unknown as { crane: { elapsed: number } }).crane.elapsed
    })
    expect(elapsed).toBeCloseTo(5 / 60)
  }
})

test.describe("landscape objectives", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } })
  for (const language of ["en", "de", "zh"]) {
    test(`both instructions fit in ${language}`, async ({ page }) => {
      await page.addInitScript(lang => {
        localStorage.setItem("bunnymeadow.save.0", JSON.stringify({ version: 1, settings: { language: lang } }))
      }, language)
      for (const levelId of ["w3_2_tiger_road", "w3_3_crane_summit"]) {
        await page.goto("./")
        await expect(page.locator("[data-ui=play]")).toBeVisible()
        await start(page, levelId)
        const objective = page.locator("[data-ui=objective]")
        await expect(objective).toBeVisible()
        expect.soft(await objective.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
      }
    })
  }
})
