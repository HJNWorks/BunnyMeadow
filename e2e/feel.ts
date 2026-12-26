import type { Page } from "@playwright/test"
import { expect, type GameWindow, startScene } from "./game"

/** One frame of Mei, read after the step. */
export type Frame = { x: number; y: number; vy: number; floor: boolean; airJumps: number }

type Stepped = {
  player: { x: number; y: number; body: { velocity: { y: number }; blocked: { down: boolean }; touching: { down: boolean } } }
  playerState: { airJumps: number }
}

type Clock = GameWindow & { __bmClock?: number }

export const FRAME_MS = 1000 / 60

/**
 * Stops the game's own loop so a test can step it one 60 Hz frame at a time. Jump feel is
 * a matter of single frames, and CI renders only a few a second.
 */
export async function freeze(page: Page, key: string, data?: object): Promise<void> {
  await startScene(page, key, data)
  await expect
    .poll(() =>
      page.evaluate((name) => {
        const scene = (window as unknown as GameWindow).__bmGame.scene.getScene(name) as unknown as Partial<Stepped>
        return !!scene.player?.body?.blocked.down
      }, key),
    )
    .toBe(true)
  await page.evaluate(() => {
    const win = window as unknown as Clock
    win.__bmGame.loop.stop()
    win.__bmClock = performance.now()
  })
  // Let Mei settle on the pad and drain any key press from before the freeze.
  await step(page, key, 20)
}

export async function step(page: Page, key: string, frames: number): Promise<Frame[]> {
  return page.evaluate(
    ([name, count, ms]) => {
      const win = window as unknown as Clock
      const scene = win.__bmGame.scene.getScene(name as string) as unknown as Stepped
      const out: Frame[] = []
      for (let i = 0; i < (count as number); i += 1) {
        win.__bmClock = (win.__bmClock ?? 0) + (ms as number)
        win.__bmGame.step(win.__bmClock, ms as number)
        const { body } = scene.player
        out.push({
          x: scene.player.x,
          y: scene.player.y,
          vy: body.velocity.y,
          floor: body.blocked.down || body.touching.down,
          airJumps: scene.playerState.airJumps,
        })
      }
      return out
    },
    [key, frames, FRAME_MS] as const,
  )
}

/** Steps until `done` says so, and returns every frame stepped. */
export async function stepUntil(page: Page, key: string, done: (frame: Frame) => boolean, limit = 600): Promise<Frame[]> {
  const all: Frame[] = []
  while (all.length < limit) {
    const [frame] = await step(page, key, 1)
    all.push(frame!)
    if (done(frame!)) {
      return all
    }
  }
  throw new Error(`no end after ${limit} frames`)
}

/** Steps a whole jump: until Mei has left the floor and stands on one again. */
export async function flight(page: Page, key: string): Promise<Frame[]> {
  const up = await stepUntil(page, key, (frame) => !frame.floor)
  return [...up, ...(await stepUntil(page, key, (frame) => frame.floor))]
}

/** How far the jump in `frames` rose above `ground`. */
export function apex(frames: Frame[], ground: number): number {
  return ground - Math.min(...frames.map((frame) => frame.y))
}

/** What drives the game: keys or thumbs. */
export type Hands = {
  jump: (down: boolean) => Promise<void>
  right: (down: boolean) => Promise<void>
}

export function keys(page: Page): Hands {
  const key = (code: string) => (down: boolean) => (down ? page.keyboard.down(code) : page.keyboard.up(code))
  return { jump: key("Space"), right: key("ArrowRight") }
}

export async function thumbs(page: Page): Promise<Hands> {
  const cdp = await page.context().newCDPSession(page)
  const spot = async (selector: string): Promise<{ x: number; y: number }> => {
    const box = (await page.locator(selector).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const at = { jump: await spot("[data-touch=jump]"), right: await spot("[data-side=right]") }
  const down = new Set<keyof typeof at>()
  const set = (name: keyof typeof at) => async (on: boolean) => {
    if (on) {
      down.add(name)
    } else {
      down.delete(name)
    }
    // Lifting one of two thumbs: lift both, then put the other back, before the next frame.
    const points = [...down].map((key) => ({ ...at[key], id: key === "jump" ? 1 : 0 }))
    if (!on) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    }
    if (on || points.length) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points })
      for (const key of down) {
        const button = page.locator(key === "jump" ? "[data-touch=jump]" : "[data-side=right]")
        expect(await button.isVisible()).toBe(true)
        await expect(button).toHaveClass(/is-down/)
      }
    }
  }
  return { jump: set("jump"), right: set("right") }
}

const FULL = { w1_1_soft_paths: 86.667, ch2_outer_1_courtyard: 214.44 } as const

/**
 * The four things a fair jump does, the same for keys and thumbs. Numbers are the game's
 * own: a held jump has to reach what it reached before any of this existed.
 */
