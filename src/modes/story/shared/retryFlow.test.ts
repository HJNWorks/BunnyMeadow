import { describe, expect, it } from "vitest"
import { bossIsOpen, isCourtFight, RETRY_FADE, retryFlow } from "./retryFlow"

describe("what a lost Mei gets", () => {
  it("a station without a boss retries at once", () => {
    expect(retryFlow(null)).toBe("quick")
  })

  it("a boss that has begun keeps the Retry card", () => {
    for (const kind of ["han", "penghou", "old_face", "crane", "still", "gale", "fox_cart"]) {
      expect(retryFlow({ kind, begun: true, settled: false }), kind).toBe("card")
    }
  })

  it("the way to a boss, and the way on after it, retry at once", () => {
    expect(retryFlow({ kind: "han", begun: false, settled: false })).toBe("quick")
    expect(retryFlow({ kind: "penghou", begun: false, settled: false })).toBe("quick")
    expect(retryFlow({ kind: "han", begun: true, settled: true })).toBe("quick")
    expect(retryFlow({ kind: "crane", begun: true, settled: true })).toBe("quick")
  })

  it("the fade is short: back in play in under half a second", () => {
    expect(RETRY_FADE.outMs + RETRY_FADE.inMs).toBeLessThan(500)
  })

  it("a court keeps the camera centred, a chase lets it look ahead", () => {
    expect(isCourtFight({ kind: "han", begun: true, settled: false })).toBe(true)
    expect(isCourtFight({ kind: "still", begun: true, settled: false })).toBe(true)
    expect(isCourtFight({ kind: "gale", begun: true, settled: false })).toBe(false)
    expect(isCourtFight({ kind: "fox_cart", begun: true, settled: false })).toBe(false)
    expect(isCourtFight({ kind: "han", begun: false, settled: false })).toBe(false)
    expect(isCourtFight(null)).toBe(false)
    expect(bossIsOpen({ kind: "old_face", begun: true, settled: true })).toBe(false)
  })
})
