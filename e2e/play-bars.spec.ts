import type { Page } from "@playwright/test"
import { expect, startScene, test } from "./game"

type Rgba = [number, number, number, number]

/** The lowest contrast of any text in the bar against the bar fill over the page fill. */
function lowestBarContrast(page: Page): Promise<{ ratio: number; text: string }> {
  return page.evaluate(() => {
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
    const bar = document.querySelector<HTMLElement>(".bm-play-top")!
    const fill = over(parse(getComputedStyle(bar).backgroundColor), parse(getComputedStyle(document.body).backgroundColor))
    let low = { ratio: 21, text: "" }
    for (const el of bar.querySelectorAll<HTMLElement>("*")) {
      const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
      if (!own || el.getClientRects().length === 0) {
        continue
      }
      const [hi, lo] = [lum(over(parse(getComputedStyle(el).color), fill)), lum(fill)].sort((x, y) => y - x)
      const ratio = (hi! + 0.05) / (lo! + 0.05)
      if (ratio < low.ratio) {
        low = { ratio, text: el.textContent!.trim() }
      }
    }
    return low
  })
}

const BARS = [
  ["Story", { levelId: "w1_1_soft_paths" }],
  ["Endless", { autoStart: true }],
  ["BunnyJump", undefined],
  ["Meadow", undefined],
  ["TaskRun", { taskId: "night_watch" }],
] as const

for (const theme of ["light", "dark"] as const) {
  for (const [key, data] of BARS) {
    test(`${key} bar is one row that reads in the ${theme} theme`, async ({ game }) => {
      await game.setViewportSize({ width: 1280, height: 720 })
      await game.evaluate((dark) => document.documentElement.classList.toggle("bm-theme-dark", dark), theme === "dark")
      await startScene(game, key, data)
      const bar = game.locator(".bm-play-top")
      await expect(bar).toBeVisible()
      await expect(bar.locator(".bm-play-icon").first()).toBeVisible()
      expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(64)
      const low = await lowestBarContrast(game)
      expect(low.ratio, low.text).toBeGreaterThanOrEqual(4.5)
    })
  }
}