export async function feelsFair(page: Page, hands: Hands, log: (line: string) => void): Promise<void> {
  const key = "Story"
  await freeze(page, key, { levelId: "w1_1_soft_paths" })
  const [rest] = await step(page, key, 1)
  const ground = rest!.y

  // A held jump is the old full jump.
  await hands.jump(true)
  const held = await flight(page, key)
  await hands.jump(false)
  expect(apex(held, ground)).toBeCloseTo(FULL.w1_1_soft_paths, 2)
  log(`held jump: apex ${apex(held, ground).toFixed(2)} px in ${held.length} frames`)

  // A tap is a short hop.
  await step(page, key, 10)
  await hands.jump(true)
  const tapStart = await step(page, key, 2)
  await hands.jump(false)
  const tap = [...tapStart, ...(await flight(page, key))]
  expect(apex(tap, ground)).toBeGreaterThan(38)
  expect(apex(tap, ground)).toBeLessThan(50)
  log(`tap hop: apex ${apex(tap, ground).toFixed(2)} px in ${tap.length} frames`)

  // An early press: with the air jump spent, a press four frames above the pad waits for it.
  await step(page, key, 10)
  await hands.jump(true)
  await stepUntil(page, key, (frame) => !frame.floor && frame.vy > -60)
  await hands.jump(false)
  await step(page, key, 1)
  await hands.jump(true)
  const [second] = await step(page, key, 2)
  expect(second!.airJumps).toBe(0)
  await hands.jump(false)
  const fall = await stepUntil(page, key, (frame) => frame.vy > 0 && ground - frame.y < (frame.vy / 60) * 4)
  expect(fall.at(-1)!.floor).toBe(false)
  await hands.jump(true)
  const landing = await stepUntil(page, key, (frame) => frame.floor, 8)
  expect(landing.at(-1)!.vy).toBe(-720)
  const buffered = await flight(page, key)
  await hands.jump(false)
  expect(apex(buffered, ground)).toBeCloseTo(FULL.w1_1_soft_paths, 2)
  log(`early press: ${landing.length} frames before landing, jumped on landing to ${apex(buffered, ground).toFixed(2)} px`)

  // A late press: four frames past the edge is still the ground jump, and the air jump is kept.
  await step(page, key, 10)
  await hands.right(true)
  await stepUntil(page, key, (frame) => !frame.floor)
  const past = await step(page, key, 3)
  expect(past.every((frame) => !frame.floor)).toBe(true)
  await hands.jump(true)
  const [late] = await step(page, key, 1)
  expect(late!.vy).toBe(-720)
  expect(late!.airJumps).toBe(1)
  log(`late press: 4 frames past the edge, ${(late!.y - ground).toFixed(2)} px below it, ground jump at ${late!.vy} with the air jump kept`)
  await hands.jump(false)
  await hands.right(false)
}

/** A held jump on the moon, where gravity is 0.42 of the meadow's. */
export async function fullJumpOnTheMoon(page: Page, hands: Hands, log: (line: string) => void): Promise<void> {
  await freeze(page, "Story", { levelId: "ch2_outer_1_courtyard" })
  const [rest] = await step(page, "Story", 1)
  await hands.jump(true)
  const held = await flight(page, "Story")
  await hands.jump(false)
  expect(apex(held, rest!.y)).toBeCloseTo(FULL.ch2_outer_1_courtyard, 2)
  log(`held jump, low gravity: apex ${apex(held, rest!.y).toFixed(2)} px in ${held.length} frames`)
}

type Retried = { lost: boolean; player: { x: number; y: number; setPosition: (x: number, y: number) => void } }

/**
 * Players mash jump while they fall. That press belongs to the fall: Mei must stand still
 * at the Moon Pool, and the next press after it must jump as usual.
 */
export async function retryIgnoresMash(page: Page, hands: Hands, log: (line: string) => void): Promise<void> {
  const key = "Story"
  await freeze(page, key, { levelId: "w1_1_soft_paths" })
  const [rest] = await step(page, key, 1)
  const lost = (): Promise<boolean> =>
    page.evaluate(() => ((window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Retried).lost)
  await page.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Retried
    scene.player.setPosition(scene.player.x + 300, 1130)
  })
  await step(page, key, 2)
  expect(await lost()).toBe(true)
  // Mash during the fade: down, up, down, and keep it held into the respawn.
  await hands.jump(true)
  await step(page, key, 2)
  await hands.jump(false)
  await step(page, key, 1)
  await hands.jump(true)
  let fade = 3
  while (await lost()) {
    await step(page, key, 1)
    fade += 1
    expect(fade).toBeLessThan(60)
  }
  const after = await step(page, key, 20)
  expect(Math.min(...after.map((frame) => frame.vy))).toBeGreaterThanOrEqual(0)
  expect(after.at(-1)!.floor).toBe(true)
  expect(Math.abs(after.at(-1)!.y - rest!.y)).toBeLessThan(1)
  log(`retry: jump mashed through a ${fade}-frame fade, then held: no upward speed in the 20 frames after, Mei stands on the pad`)
  // A fresh press right after is a full jump.
  await hands.jump(false)
  await step(page, key, 1)
  await hands.jump(true)
  const [fresh] = await step(page, key, 1)
  expect(fresh!.vy).toBe(-720)
  const jump = await flight(page, key)
  await hands.jump(false)
  expect(apex(jump, rest!.y)).toBeCloseTo(FULL.w1_1_soft_paths, 2)
  log(`retry: the next press jumped at ${fresh!.vy}, apex ${apex(jump, rest!.y).toFixed(2)} px`)
}
