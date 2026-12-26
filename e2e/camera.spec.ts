import type { Page } from "@playwright/test"
import { FRAME_MS, freeze, keys, step } from "./feel"
import { expect, type GameWindow, test } from "./game"

type View = { y: number; above: number; below: number; left: number; right: number; leadY: number; offset: [number, number] }

type Scene = {
  invincible: boolean
  camLead: { y: number }
  player: {
    x: number
    y: number
    setPosition: (x: number, y: number) => void
    setVelocity: (x: number, y: number) => void
    body: { setAllowGravity: (on: boolean) => void; velocity: { y: number }; checkCollision: { none: boolean } }
  }
  cameras: { main: { zoom: number; followOffset: { x: number; y: number }; worldView: { x: number; y: number; right: number; bottom: number } } }
}

type Clock = GameWindow & { __bmClock?: number }

/**
 * Carries Mei at a steady speed for some frames, through pads and creatures and free of gravity, and
 * says how much of the world the screen then shows on each side of her.
 */
function carry(page: Page, vy: number, frames: number, from?: { x: number; y: number }): Promise<View> {
  return page.evaluate(
    ([speed, count, start, ms]) => {
      const win = window as unknown as Clock
      const scene = win.__bmGame.scene.getScene("Story") as unknown as Scene
      scene.invincible = true
      scene.player.body.setAllowGravity(false)
      scene.player.body.checkCollision.none = true
      if (start) {
        const at = start as { x: number; y: number }
        scene.player.setPosition(at.x, at.y)
      }
      for (let i = 0; i < (count as number); i += 1) {
        scene.player.setVelocity(0, speed as number)
        win.__bmClock = (win.__bmClock ?? 0) + (ms as number)
        win.__bmGame.step(win.__bmClock, ms as number)
      }
      const view = scene.cameras.main.worldView
      const { x, y } = scene.player
      return {
        y,
        above: y - view.y,
        below: view.bottom - y,
        left: x - view.x,
        right: view.right - x,
        leadY: scene.camLead.y,
        offset: [scene.cameras.main.followOffset.x, scene.cameras.main.followOffset.y] as [number, number],
      }
    },
    [vy, frames, from ?? null, FRAME_MS] as const,
  )
}

const px = (view: View): string => `${view.above.toFixed(0)} px above, ${view.below.toFixed(0)} px below`

// The Cassia shaft is 1900 px tall (y -820 to 1080): each run ends with the view clear of both ends.
// Standing still, the view is centred: 540 px either side of Mei, give or take the 30 px dead zone.
test("on a climb the screen shows more above Mei, on a long fall more below", async ({ game }) => {
  await freeze(game, "Story", { levelId: "ch2_cassia_1_grove" })
  const half = 540
  const COLUMN = 960

  const hover = await carry(game, 0, 150, { x: COLUMN, y: 200 })
  expect(Math.abs(hover.above - half)).toBeLessThanOrEqual(31)
  expect(Math.abs(hover.leadY)).toBeLessThan(1)

  // 200 px/s up for 4 s, from y 700 to -100.
  await carry(game, 0, 150, { x: COLUMN, y: 700 })
  const climb = await carry(game, -200, 240)
  expect(climb.y).toBeCloseTo(-100, 0)
  expect(climb.y - climb.above).toBeGreaterThan(-820)
  expect(climb.leadY).toBeGreaterThan(80)
  expect(climb.above).toBeGreaterThan(half + 20)
  expect(climb.above + climb.below).toBeCloseTo(1080, 0)

  // 350 px/s down for 2.5 s, from y -500 to 375.
  await carry(game, 0, 150, { x: COLUMN, y: -500 })
  const drop = await carry(game, 350, 150)
  expect(drop.y).toBeCloseTo(375, 0)
  expect(drop.y + drop.below).toBeLessThan(1080)
  expect(drop.leadY).toBeLessThan(-120)
  expect(drop.below).toBeGreaterThan(half + 20)
  expect(drop.above + drop.below).toBeCloseTo(1080, 0)

  // Straight up and down: nothing moves sideways, and the whole screen is still shown.
  expect(climb.left).toBeCloseTo(hover.left, 0)
  expect(drop.left).toBeCloseTo(hover.left, 0)
  expect(await game.evaluate(() => ((window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Scene).cameras.main.zoom)).toBe(1)

  console.log(`[camera] standing: ${px(hover)}`)
  console.log(`[camera] climb at 200 px/s for 4 s: ${px(climb)} (lead ${climb.leadY.toFixed(0)})`)
  console.log(`[camera] fall at 350 px/s for 2.5 s: ${px(drop)} (lead ${drop.leadY.toFixed(0)})`)
})

test("a boss court keeps the view centred on Mei", async ({ game }) => {
  await freeze(game, "Story", { levelId: "w3_3_crane_summit" })
  const hands = keys(game)
  await hands.right(true)
  await step(game, "Story", 90)
  await hands.right(false)
  const climb = await carry(game, -200, 120)
  expect(Math.abs(climb.offset[0])).toBe(0)
  expect(Math.abs(climb.offset[1])).toBe(0)
  expect(Math.abs(climb.leadY)).toBeLessThan(1)
})
