import type { Page } from "@playwright/test"
import { expect, startScene, test } from "./game"

type Rgba = [number, number, number, number]

/** Text colour of `selector` against the bar fill, composited over the page fill. */
async function barContrast(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    const parse = (value: string): Rgba => {
      const n = value.match(/[\d.]+/g)!.map(Number)
      return [n[0]!, n[1]!, n[2]!, n[3] ?? 1]
    }
    const over = (top: Rgba, under: Rgba): Rgba => {
      const a = top[3]
      return [0, 1, 2].map((i) => top[i]! * a + under[i]! * (1 - a)).concat(1) as Rgba
    }
    const lum = ([r, g, b]: Rgba): number => {
      const c = (v: number): number => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)
    }
    const page = parse(getComputedStyle(document.body).backgroundColor)
    const bar = over(parse(getComputedStyle(document.querySelector(".bm-play-top")!).backgroundColor), page)
    const text = over(parse(getComputedStyle(document.querySelector(sel)!).color), bar)
    const [hi, lo] = [lum(text), lum(bar)].sort((x, y) => y - x)
    return (hi! + 0.05) / (lo! + 0.05)
  }, selector)
}

for (const theme of ["light", "dark"] as const) {
  test(`story bar leaves the field the screen and reads in the ${theme} theme`, async ({ game }) => {
    await game.setViewportSize({ width: 1440, height: 900 })
    await game.evaluate((dark) => document.documentElement.classList.toggle("bm-theme-dark", dark), theme === "dark")
    await startScene(game, "Story", { levelId: "w4_2_no_return" })
    await expect(game.locator("[data-ui=levelName]")).toHaveText("No Return")

    await expect
      .poll(() =>
        game.evaluate(() => Math.round(document.querySelector("canvas")!.parentElement!.getBoundingClientRect().top)),
      )
      .toBeLessThanOrEqual(72)

    for (const selector of ["[data-ui=levelName]", "[data-ui=objective]", "[data-ui=worldLabel]"]) {
      expect(await barContrast(game, selector), selector).toBeGreaterThanOrEqual(4.5)
    }

    await game.locator("[data-ui=pauseBtn]").click()
    await expect(game.locator("[data-ui=pauseGoal]")).toHaveText("Climb. A fall into the cloud restarts the station.")
  })
}
