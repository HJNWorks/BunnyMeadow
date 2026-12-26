import type Phaser from "phaser"
import { freeze, step } from "./feel"
import { expect, test, type GameWindow } from "./game"

// Real 60 Hz runs to the first warning. Only the ford starts partway along
// the route, on the last stretch of stone before the crab's island.
const encounters = [
  { levelId: "ch3_shore_2_mirror", kind: "mirror_mote", run: 18, jump: 31, coast: 13 },
  { levelId: "ch3_water_1_ford", kind: "ford_crab", run: 18 },
  { levelId: "ch3_ridges_3_cloud", kind: "copper_sentry", run: 14 },
  { levelId: "ch3_peach_2_green", kind: "azure_bird", run: 19 },
  { levelId: "ch3_grotto_1_mouths", kind: "jade_mite", run: 18, jump: 30, coast: 24 },
]

type Story = {
  player: Phaser.Physics.Arcade.Sprite
  enemies: Phaser.Physics.Arcade.Group
  projectiles: Phaser.Physics.Arcade.Group
  health: number
}

for (const { levelId, kind, run, jump, coast } of encounters) {
  test(`${kind} signals before striking on the route`, async ({ game }) => {
    await freeze(game, "Story", { levelId })
    const advance = async (frames: number, jumping = false) => {
      if (jumping) await game.keyboard.down("Space")
      await step(game, "Story", frames)
      if (jumping) await game.keyboard.up("Space")
    }
    const read = () => game.evaluate(() => {
      const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      const first = story.enemies.getChildren()[0] as Phaser.Physics.Arcade.Sprite
      const field = first.getData("field")
      return {
        phase: field?.phase, marked: field?.cue.commandBuffer.length > 0,
        aim: field?.aim, x: first.x, y: first.y, playerX: story.player.x,
        health: story.health, shots: story.projectiles.getLength(), damage: first.getData("contactDamage"),
      }
    })
    if (kind === "ford_crab") {
      await game.evaluate(() => {
        const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
        story.player.body!.reset(975, 810)
      })
      await advance(8)
    }
    const spawn = await read()
    await game.keyboard.down("ArrowRight")
    await advance(run)
    if (jump && coast) {
      await advance(jump, true)
      await advance(coast)
    }
    const cue = await read()
    expect(cue).toMatchObject({ phase: "warning", marked: true, shots: 0, damage: 0, health: spawn.health })
    if (kind === "mirror_mote") {
      await game.keyboard.up("ArrowRight")
      await advance(40)
      expect((await read()).health).toBe(spawn.health - 1)
      await advance(20)
      expect(await read()).toMatchObject({ phase: "rest", shots: 0, aim: cue.aim })
    } else if (kind === "ford_crab") {
      await advance(8)
      await advance(32, true)
      await advance(20)
      const landed = await read()
      expect(landed.playerX).toBeGreaterThan(cue.x)
      expect(landed).toMatchObject({ phase: "rest", damage: 0, health: spawn.health })
      expect(Math.abs(landed.x - cue.x)).toBeLessThan(4)
    } else if (kind === "copper_sentry") {
      await game.keyboard.up("ArrowRight")
      await advance(45)
      expect(await read()).toMatchObject({ phase: "idle", shots: 0 })
      await game.keyboard.down("ArrowRight")
      await advance(32, true)
      await advance(10)
      expect(await read()).toMatchObject({ phase: "active", shots: 1 })
    } else if (kind === "azure_bird") {
      await advance(27, true)
      await advance(4)
      await advance(25, true)
      const pass = await read()
      expect(pass).toMatchObject({ phase: "active", damage: 1, y: cue.y, health: spawn.health })
      expect(pass.x).toBeLessThan(pass.playerX)
    } else {
      await game.keyboard.down("r")
      await advance(13)
      await game.keyboard.up("r")
      await advance(30)
      const pass = await read()
      expect(pass.playerX).toBeGreaterThan(cue.x + 98)
      expect(pass).toMatchObject({ health: spawn.health, shots: 0 })
    }
  })
}

test("Stone Ford keeps an accepted short stomp safe through separation", async ({ game }) => {
  await freeze(game, "Story", { levelId: "ch3_water_1_ford" })
  // Keep the real physics and inputs, skip drawing the long approach in software.
  await game.evaluate(() => {
    const { renderer } = (window as unknown as GameWindow).__bmGame
    renderer.render = () => {}
  })
  await game.keyboard.down("ArrowRight")
  for (const [run, jump] of [[36, 24], [19, 24], [14, 34], [74, 9]]) {
    await step(game, "Story", run)
    await game.keyboard.down("Space")
    await step(game, "Story", jump)
    await game.keyboard.up("Space")
  }
  const frames = await step(game, "Story", 17)
  expect(frames[15].vy).toBe(-260)
  expect(frames[16].vy).toBeLessThan(0)
  expect(await game.evaluate(() => {
    const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    return story.health
  })).toBe(3)

  // Separate while the same snap is active, then come back from the side.
  const place = (offset: number) => game.evaluate(dx => {
    const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    const crab = story.enemies.getChildren()[0] as Phaser.Physics.Arcade.Sprite
    story.player.body!.reset(crab.x + dx, crab.y)
  }, offset)
  await place(160)
  await step(game, "Story", 1)
  await place(0)
  await step(game, "Story", 1)
  expect(await game.evaluate(() => {
    const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    return story.health
  })).toBe(2)
})

test("Sentry Ledges gives the German pool hint on activation", async ({ game }) => {
  await game.evaluate(() => {
    localStorage.setItem("bunnymeadow.save.0", JSON.stringify({ version: 1, settings: { language: "de" } }))
  })
  await game.reload()
  await expect(game.locator("[data-ui=play]")).toBeVisible()
  await freeze(game, "Story", { levelId: "ch3_ridges_2_sentries" })
  await game.evaluate(() => {
    const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
    ;(window as unknown as GameWindow).__bmGame.renderer.render = () => {}
    story.player.body!.reset(1810, 282)
  })
  await step(game, "Story", 110)
  await expect(game.locator("[data-ui=tickerText]")).toContainText("ausweichen")
  await expect(game.locator("[data-ui=objective]")).toContainText("loslassen")
})
