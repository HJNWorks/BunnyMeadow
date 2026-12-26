import { describe, expect, it } from "vitest"
import { chooseJump, FEEL, hopCut, restJumpFeel, tickJumpFeel, type JumpKind } from "./jumpFeel"
import { feltGravity, JUMP, LOW_GRAVITY } from "./jumpModel"

const DT = 1 / 60

type Input = { pressed?: boolean; held?: boolean }

/**
 * Mei over one pad, stepped like the game: Arcade moves her (velocity first, then
 * position), then the controller reads the input. The pad ends at frame `walkOffAt`.
 */
function run(script: (frame: number, mei: { y: number; onFloor: boolean }) => Input, opts: { gravity?: number; frames?: number; walkOffAt?: number } = {}) {
  const gravity = opts.gravity ?? feltGravity(1)
  const feel = restJumpFeel()
  let y = 0
  let vy = 0
  let onFloor = true
  let airJumps = 1
  let floor = true
  const jumps: { frame: number; kind: JumpKind; y: number }[] = []
  let top = 0
  for (let frame = 0; frame < (opts.frames ?? 240); frame += 1) {
    if (frame === opts.walkOffAt) {
      floor = false
    }
    vy += gravity * DT
    y += vy * DT
    onFloor = false
    if (floor && y >= 0) {
      y = 0
      vy = 0
      onFloor = true
    }
    top = Math.min(top, y)
    tickJumpFeel(feel, DT)
    const input = script(frame, { y, onFloor })
    if (onFloor) {
      airJumps = 1
    }
    const cut = hopCut(feel, { held: !!input.held, vy })
    if (cut !== null) {
      vy = cut
    }
    const kind = chooseJump(feel, { onFloor, onWall: false, pressed: !!input.pressed, vy, airJumps })
    if (kind === "ground") {
      vy = -JUMP.jump
    } else if (kind === "air") {
      airJumps -= 1
      vy = -JUMP.air
    }
    if (kind) {
      jumps.push({ frame, kind, y })
    }
  }
  return { apex: -top, jumps, airJumps }
}

/** Hold from `from` for `frames` frames; the press is on the first. */
const press = (from: number, frames: number) => (frame: number): Input => ({
  pressed: frame === from,
  held: frame >= from && frame < from + frames,
})

/** The apex of a jump the old controller made: -720 and nothing else. */
function oldApex(gravity: number): number {
  let y = 0
  let vy = -JUMP.jump
  let top = 0
  while (vy < 0) {
    vy += gravity * DT
    y += vy * DT
    top = Math.min(top, y)
  }
  return -top
}

describe("variable jump height", () => {
  it("a held jump is the old full jump, to the pixel", () => {
    const full = run(press(10, 120))
    expect(full.apex).toBe(oldApex(feltGravity(1)))
    expect(full.apex).toBeCloseTo(86.667, 3)
    const moon = run(press(10, 200), { gravity: feltGravity(LOW_GRAVITY) })
    expect(moon.apex).toBe(oldApex(feltGravity(LOW_GRAVITY)))
    expect(moon.apex).toBeCloseTo(214.44, 2)
  })

  it("a tap is a short hop, about half as high", () => {
    const tap = run(press(10, 2))
    expect(tap.apex).toBeGreaterThan(38)
    expect(tap.apex).toBeLessThan(50)
    expect(tap.jumps).toHaveLength(1)
  })

  it("the longer the hold, the higher the jump, up to the full one", () => {
    const heights = [1, 3, 5, 8, 11, 14, 17, 40].map((frames) => run(press(10, frames)).apex)
    for (let i = 1; i < heights.length; i += 1) {
      expect(heights[i]!).toBeGreaterThanOrEqual(heights[i - 1]!)
    }
    expect(heights.at(-1)).toBe(oldApex(feltGravity(1)))
    // Letting go on the way down changes nothing.
    expect(run(press(10, 17)).apex).toBe(oldApex(feltGravity(1)))
  })

  it("lets go once: the cut does not repeat, and the air jump is whole", () => {
    const out = run((frame) => ({ pressed: frame === 10 || frame === 22, held: frame === 10 || frame >= 22 }))
    expect(out.jumps.map((jump) => jump.kind)).toEqual(["ground", "air"])
    // The second jump starts from the hop and is held: it adds a full air jump.
    const air = (JUMP.air * JUMP.air) / (2 * feltGravity(1))
    expect(out.apex).toBeGreaterThan(air)
  })

  it("leaves a launch the button did not start alone", () => {
    const feel = restJumpFeel()
    expect(hopCut(feel, { held: false, vy: -JUMP.chime })).toBeNull()
  })
})

