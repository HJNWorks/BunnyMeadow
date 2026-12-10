import { expect, startScene, test } from "./game"

// Spec goal 2: the World Map fits one screen, from laptops down to a phone held sideways.
for (const [width, height] of [[1280, 720], [1440, 900], [844, 390]] as const) {
  test(`world map fits ${width}x${height} without a page scroll`, async ({ game }) => {
    await game.setViewportSize({ width, height })
    for (const chapter of ["ch1", "ch2", "ch3"]) {
      await startScene(game, "WorldMap", { chapter })
      const overflow = await game.evaluate(() => {
        const root = document.querySelector(".bm-root") as HTMLElement
        return root.scrollHeight - root.clientHeight
      })
      expect(overflow, chapter).toBeLessThanOrEqual(0)
      await expect(game.locator(".story-path-frame")).toBeInViewport({ ratio: 1 })
    }
  })
}
