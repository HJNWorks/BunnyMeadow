import { appendFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs"
import type { Page } from "@playwright/test"
import { expect, type GameWindow, startScene, test } from "./game"

/**
 * How well pad tops read against what is behind them. Samples the drawn top edge of every
 * pad on screen, two pixels down, against the backdrop ten pixels above it. Dim lips are
 * meant to be faint and are left out.
 */
const stations = ["w0", "w1", "w2", "w3", "w4", "moon", "ch2", "ch3"].flatMap((dir) =>
  readdirSync(`src/data/story/${dir}`).map((file) => file.replace(".json", "")),
)

const luminance = ([r, g, b]: number[]): number => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!)
}
const ratio = (a: number[], b: number[]): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

export async function padContrast(page: Page): Promise<number[]> {
  return page.evaluate(async () => {
    const game = (window as unknown as GameWindow).__bmGame
    const story = game.scene.getScene("Story") as unknown as {
      cameras: { main: { scrollX: number; scrollY: number } }
      platforms: { getChildren: () => { visible: boolean; getData: (k: string) => unknown; getBounds: () => { x: number; y: number; width: number } }[] }
    }
    const canvas = game.canvas
    // A WebGL canvas reads back blank, so take the frame from Phaser itself.
    const frame = await new Promise<HTMLImageElement>((done) =>
      game.renderer.snapshot((image) => done(image as HTMLImageElement)),
    )
    await frame.decode().catch(() => {})
    const shot = document.createElement("canvas")
    shot.width = canvas.width
    shot.height = canvas.height
    const ctx = shot.getContext("2d")!
    ctx.drawImage(frame, 0, 0)
    const k = canvas.width / 1920
    const at = (x: number, y: number): number[] => {
      const d = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data
      return [d[0]!, d[1]!, d[2]!]
    }
    const cam = story.cameras.main
    const out: [number[], number[]][] = []
    for (const pad of story.platforms.getChildren()) {
      if (!pad.visible || pad.getData("rectKind") !== "platform" || pad.getData("dim")) continue
      const b = pad.getBounds()
      const y = (b.y - cam.scrollY) * k
      for (const f of [0.3, 0.5, 0.7]) {
        const x = (b.x + b.width * f - cam.scrollX) * k
        if (x < 10 || x > canvas.width - 10 || y < 20 || y > canvas.height - 6) continue
        out.push([at(x, y + 2 * k), at(x, y - 10 * k)])
      }
    }
    return out as unknown as number[]
  }).then((pairs) => (pairs as unknown as [number[], number[]][]).map(([top, back]) => ratio(top, back)))
}

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0

const MIN = 3
// CI renders in software. Measured medians move by about 0.2 against a GPU, so the gate
// leaves a margin either way. Real regressions drop toward 1.
const MARGIN = 0.25
/** Stations below the line, each with why. A station that starts to read must leave the list. */
const reasons: Record<string, string> = JSON.parse(readFileSync("e2e/contrast-known.json", "utf8"))

for (const levelId of stations) {
  test(`pad tops read in ${levelId}`, async ({ game }) => {
    await startScene(game, "Story", { levelId })
    await game.waitForTimeout(1500)
    const ratios = await padContrast(game)
    const m = median(ratios)
    mkdirSync("test-results", { recursive: true })
    appendFileSync("test-results/contrast.md", `| ${levelId} | ${ratios.length} | ${m.toFixed(2)} |\n`)
    if (reasons[levelId]) {
      expect(m, `${levelId} reads now. Remove it from e2e/contrast-known.json`).toBeLessThan(MIN + MARGIN)
      return
    }
    expect(m, `${levelId}: median pad-top contrast`).toBeGreaterThanOrEqual(MIN - MARGIN)
  })
}
