import { expect, startScene, test } from "./game"

// Spec risk: German runs about 30% longer, and Chinese falls back to the system fonts.
// Menus fit one screen and cut no label; play bars keep name, stats and buttons apart.
const MENUS = [["Title", undefined], ["ModeSelect", undefined], ["Settings", undefined], ["TaskSelect", undefined]] as const
const BARS = [
  ["Story", { levelId: "w4_2_no_return" }],
  ["Endless", { autoStart: true }],
  ["BunnyJump", undefined],
  ["Meadow", undefined],
  ["TaskRun", { taskId: "night_watch" }],
] as const

for (const lang of ["en", "de", "zh"] as const) {
  test(`menus and play bars fit in ${lang}`, async ({ game }) => {
    test.setTimeout(120_000)
    await game.evaluate((l) => localStorage.setItem("bunnymeadow.save.0", JSON.stringify({ version: 1, settings: { language: l } })), lang)
    await game.reload()
    await expect(game.locator("[data-ui=play]")).toBeVisible({ timeout: 30_000 })

    for (const [width, height] of [[1280, 720], [844, 390]] as const) {
      await game.setViewportSize({ width, height })
      for (const [key, data] of MENUS) {
        await startScene(game, key, data)
        const fit = await game.evaluate(() => {
          const root = document.querySelector<HTMLElement>(".bm-root")!
          const cut = [...root.querySelectorAll<HTMLElement>("h1, h2, button")]
            .filter((e) => !e.closest(".bm-sr-only") && e.getClientRects().length && e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.textContent!.trim())
          return { overflow: root.scrollHeight - root.clientHeight, cut }
        })
        expect(fit, `${key} at ${width}x${height}`).toEqual({ overflow: 0, cut: [] })
      }
    }

    await game.setViewportSize({ width: 1280, height: 720 })
    for (const [key, data] of BARS) {
      await startScene(game, key, data)
      const overlaps = await game.evaluate(() => {
        const kids = [...document.querySelector(".bm-play-top")!.children].filter((e) => e.getClientRects().length)
        const parts = kids.map((e) => e.getBoundingClientRect())
        const spill = kids.filter((e) => e.scrollWidth > e.clientWidth + 1).length
        return spill + parts.slice(1).filter((box, i) => box.left < parts[i]!.right - 1).length
      })
      expect(overlaps, key).toBe(0)
    }
  })
}
