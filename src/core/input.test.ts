import { beforeEach, describe, expect, it, vi } from "vitest"
import { InputBus } from "./input"

const listeners = new Map<string, (event: unknown) => void>()
vi.stubGlobal("addEventListener", (type: string, fn: (event: unknown) => void) => listeners.set(type, fn))
vi.stubGlobal("removeEventListener", (type: string) => listeners.delete(type))
vi.stubGlobal("navigator", { getGamepads: () => [] })

const key = (type: "keydown" | "keyup", code: string): void =>
  listeners.get(type)?.({ code, repeat: false, preventDefault: () => {} })

describe("touch input", () => {
  let bus: InputBus

  beforeEach(() => {
    listeners.clear()
    bus = new InputBus()
    bus.start()
  })

  it("moves for as long as a side is held", () => {
    bus.setVirtual("right", true)
    expect([bus.snapshot().moveX, bus.snapshot().moveX]).toEqual([1, 1])
    bus.setVirtual("right", false)
    expect(bus.snapshot().moveX).toBe(0)
    bus.setVirtual("left", true)
    expect(bus.snapshot().moveX).toBe(-1)
  })

  it("jumps once per press and stays held for the glide", () => {
    bus.setVirtual("jump", true)
    expect(bus.snapshot()).toMatchObject({ jumpPressed: true, jumpHeld: true })
    expect(bus.snapshot()).toMatchObject({ jumpPressed: false, jumpHeld: true })
    bus.setVirtual("jump", true)
    expect(bus.snapshot().jumpPressed).toBe(false)
    bus.setVirtual("jump", false)
    expect(bus.snapshot().jumpHeld).toBe(false)
  })

  it("forgets a jump or dash mashed during a retry, and hears the next one", () => {
    bus.setVirtual("jump", true)
    key("keydown", "Space")
    bus.setVirtual("dash", true)
    key("keydown", "KeyP")
    bus.forgetMoves()
    // Still held, so a glide or a run goes on; the press itself is gone. Pause is kept.
    expect(bus.snapshot()).toMatchObject({ jumpPressed: false, dashPressed: false, jumpHeld: true, pausePressed: true })
    bus.setVirtual("jump", false)
    key("keyup", "Space")
    key("keydown", "Space")
    expect(bus.snapshot().jumpPressed).toBe(true)
    bus.setVirtual("jump", true)
    expect(bus.snapshot().jumpPressed).toBe(true)
  })

  it("ignores a gamepad jump first held during the fade until pressed again", () => {
    const button = { pressed: true }
    const pad = { buttons: [{ pressed: false }, { pressed: false }, button], axes: [] }
    const pads = vi.spyOn(navigator, "getGamepads").mockReturnValue([pad as unknown as Gamepad])
    try {
      bus.forgetMoves()
      expect(bus.snapshot()).toMatchObject({ jumpPressed: false, jumpHeld: true })
      button.pressed = false
      bus.snapshot()
      button.pressed = true
      expect(bus.snapshot().jumpPressed).toBe(true)
    } finally {
      pads.mockRestore()
    }
  })

  it("dashes once per press", () => {
    bus.setVirtual("dash", true)
    expect([bus.snapshot().dashPressed, bus.snapshot().dashPressed]).toEqual([true, false])
  })

  it("adds to the keyboard without doubling", () => {
    key("keydown", "KeyD")
    bus.setVirtual("right", true)
    expect(bus.snapshot().moveX).toBe(1)
    bus.setVirtual("right", false)
    expect(bus.snapshot().moveX).toBe(1)
    bus.setVirtual("left", true)
    expect(bus.snapshot().moveX).toBe(0)
  })

  it.each([
    ["a lost window", () => listeners.get("blur")?.({})],
    ["stop", () => bus.stop()],
    ["clearKeys", () => bus.clearKeys()],
    ["clearVirtual", () => bus.clearVirtual()],
  ])("lets go of everything on %s", (_label, letGo) => {
    for (const action of ["left", "jump", "dash"] as const) bus.setVirtual(action, true)
    letGo()
    expect(bus.snapshot()).toMatchObject({ moveX: 0, jumpHeld: false, jumpPressed: false, dashPressed: false })
  })
})
