import { describe, expect, it } from "vitest"
import { contrastRatio, readableCap } from "./contrast"

describe("contrastRatio", () => {
  it("matches the WCAG extremes", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1)
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5)
  })
})

describe("readableCap", () => {
  it("keeps a cap that already reads", () => {
    expect(readableCap("#6b5338", "#c5d48a", 0)).toBe("#6b5338")
  })

  it.each([
    ["moon", "#6a7076", "#12161c", 0.5],
    ["stair", "#6a7076", "#7a98b8", 0],
    ["west dawn", "#6f9c88", "#f1e6cf", 0],
  ])("lifts the %s cap to 3:1 under its night", (_label, ground, sky, night) => {
    const cap = readableCap(ground, sky, night)
    expect(cap).not.toBe(ground)
    expect(contrastRatio(underNight(cap, night), underNight(sky, night))).toBeGreaterThanOrEqual(3)
  })

  it("reads against every backdrop it can sit on, not only the sky", () => {
    const cap = readableCap("#6a7076", "#12161c", 0, ["#9a968c"])
    expect(contrastRatio(cap, "#12161c")).toBeGreaterThanOrEqual(3)
    expect(contrastRatio(cap, "#9a968c")).toBeGreaterThanOrEqual(contrastRatio("#6a7076", "#9a968c"))
  })

  it("leaves a cap alone that reads against the sky, whatever the far layer", () => {
    expect(readableCap("#6b5338", "#c5d48a", 0, ["#6b5338"])).toBe("#6b5338")
  })

  it("goes lighter on a dark sky and darker on a light one", () => {
    expect(contrastRatio(readableCap("#6a7076", "#12161c", 0.5), "#ffffff")).toBeLessThan(contrastRatio("#6a7076", "#ffffff"))
    expect(contrastRatio(readableCap("#6f9c88", "#f1e6cf", 0), "#000000")).toBeLessThan(contrastRatio("#6f9c88", "#000000"))
  })
})

function underNight(hex: string, night: number): string {
  const n = [0x1a, 0x14, 0x28]
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `#${c.map((v, i) => Math.round(v * (1 - night) + n[i]! * night).toString(16).padStart(2, "0")).join("")}`
}
