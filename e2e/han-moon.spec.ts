import type { Page } from "@playwright/test"
import { expect, type GameWindow, startScene, test } from "./game"

// Story internals the test drives. Private in TypeScript, plain fields at runtime.
type Story = {
  han: { settled: boolean; moonReady: boolean; beginSettle: () => void } | null
  moonPhase: string
  won: boolean
  lost: boolean
  player: { x: number; y: number; setPosition: (x: number, y: number) => void; setVelocity: (x: number, y: number) => void }
  exitZone: { body: { enable: boolean } }
}

const story = (page: Page, read: string) =>
  page.evaluate((code) => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    return new Function("s", `return ${code}`)(s)
  }, read)

const act = (page: Page, code: string) =>
  page.evaluate((body) => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    new Function("s", body)(s)
  }, code)

const cleared = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("bunnymeadow.save.0") ?? "{}").progress?.story?.cleared ?? [])

async function settleHan(page: Page, editor?: object): Promise<void> {
  await startScene(page, "Story", { levelId: "moon_guanghan", editor })
  await page.waitForTimeout(800)
  // Into the court, which starts the fight, then end it.
  await act(page, "s.player.setPosition(7480, 900); s.player.setVelocity(0, 0)")
  await expect.poll(() => story(page, "!!s.han"), { timeout: 15_000 }).toBe(true)
  await act(page, "s.han.beginSettle()")
}

// Han's settle animation runs on game time. CI renders a few frames a second, so it takes
// far longer there than on a GPU.
const until = { timeout: 90_000 }
test.setTimeout(240_000)

for (const reduced of [false, true]) {
  test(`Guanghan ends on Han's moon${reduced ? " with reduced motion" : ""}`, async ({ game }) => {
    if (reduced) {
      await game.evaluate(() => {
        localStorage.setItem("bunnymeadow.save.0", JSON.stringify({ version: 1, settings: { accessibility: { reducedMotion: true } } }))
      })
      await game.reload()
      await expect(game.locator("[data-ui=play]")).toBeVisible({ timeout: 30_000 })
    }
    await settleHan(game)

    // The gift beat plays once the moon has come to rest. The burrow is gone.
    await expect(game.locator("[data-ui=epilogue]")).toBeVisible(until)
    expect(await story(game, "s.han.moonReady")).toBe(true)
    expect(await story(game, "s.exitZone.body.enable")).toBe(false)
    for (let card = 0; card < 4; card += 1) {
      await game.locator("[data-ui=epilogueContinue]").click()
    }
    await expect(game.locator("[data-ui=epilogue]")).toBeHidden()
    await expect(game.locator("[data-ui=objective]")).toHaveText("Jump onto Han's moon.")
    expect(await cleared(game)).not.toContain("moon_guanghan")

    // A fall does not wake Han again.
    await act(game, "s.player.setPosition(s.player.x, 1150)")
    // Han is settled, so this is a slip on the path: back at once, no Retry card.
    await expect.poll(() => story(game, "!s.lost && s.player.y < 1100"), until).toBe(true)
    await expect(game.locator("[data-ui=overlay]")).toBeHidden()
    expect(await story(game, "s.han.settled && s.moonPhase === 'jump'")).toBe(true)
    expect(await story(game, "s.player.x > 6400")).toBe(true)

    // Onto the moon: the station clears and Chapter 2 opens.
    await act(game, "s.player.setPosition(8300, 440); s.player.setVelocity(0, 0)")
    await expect.poll(() => story(game, "s.won"), until).toBe(true)
    await expect(game.locator("[data-ui=message]")).toHaveText("Mei lands on Han's moon. The lunar country opens.")
    await expect.poll(() => cleared(game), until).toContain("moon_guanghan")
  })
}

test("map editor play does not save the moon finish", async ({ game }) => {
  await settleHan(game, { mode: "play" })
  await expect(game.locator("[data-ui=epilogue]")).toBeVisible(until)
  for (let card = 0; card < 4; card += 1) {
    await game.locator("[data-ui=epilogueContinue]").click()
  }
  await act(game, "s.player.setPosition(8300, 440); s.player.setVelocity(0, 0)")
  await expect.poll(() => story(game, "s.won"), until).toBe(true)
  expect(await cleared(game)).not.toContain("moon_guanghan")
})
