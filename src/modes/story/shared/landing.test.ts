import { describe, expect, it } from "vitest"
import { landsOn } from "./landing"

const pad = { x: 500, top: 600, half: 70 }
const mei = (x: number, bottom: number, onFloor = true) => ({ x, bottom, onFloor })

describe("landsOn", () => {
  it("counts Mei standing on top", () => {
    expect(landsOn(mei(500, 600), pad)).toBe(true)
    expect(landsOn(mei(565, 604), pad)).toBe(true)
  })

  it.each([
    ["still in the air", mei(500, 600, false)],
    ["beside it", mei(580, 600)],
    ["on a floor below", mei(500, 760)],
    ["on a ledge above", mei(500, 560)],
  ])("does not count Mei %s", (_label, at) => {
    expect(landsOn(at, pad)).toBe(false)
  })
})
