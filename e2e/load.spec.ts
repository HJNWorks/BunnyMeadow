import type Phaser from "phaser"
import { statSync } from "node:fs"
import { expect, test } from "@playwright/test"

test("shows the title after at most 1 MB of art", async ({ page }) => {
  const art: string[] = []
  page.on("request", (request) => {
    if (request.resourceType() === "image") {
      art.push(new URL(request.url()).pathname.split("/").pop()!)
    }
  })
  await page.route(/Story-Background-ch[23]/, async (route) => {
    await new Promise((done) => setTimeout(done, 3000))
    await route.continue()
  })
  await page.goto("./")
  await expect(page.locator("[data-ui=play]")).toBeVisible({ timeout: 2500 })
  const early = art.filter((name) => !/-ch[23]/.test(name))
  const bytes = early.reduce((sum, name) => sum + statSync(`public/${name}`).size, 0)
  expect(early).toContain("Story-Background.webp")
  expect(bytes).toBeLessThan(1_000_000)
})

for (const chapter of ["ch1", "ch2", "ch3"]) {
  test(`draws the ${chapter} map, also before it is warm`, async ({ page }) => {
    await page.route(/Story-Background/, async (route) => {
      await new Promise((done) => setTimeout(done, 1200))
      await route.continue()
    })
    await page.addInitScript(() => {
      if (!localStorage.getItem("bunnymeadow.save.0")) {
        const cleared = ["moon_guanghan", "ch2_silver_3_one_pool"]
        localStorage.setItem("bunnymeadow.save.0", JSON.stringify({ version: 1, progress: { story: { cleared } } }))
      }
    })
    await page.goto("./")
    await page.locator("[data-ui=play]").click({ timeout: 30_000 })
    await page.evaluate((id) => {
      const { scene } = (window as unknown as { __bmGame: Phaser.Game }).__bmGame
      scene.getScenes(true)[0]!.scene.start("WorldMap", { chapter: id })
    }, chapter)
    const painting = page.locator("img.story-path-art")
    await expect.poll(() => painting.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1672)
    await expect(page.locator(".story-path-frame.is-art-ready")).toBeVisible()
  })
}