describe("coyote time", () => {
  const edge = 20
  /** Press after `frames` frames in the air. */
  const lateBy = (frames: number) => {
    const at = edge + frames - 1
    return run((frame) => ({ pressed: frame === at, held: frame >= at }), { walkOffAt: edge, frames: 60 })
  }

  it("a press just after the edge is the ground jump and keeps the air jump", () => {
    for (const late of [1, 3, 5]) {
      const out = lateBy(late)
      expect(out.jumps[0]?.kind, `${late} frames late`).toBe("ground")
      expect(out.airJumps).toBe(1)
    }
  })

  it("the window is about a tenth of a second", () => {
    expect(FEEL.coyote).toBeCloseTo(0.1, 5)
    expect(lateBy(5).jumps[0]?.kind).toBe("ground")
    const out = lateBy(8)
    expect(out.jumps[0]?.kind).toBe("air")
    expect(out.airJumps).toBe(0)
  })

  it("does not give a second ground jump after a jump", () => {
    const out = run((frame) => ({ pressed: frame === 10 || frame === 12, held: true }))
    expect(out.jumps.map((jump) => jump.kind)).toEqual(["ground", "air"])
  })

  it("does not turn a launch into a ground jump", () => {
    const feel = restJumpFeel()
    chooseJump(feel, { onFloor: true, onWall: false, pressed: false, vy: 0, airJumps: 1 })
    tickJumpFeel(feel, DT)
    // A chime threw her up a frame ago.
    expect(chooseJump(feel, { onFloor: false, onWall: false, pressed: true, vy: -JUMP.chime, airJumps: 1 })).toBe("air")
  })
})

describe("jump buffer", () => {
  /** Jump, spend the air jump, then press again `early` frames before landing. */
  const landing = (() => {
    let landed = 0
    run((frame, mei) => {
      if (frame > 31 && mei.onFloor && !landed) {
        landed = frame
      }
      return { pressed: frame === 10 || frame === 30, held: true }
    }, { frames: 200 })
    return landed
  })()
  const early = (frames: number) =>
    run(
      (frame) => ({
        pressed: frame === 10 || frame === 30 || frame === landing - frames,
        held: frame !== 29 && frame !== landing - frames - 1,
      }),
      { frames: landing + 20 },
    )

  it("a press just before landing jumps on landing", () => {
    for (const frames of [1, 3, 5]) {
      const out = early(frames)
      expect(out.jumps.map((jump) => jump.kind), `${frames} frames early`).toEqual(["ground", "air", "ground"])
      expect(out.jumps[2]!.frame).toBe(landing)
      expect(out.jumps[2]!.y).toBe(0)
    }
  })

  it("the window is about a tenth of a second", () => {
    expect(FEEL.buffer).toBeCloseTo(0.1, 5)
    expect(early(8).jumps).toHaveLength(2)
  })

  it("a press in the air with an air jump left is spent at once, as before", () => {
    const out = run((frame) => ({ pressed: frame === 10 || frame === 25, held: true }))
    expect(out.jumps.map((jump) => [jump.kind, jump.frame])).toEqual([["ground", 10], ["air", 25]])
  })

  it("one press is one jump", () => {
    const out = run((frame) => ({ pressed: frame === 10, held: true }), { frames: 200 })
    expect(out.jumps).toHaveLength(1)
  })
})
