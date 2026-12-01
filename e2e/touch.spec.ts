import { devices, type CDPSession, type Page } from "@playwright/test"
import { expect, type GameWindow, startScene, test } from "./game"

const { viewport: _viewport, ...phone } = devices["Pixel 7 landscape"]
test.use({ ...phone, viewport: { width: 844, height: 390 } })

type Point = { x: number; y: number }

async function finger(page: Page): Promise<{ down: (...at: Point[]) => Promise<void>; move: (...at: Point[]) => Promise<void>; up: () => Promise<void>; cancel: () => Promise<void> }> {
  const cdp: CDPSession = await page.context().newCDPSession(page)
  const send = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", at: Point[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map((p, id) => ({ ...p, id })) })
  return {
    down: async (...at) => void (await send("touchStart", at)),
    move: async (...at) => void (await send("touchMove", at)),
    up: async () => void (await send("touchEnd", [])),
    cancel: async () => void (await send("touchCancel", [])),
  }
}

async function at(page: Page, selector: string): Promise<Point> {
  const box = (await page.locator(selector).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

const player = (page: Page, key: string): Promise<{ x: number; y: number; vx: number }> =>
  page.evaluate((name) => {
    const { player: mei } = (window as unknown as GameWindow).__bmGame.scene.getScene(name) as unknown as {
      player: { x: number; y: number; body: { velocity: { x: number } } }
    }
    return { x: mei.x, y: mei.y, vx: mei.body.velocity.x }
  }, key)

for (const [key, data] of [["Story", { levelId: "w1_1_soft_paths" }], ["Endless", { autoStart: true }]] as const) {
  test(`${key} plays by touch`, async ({ game }) => {
    await startScene(game, key, data)
    await expect(game.locator("[data-touch=jump]")).toBeVisible()
    await game.waitForTimeout(800)
    const hand = await finger(game)
    const right = await at(game, "[data-side=right]")
    const left = await at(game, "[data-side=left]")

    const start = await player(game, key)
    await hand.down(right)
    await game.waitForTimeout(300)
    const ran = await player(game, key)
    expect(ran.x - start.x).toBeGreaterThan(40)

    await hand.move(left)
    await game.waitForTimeout(150)
    expect((await player(game, key)).vx).toBeLessThan(0)
    await hand.up()
    await game.waitForTimeout(150)
    expect((await player(game, key)).vx).toBe(0)

    const ground = (await player(game, key)).y
    await hand.down(await at(game, "[data-touch=jump]"))
    await expect.poll(async () => ground - (await player(game, key)).y).toBeGreaterThan(30)
    await hand.up()
    await game.waitForTimeout(700)

    const before = (await player(game, key)).x
    await hand.down(await at(game, "[data-touch=dash]"))
    await game.waitForTimeout(250)
    await hand.up()
    expect(Math.abs((await player(game, key)).x - before)).toBeGreaterThan(40)
  })
}

test("run and jump with two thumbs", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(800)
  const hand = await finger(game)
  const right = await at(game, "[data-side=right]")
  const jump = await at(game, "[data-touch=jump]")
  const start = await player(game, "Story")
  await hand.down(right)
  await hand.down(right, jump)
  await game.waitForTimeout(150)
  const now = await player(game, "Story")
  expect(start.y - now.y).toBeGreaterThan(30)
  expect(now.vx).toBeGreaterThan(200)
  await hand.up()
})

test("lets go when the touch is cancelled, the tab is left, or the game pauses", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(800)
  const hand = await finger(game)
  const right = await at(game, "[data-side=right]")
  for (const interrupt of [
    () => hand.cancel(),
    () => game.evaluate(() => void window.dispatchEvent(new Event("blur"))),
  ]) {
    await hand.down(right)
    await game.waitForTimeout(120)
    expect((await player(game, "Story")).vx).toBeGreaterThan(200)
    await interrupt()
    await game.waitForTimeout(150)
    expect((await player(game, "Story")).vx).toBe(0)
    await hand.up().catch(() => {})
  }
  await hand.down(right)
  await game.waitForTimeout(120)
  await game.locator("[data-ui=pauseBtn]").dispatchEvent("click")
  await expect(game.locator(".bm-touch")).toBeHidden()
  await hand.up()
  await game.locator("[data-ui=resume]").tap()
  await expect(game.locator(".bm-touch")).toBeVisible()
  await game.waitForTimeout(150)
  expect((await player(game, "Story")).vx).toBe(0)
})

test("Bunny Jump steers by touch and has no jump button", async ({ game }) => {
  await startScene(game, "BunnyJump")
  await expect(game.locator("[data-touch=dash]")).toBeVisible()
  await expect(game.locator("[data-touch=jump]")).toHaveCount(0)
  const hand = await finger(game)
  const start = await player(game, "BunnyJump")
  await hand.down(await at(game, "[data-side=right]"))
  await game.waitForTimeout(350)
  await hand.up()
  expect((await player(game, "BunnyJump")).x - start.x).toBeGreaterThan(40)
})

test("gives the playfield the screen height and keeps it clear of buttons", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(600)
  const canvas = (await game.locator("canvas").first().boundingBox())!
  expect(canvas.height).toBeGreaterThan(340)
  for (const selector of ["[data-side=left]", "[data-side=right]", "[data-touch=jump]", "[data-touch=dash]"]) {
    const box = (await game.locator(selector).boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(56)
  }
  await expect(game.locator("[data-ui=pauseBtn]")).toBeInViewport({ ratio: 1 })
  await expect(game.locator("[data-ui=back]")).toBeInViewport({ ratio: 1 })
})

test("asks for landscape and pauses meanwhile", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await expect(game.locator(".bm-touch")).toBeVisible()
  await game.setViewportSize({ width: 390, height: 844 })
  await expect(game.locator(".bm-touch-turn")).toBeVisible()
  await expect(game.locator(".bm-touch")).toBeHidden()
  await game.setViewportSize({ width: 844, height: 390 })
  await expect(game.locator(".bm-touch-turn")).toBeHidden()
  await expect(game.locator("[data-ui=pausePanel]")).toBeVisible()
})

test.describe("with a mouse", () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } })
  test("shows no buttons", async ({ game }) => {
    await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
    await game.waitForTimeout(500)
    await expect(game.locator(".bm-touch")).toBeHidden()
  })
})
