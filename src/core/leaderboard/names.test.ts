import { describe, expect, it } from "vitest"
import en from "../../data/i18n/en.json"
import de from "../../data/i18n/de.json"
import zh from "../../data/i18n/zh.json"
import { NAME_WORDS, displayName, isName, isPlayerId, nameTag, newPlayerId, packName, randomName, unpackName } from "./names"

describe("board names", () => {
  it("packs and unpacks every word pair", () => {
    for (let a = 0; a < NAME_WORDS; a += 1) {
      for (let b = 0; b < NAME_WORDS; b += 1) {
        expect(unpackName(packName(a, b))).toEqual([a, b])
        expect(isName(packName(a, b))).toBe(true)
      }
    }
    expect(isName(NAME_WORDS * NAME_WORDS)).toBe(false)
    expect(isName(-1)).toBe(false)
    expect(isName(1.5)).toBe(false)
  })

  it("draws names in range", () => {
    expect(randomName(() => 0)).toBe(0)
    expect(randomName(() => 0.9999)).toBe(NAME_WORDS * NAME_WORDS - 1)
  })

  it("tags a player with three stable digits", () => {
    const id = "0123456789abcdef0123456789abcdef"
    expect(nameTag(id)).toMatch(/^\d{3}$/)
    expect(nameTag(id)).toBe(nameTag(id))
    expect(nameTag(id)).not.toBe(nameTag("f".repeat(32)))
  })

  it("makes 32-digit hex player ids", () => {
    const id = newPlayerId((n) => new Uint8Array(n).fill(171))
    expect(id).toBe("ab".repeat(16))
    expect(isPlayerId(id)).toBe(true)
    expect(isPlayerId(newPlayerId())).toBe(true)
    expect(isPlayerId("ABC")).toBe(false)
  })

  it("has every word in every language", () => {
    for (const [lang, table] of Object.entries({ en, de, zh }) as [string, Record<string, string>][]) {
      expect(table["board.name"], lang).toContain("{adj}")
      for (let i = 0; i < NAME_WORDS; i += 1) {
        expect(table[`board.adj.${i}`], `${lang} adj ${i}`).toBeTruthy()
        expect(table[`board.animal.${i}`], `${lang} animal ${i}`).toBeTruthy()
      }
    }
  })

  it("reads as words plus the tag", () => {
    const t = (key: string, vars?: Record<string, string>): string =>
      ((en as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/g, (_m, k: string) => vars?.[k] ?? "")
    const id = "0123456789abcdef0123456789abcdef"
    expect(displayName(packName(0, 0), nameTag(id), t)).toBe(`Mossy Hare #${nameTag(id)}`)
  })
})
