import { expect, type Page, test as base } from "@playwright/test"
import type Phaser from "phaser"

type Game = Phaser.Game
export type GameWindow = Window & { __bmGame: Game }

/** A page with the title up. Fails the test on any page, console, or HTTP error. */
export const test = base.extend<{ game: Page }>({
  game: async ({ page }, use) => {
    const problems: string[] = []
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`))
    page.on("console", (message) => {
      if (message.type() === "error") {
        problems.push(`console: ${message.text()}`)
      }
    })
    page.on("response", (response) => {
      if (response.status() >= 400) {
        problems.push(`${response.status()} ${response.url()}`)
      }
    })
    await page.goto("./")
    await expect(page.locator("[data-ui=play]")).toBeVisible({ timeout: 30_000 })
    await use(page)
    expect(problems).toEqual([])
  },
})

export async function startScene(page: Page, key: string, data?: object): Promise<void> {
  await page.evaluate(
    ([name, payload]) => {
      const { scene } = (window as unknown as GameWindow).__bmGame
      const active = scene.getScenes(true)
      active.slice(1).forEach((other) => other.scene.stop())
      active[0]!.scene.start(name as string, payload as object)
    },
    [key, data] as const,
  )
  await expect
    .poll(() => page.evaluate((name) => (window as unknown as GameWindow).__bmGame.scene.isActive(name), key))
    .toBe(true)
}

export { expect }
