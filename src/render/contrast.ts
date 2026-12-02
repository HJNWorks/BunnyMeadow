/** Colour contrast for things drawn on the playfield. No Phaser, so tests can load it. */

type Rgb = [number, number, number]

/** The night overlay in themeKit.ts: this colour at the station's night strength. */
const NIGHT: Rgb = [0x1a, 0x14, 0x28]

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const hex = (c: Rgb): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v * (1 - t) + b[i]! * t) as Rgb

function luminance(c: Rgb): number {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

export function contrastRatio(a: string, b: string): number {
  return ratio(rgb(a), rgb(b))
}

/**
 * A pad cap that reads against the sky behind it, as seen through the night overlay.
 * Keeps `ground` when it already reads. Otherwise moves it toward white or black, only as
 * far as needed, preferring a shade that also reads against `others` (a far layer).
 */
export function readableCap(ground: string, sky: string, night: number, others: string[] = [], min = 3): string {
  const seen = (c: Rgb): Rgb => mix(c, NIGHT, night)
  const back = seen(rgb(sky))
  const rest = others.map((o) => seen(rgb(o)))
  const base = rgb(ground)
  if (ratio(seen(base), back) >= min) {
    return ground
  }
  let fallback: Rgb | null = null
  for (let t = 0.05; t <= 1.001; t += 0.05) {
    for (const toward of [[255, 255, 255], [0, 0, 0]] as Rgb[]) {
      const cap = mix(base, toward, t)
      if (ratio(seen(cap), back) < min) {
        continue
      }
      if (rest.every((o) => ratio(seen(cap), o) >= min)) {
        return hex(cap)
      }
      fallback ??= cap
    }
  }
  return hex(fallback ?? (luminance(back) < 0.18 ? [255, 255, 255] : [0, 0, 0]))
}
