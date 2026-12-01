import { feltGravity, LOW_GRAVITY, MEI_BODY } from "../src/modes/story/shared/jumpModel"
import { expect, type GameWindow, startScene, test } from "./game"

type Story = {
  player: { x: number; y: number; body: { x: number; y: number; width: number; height: number; gravity: { y: number } } }
  physics: { world: { gravity: { y: number } } }
}

// The reach check is only as good as these numbers.
for (const [levelId, scale] of [["w1_1_soft_paths", 1], ["ch2_outer_1_courtyard", LOW_GRAVITY]] as const) {
  test(`reach check uses the real physics of ${levelId}`, async ({ game }) => {
    await startScene(game, "Story", { levelId })
    await game.waitForTimeout(1000)
    const real = await game.evaluate(() => {
      const { player, physics } = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as Story
      const { body } = player
      return {
        gravity: physics.world.gravity.y + body.gravity.y,
        left: body.x - player.x,
        right: body.x + body.width - player.x,
        top: body.y - player.y,
        bottom: body.y + body.height - player.y,
      }
    })
    expect(real.gravity).toBeCloseTo(feltGravity(scale), 3)
    expect(real.left).toBeCloseTo(MEI_BODY.left, 1)
    expect(real.right).toBeCloseTo(MEI_BODY.right, 1)
    expect(real.top).toBeCloseTo(MEI_BODY.top, 1)
    expect(real.bottom).toBeCloseTo(MEI_BODY.bottom, 1)
  })
}
