import { readdirSync } from "node:fs"
import { expect, type GameWindow, startScene, test } from "./game"

const stations = ["w0", "w1", "w2", "w3", "w4", "moon", "ch2", "ch3"].flatMap((dir) =>
  readdirSync(`src/data/story/${dir}`).map((file) => file.replace(".json", "")),
)

test("finds every station", () => {
  expect(stations).toHaveLength(46)
})

for (const key of [
  "ModeSelect", "Settings", "Customize", "Achievements", "AssetWorkshop",
  "WorldMap", "TaskSelect", "Meadow", "BunnyJump", "Endless",
]) {
  test(`opens ${key}`, async ({ game }) => {
    await startScene(game, key)
    await game.waitForTimeout(600)
  })
}

for (const levelId of stations) {
  test(`runs ${levelId}`, async ({ game }) => {
    await startScene(game, "Story", { levelId })
    await game.waitForTimeout(1500)
    const state = await game.evaluate(() => {
      const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
        levelId: string
        lost: boolean
        player: { x: number; y: number; body: { blocked: { down: boolean } } }
      }
      return { id: story.levelId, lost: story.lost, x: story.player.x, y: story.player.y }
    })
    expect(state.id).toBe(levelId)
    expect(state.lost).toBe(false)
    expect(Number.isFinite(state.x) && Number.isFinite(state.y)).toBe(true)
  })
}
