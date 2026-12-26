import type { Page } from "@playwright/test"
import { FRAME_MS, freeze, keys, step } from "./feel"
import { expect, type GameWindow, test } from "./game"

type View = { zoom: number; y: number; above: number; below: number; left: number; right: number; leadY: number; offset: [number, number] }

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
        zoom: scene.cameras.main.zoom,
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

// Phaser renders every stepped frame. Software rendering on CI can take nearly a minute
// for just 150 frames, so allow longer here without changing the simulated time.
test.beforeEach(() => {
  test.slow()
})

// The Cassia shaft runs from -820 to 1080. Measure only after the view has cleared both ends.
for (const [motion, y, speed, frames] of [
  ["hover", 200, 0, 210],
  ["climb", 700, -200, 240],
  ["fall", -500, 350, 150],
] as const) {
  test(`visible world around Mei during a steady ${motion} in Cassia`, async ({ game }) => {
    await freeze(game, "Story", { levelId: "ch2_cassia_1_grove" })
    const view = await carry(game, speed, frames, { x: 960, y })
    console.log(`[camera] ${motion} at ${speed} px/s for ${frames / 60} s: ${px(view)} (lead ${view.leadY.toFixed(0)})`)
    expect(view.y).toBeCloseTo(y + speed * frames / 60, 0)
    expect(view.y - view.above).toBeGreaterThan(-820)
    expect(view.y + view.below).toBeLessThan(1080)
    expect(view.above + view.below).toBeCloseTo(1080, 0)
    expect(view.left).toBeCloseTo(960, 0)
    expect(view.right).toBeCloseTo(960, 0)
    expect(view.zoom).toBe(1)
    if (motion === "hover") {
      // The dead zone allows 30 px either side of centre.
      expect(Math.abs(view.above - 540)).toBeLessThanOrEqual(31)
      expect(Math.abs(view.leadY)).toBeLessThan(1)
    } else if (motion === "climb") {
      expect(view.leadY).toBeGreaterThan(80)
      expect(view.above).toBeGreaterThan(560)
    } else {
      expect(view.leadY).toBeLessThan(-120)
      expect(view.below).toBeGreaterThan(560)
    }
  })
}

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
