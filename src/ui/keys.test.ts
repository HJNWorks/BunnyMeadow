import { describe, expect, it } from "vitest"
import { captureResult, keyLabel } from "./keys"

describe("keyLabel", () => {
  it.each([
    ["KeyR", "R"],
    ["Space", "Space"],
    ["Digit3", "3"],
    ["Numpad7", "7"],
    ["ArrowLeft", "←"],
    ["ShiftLeft", "Shift"],
    ["ControlRight", "Control"],
    ["Backquote", "Backquote"],
  ])("%s reads %s", (code, label) => {
    expect(keyLabel(code)).toBe(label)
  })
})

describe("captureResult", () => {
  it("cancels on Escape", () => {
    expect(captureResult("Escape")).toEqual({ kind: "cancel" })
  })

  it("ignores keys the menu needs", () => {
    for (const code of ["Tab", "Enter", "F5", "MetaLeft", ""]) {
      expect(captureResult(code)).toEqual({ kind: "ignore" })
    }
  })

  it("binds the code as KeyboardEvent.code, the format saves already use", () => {
    expect(captureResult("KeyJ")).toEqual({ kind: "bind", code: "KeyJ" })
    expect(captureResult("ShiftLeft")).toEqual({ kind: "bind", code: "ShiftLeft" })
  })
})
