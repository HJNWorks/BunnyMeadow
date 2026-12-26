import type Phaser from "phaser"
import type { Page } from "@playwright/test"
import { expect, type GameWindow, startScene, test } from "./game"

type Row = { size: string; sprite: Phaser.Physics.Arcade.Sprite; windup: number }
type Story = {
  levelId: string
  player: Phaser.Physics.Arcade.Sprite
  playerState: { dashTime: number; dashCooldown: number }
  platforms: Phaser.Physics.Arcade.StaticGroup
  enemies: Phaser.Physics.Arcade.Group
  breaks: { hurt: (pad: Phaser.GameObjects.GameObject, amount: number, source: string) => void }
  checkpoint: { x: number }
  health: number
  lost: boolean
  won: boolean
  stillFight: {
    hearts: number
    warmth: number
    bodies: Row[]
    streams: unknown[]
    tsunamis: unknown[]
    aspectCount: number
    portalReady: boolean
    castStream: (row: Row) => void
    castTsunami: (row: Row) => void
    tryDashHit: (time: number) => string
    hitCd: number
  }
}

const levelId = "ch2_silver_3_one_pool"

// Exercise every physics frame without waiting on the software renderer. The
// landscape tests below still render the stations and measure the actual HUD.
async function advance(page: Page, frames: number): Promise<void> {
  await page.evaluate(count => {
    const win = window as unknown as GameWindow & { __bmClock: number }
    for (let i = 0; i < count; i++) {
      win.__bmClock += 1000 / 60
      win.__bmGame.headlessStep(win.__bmClock, 1000 / 60)
    }
  }, frames)
}

async function startOnBank(page: Page, id: string): Promise<void> {
  await startScene(page, "Story", { levelId: id })
  await page.evaluate(() => {
    const win = window as unknown as GameWindow & { __bmClock: number }
    win.__bmGame.loop.stop()
    win.__bmClock = performance.now()
  })
  await advance(page, 40)
  expect(await page.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    return scene.player.body!.blocked.down
  })).toBe(true)
}

for (const [station, pool, skin, top, fish] of [
  ["ch2_silver_1_basin", 2008, 2229, 864, 2544],
  ["ch2_silver_2_steps", 1605, 1812, 773, 1950],
] as const) {
  test(`${station}: a paused crossing breaks, the carp breaches and the bank stays safe`, async ({ game }) => {
    await startOnBank(game, station)
    await game.evaluate((x) => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      scene.player.setPosition(x, 790)
    }, pool)
    await advance(game, 28)
    const saved = await game.evaluate(([x, y]) => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      scene.player.setPosition(x, y - 10)
      return scene.checkpoint.x
    }, [skin, top])
    expect(saved).toBe(pool)
    await advance(game, 56)
    const broken = await game.evaluate((x) => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      return scene.platforms.getChildren().some(pad => pad.body!.center.x === x && !pad.body!.enable)
    }, skin)
    expect(broken).toBe(true)
    const result = await game.evaluate((x) => {
      const win = window as unknown as GameWindow & { __bmClock: number }
      const scene = win.__bmGame.scene.getScene("Story") as unknown as Story
      const carp = scene.enemies.getChildren().find(e => e.getData("id") === "silver_carp" && Math.abs(e.body!.center.x - x) < 48)!
      let crest = Infinity
      for (let frame = 0; frame < 230; frame++) {
        win.__bmClock += 1000 / 60
        win.__bmGame.headlessStep(win.__bmClock, 1000 / 60)
        crest = Math.min(crest, carp.body!.center.y)
      }
      return { crest, x: scene.player.x, grounded: scene.player.body!.blocked.down, lost: scene.lost }
    }, fish)
    expect(result.crest).toBeLessThan(top)
    expect(result).toMatchObject({ x: pool, grounded: true, lost: false })
  })
}

