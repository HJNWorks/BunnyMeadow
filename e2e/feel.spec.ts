import type Phaser from "phaser"
import { feelsFair, freeze, step, fullJumpOnTheMoon, keys, retryIgnoresMash } from "./feel"
import { expect, type GameWindow, test } from "./game"

const log = (line: string): void => console.log(`[keys] ${line}`)

test("jumps feel fair on the keyboard", async ({ game }) => {
  await feelsFair(game, keys(game), log)
})

test("a held jump is still the full jump in low gravity", async ({ game }) => {
  await fullJumpOnTheMoon(game, keys(game), log)
})

test("a jump mashed during the retry fade does not fire at the Moon Pool", async ({ game }) => {
  await retryIgnoresMash(game, keys(game), log)
})

type LaunchScene = {
  playerState: { jumpRise: number }
  player: Phaser.Physics.Arcade.Sprite
  enemies: Phaser.Physics.Arcade.Group
  onMoverHit: (hit: { kind: "pestle" | "roller"; fromX: number; halfWidth: number }) => void
}

for (const [source, speed] of [
  ["pestle", -340],
  ["roller", -260],
  ["goat", -240],
  ["boar", -160],
  ["safe bounce", -260],
] as const) {
  test(`releasing jump leaves the ${source} launch intact`, async ({ game }) => {
    await freeze(game, "Story", { levelId: "w2_1_green_corridor" })
    const hands = keys(game)
    await hands.jump(true)
    await step(game, "Story", 5)
    const rise = await game.evaluate((kind) => {
      const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as LaunchScene
      const { player } = scene
      const before = scene.playerState.jumpRise
      if (kind === "pestle" || kind === "roller") {
        scene.onMoverHit({ kind, fromX: player.x - 60, halfWidth: 20 })
      } else {
        const id = kind === "safe bounce" ? "boar" : kind
        const enemy = scene.enemies.getChildren().find((e) => e.active && e.getData("id") === id) as Phaser.Physics.Arcade.Sprite
        if (kind === "boar") enemy.setData("contactDamage", 2) // Charging boar.
        player.setPosition(enemy.x + 4, enemy.y)
        if (kind === "safe bounce") {
          player.body!.reset(enemy.x, enemy.y)
          player.y += enemy.body!.center.y - player.body!.bottom
          player.setVelocityY(100)
        }
      }
      return before
    }, source)
    expect(rise).toBeGreaterThan(0.06)
    if (source !== "pestle" && source !== "roller") {
      const [hit] = await step(game, "Story", 1)
      expect(hit!.vy).toBe(speed)
      // Move clear so another collision cannot mask a cut on release.
      await game.evaluate(() => {
        const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as LaunchScene
        scene.player.setPosition(scene.player.x, scene.player.y - 150)
      })
    }
    await hands.jump(false)
    const [next] = await step(game, "Story", 1)
    expect(next!.vy).toBeCloseTo(speed + 2800 / 60, 3)
    log(`${source}: ${speed} then ${next!.vy.toFixed(2)} after release`)
  })
}

test("releasing jump as a Still Silver wave hits keeps its full push", async ({ game }) => {
  await freeze(game, "Story", { levelId: "ch2_silver_3_one_pool" })
  const hands = keys(game)
  await hands.jump(true)
  await step(game, "Story", 6)
  await hands.jump(false)
  await game.evaluate(() => {
    const scene = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
      player: { x: number; y: number }
      stillFight: { castTsunami: (source: { sprite: { x: number; y: number } }) => void }
    }
    // Place the wave so its leading edge meets Mei on the release frame.
    scene.stillFight.castTsunami({ sprite: { x: scene.player.x + 45, y: scene.player.y - 20 } })
  })
  const [hit] = await step(game, "Story", 1)
  expect(hit!.vy).toBe(-80)
})
