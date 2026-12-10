import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const css = readFileSync(new URL("./menu.css", import.meta.url), "utf8")

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThanOrEqual(0)
  const body = css.slice(start, css.indexOf("}", start))
  const vars: Record<string, string> = {}
  for (const [, name, value] of body.matchAll(/--bm-([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)) {
    vars[name!] = value!
  }
  return vars
}

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

const day = block(":root")
const themes = {
  day,
  night: { ...day, ...block("html.bm-theme-dark") },
  dayHighContrast: { ...day, ...block("html.a11y-high-contrast") },
  nightHighContrast: { ...day, ...block("html.bm-theme-dark"), ...block("html.bm-theme-dark.a11y-high-contrast") },
}

// Text drawn in the first token on a fill of the second.
const TEXT_PAIRS: [string, string][] = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["accent", "bg"],
  ["accent", "surface"],
  ["on-accent", "accent"],
  ["on-warm", "warm"],
]

describe("theme tokens", () => {
  for (const [theme, vars] of Object.entries(themes)) {
    for (const [text, fill] of TEXT_PAIRS) {
      it(`${theme}: ${text} on ${fill} reads at 4.5:1 or more`, () => {
        expect(vars[text], `--bm-${text}`).toBeDefined()
        expect(vars[fill], `--bm-${fill}`).toBeDefined()
        expect(contrast(vars[text]!, vars[fill]!)).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})
