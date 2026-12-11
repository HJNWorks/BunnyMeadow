import { expect, type GameWindow, startScene, test } from "./game"

test("builds 9 dynamic 64x72 Mochi Bun poses in Story without shifting Mei's hitbox", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  const info = await game.evaluate(() => {
    const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
      player: {
        displayWidth: number
        displayHeight: number
        frame: { name: string; width: number; height: number }
        texture: { getFrameNames: () => string[] }
        body: { sourceWidth: number; sourceHeight: number }
      }
    }
    return {
      dw: Math.round(story.player.displayWidth),
      dh: Math.round(story.player.displayHeight),
      fw: story.player.frame.width,
      fh: story.player.frame.height,
      bw: story.player.body.sourceWidth,
      bh: story.player.body.sourceHeight,
      frames: story.player.texture.getFrameNames(),
    }
  })

  expect(info.fw).toBe(64)
  expect(info.fh).toBe(72)
  expect(info.dw).toBe(48)
  expect(info.dh).toBe(56)
  expect(info.bw).toBe(26)
  expect(info.bh).toBe(38)
  for (const pose of ["idle", "breathe", "blink", "run0", "run1", "rise", "fall", "glide", "dash"]) {
    expect(info.frames).toContain(pose)
  }

  // Pressing right transitions Mei into a running pose frame
  await game.keyboard.down("ArrowRight")
  await expect
    .poll(() =>
      game.evaluate(() => {
        const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
          player: { frame: { name: string } }
        }
        return story.player.frame.name
      }),
    )
    .toMatch(/^run[01]$/)
  await game.keyboard.up("ArrowRight")
})
