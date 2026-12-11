import { expect, test } from "./game"

test("animates the title painting and ripples the Moon Pool pond on click", async ({ game }) => {
  const canvas = game.locator(".bm-title-canvas.is-ready")
  await expect(canvas).toBeVisible()

  // Clicking Mei's meadow on the left does not trigger a pond ripple.
  const art = game.locator(".bm-title-art")
  const box = (await art.boundingBox())!
  await game.mouse.click(box.x + box.width * 0.18, box.y + box.height * 0.55)
  const before = Number(await canvas.getAttribute("data-ripples"))

  // Clicking the lower-right pond triggers a silver Moon Pool ripple.
  const pondClick = await game.evaluate(() => {
    const el = document.querySelector<HTMLElement>(".bm-title-art")!
    const rect = el.getBoundingClientRect()
    const scale = Math.max(rect.width / 1800, rect.height / 600)
    const drawnW = 1800 * scale
    const drawnH = 600 * scale
    const offsetX = (rect.width - drawnW) * 0.5
    const offsetY = (rect.height - drawnH) * 0.42
    return {
      x: rect.left + offsetX + 0.8 * drawnW,
      y: rect.top + offsetY + 0.88 * drawnH,
    }
  })
  await game.mouse.click(pondClick.x, pondClick.y)
  await expect.poll(async () => Number(await canvas.getAttribute("data-ripples"))).toBeGreaterThan(before)
})

test("skips the animated title canvas when reduced motion is enabled", async ({ game }) => {
  await game.evaluate(() => {
    localStorage.setItem(
      "bunnymeadow.save.0",
      JSON.stringify({ version: 1, settings: { accessibility: { reducedMotion: true } } }),
    )
  })
  await game.reload()
  await expect(game.locator("[data-ui=play]")).toBeVisible()
  await expect(game.locator(".bm-title-canvas")).toHaveCount(0)
})