test("Still Silver: Retry keeps only the first split and a fresh visit starts whole", async ({ game }) => {
  await startOnBank(game, levelId)
  const retry = async () => {
    await game.evaluate(() => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      scene.player.setPosition(80, 1130)
    })
    await advance(game, 2)
    await game.locator("[data-ui=overlay] [data-ui=play]").click()
    await advance(game, 32)
    return game.evaluate(() => {
      const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      const z = s.stillFight
      return {
        hearts: z.hearts, bodies: z.bodies.map(r => r.size), aspects: z.aspectCount,
        health: s.health, warmth: z.warmth, attacks: z.streams.length + z.tsunamis.length,
        dash: s.playerState.dashTime + s.playerState.dashCooldown,
        grounded: s.player.body!.blocked.down, portal: z.portalReady,
        broken: s.platforms.getChildren().some(pad => !pad.body!.enable),
      }
    })
  }
  expect(await retry()).toMatchObject({ hearts: 13, bodies: ["full"], grounded: true })
  for (const later of [false, true]) {
    const aspects = await game.evaluate((later) => {
      const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      const z = s.stillFight
      // Stage contact, including a later death with an aspect already earned.
      z.warmth = 5
      // Separate drifting quarters so the staged dash hits exactly one.
      z.bodies.forEach((row, i) => row.sprite.setX(500 + i * 240))
      for (const size of later ? ["quarter", "eighth"] : ["full"]) {
        const row = z.bodies.find(r => r.size === size)!
        s.player.setPosition(row.sprite.x, row.sprite.y)
        z.hitCd = 0
        z.tryDashHit(0.1)
      }
      const pad = s.platforms.getChildren().find(p => p.getData("asset") === "skin")!
      s.breaks.hurt(pad, 2, "still")
      z.castStream(z.bodies[0]!)
      z.castTsunami(z.bodies[0]!)
      s.playerState.dashCooldown = 1
      return z.aspectCount
    }, later)
    expect(aspects).toBe(later ? 1 : 0)
    expect(await retry()).toEqual({
      hearts: 12, bodies: Array(4).fill("quarter"), health: 3, warmth: 0,
      aspects: 0, attacks: 0, dash: 0, grounded: true, broken: false, portal: false,
    })
    await advance(game, 75)
    expect(await game.evaluate(() => {
      const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      return s.stillFight.bodies.some(r => r.windup > 0) && !s.stillFight.streams.length
    })).toBe(true)
  }
  await game.evaluate((id) => {
    const win = window as unknown as GameWindow
    win.__bmGame.scene.getScene("Story").scene.restart({ levelId: id })
  }, levelId)
  await advance(game, 32)
  expect(await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    return s.stillFight.hearts
  })).toBe(13)
})

test("Still Silver: all eight aspects must gather before the portal can finish the station", async ({ game }) => {
  await startOnBank(game, levelId)
  const result = await game.evaluate(() => {
    const win = window as unknown as GameWindow & { __bmClock: number }
    const s = win.__bmGame.scene.getScene("Story") as unknown as Story
    const z = s.stillFight
    s.player.setPosition(700, 800)
    win.__bmGame.headlessStep(win.__bmClock += 1000 / 60, 1000 / 60)
    const bypass = s.won
    z.warmth = 5
    for (let i = 0; i < 13 && z.bodies.length; i++) {
      const row = z.bodies[0]!
      s.player.setPosition(row.sprite.x, row.sprite.y)
      z.hitCd = 0
      z.tryDashHit(0.1)
    }
    const before = { aspects: z.aspectCount, portal: z.portalReady }
    s.player.setPosition(80, 800)
    for (let i = 0; i < 155; i++) win.__bmGame.headlessStep(win.__bmClock += 1000 / 60, 1000 / 60)
    const after = { aspects: z.aspectCount, portal: z.portalReady, won: s.won }
    s.player.setPosition(700, 800)
    win.__bmGame.headlessStep(win.__bmClock += 1000 / 60, 1000 / 60)
    return { bypass, before, after, won: s.won }
  })
  expect(result).toEqual({
    bypass: false, before: { aspects: 8, portal: false },
    after: { aspects: 0, portal: true, won: false }, won: true,
  })
})

test.describe("Far Silver landscape hints", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } })
  for (const language of ["en", "de", "zh"]) {
    test(`all three objectives fit in ${language}`, async ({ page }) => {
      await page.addInitScript(lang => {
        localStorage.setItem("bunnymeadow.save.0", JSON.stringify({ version: 1, settings: { language: lang } }))
      }, language)
      await page.goto("./")
      await expect(page.locator("[data-ui=play]")).toBeVisible()
      for (const id of ["ch2_silver_1_basin", "ch2_silver_2_steps", levelId]) {
        await startScene(page, "Story", { levelId: id })
        await page.waitForFunction(id => {
          const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
          return s.levelId === id && s.player.body?.blocked.down
        }, id)
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        const objective = page.locator("[data-ui=objective]")
        await expect(objective).toBeVisible()
        expect(await objective.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
      }
    })
  }
})
