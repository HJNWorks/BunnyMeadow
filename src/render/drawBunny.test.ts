import { describe, expect, it } from "vitest"
import { sampleBunnyMotion } from "./drawBunny"
import { pickPlayerPose } from "../modes/story/shared/storyTextures"

describe("sampleBunnyMotion", () => {
  it("keeps Mei completely still when reducedMotion is enabled", () => {
    const m = sampleBunnyMotion({
      vx: 320,
      vy: -200,
      onFloor: false,
      dashing: true,
      time: 1.5,
      reducedMotion: true,
      facing: -1,
    })
    expect(m.squashX).toBe(1)
    expect(m.squashY).toBe(1)
    expect(m.earBack).toBe(0)
    expect(m.flutter).toBe(0)
    expect(m.facing).toBe(-1)
  })

  it("sweeps ears back and squashes horizontally during a dash", () => {
    const m = sampleBunnyMotion({
      vx: 520,
      onFloor: true,
      dashing: true,
      time: 0.2,
    })
    expect(m.squashX).toBeGreaterThan(1.05)
    expect(m.squashY).toBeLessThan(0.95)
    expect(m.earBack).toBeGreaterThan(0.6)
    expect(m.windX).toBeLessThan(-0.8)
  })

  it("stretches upward on jump rise and spreads ears outward on glide/fall", () => {
    const rise = sampleBunnyMotion({ vx: 120, vy: -420, onFloor: false, time: 0.3 })
    expect(rise.squashY).toBeGreaterThan(1)
    expect(rise.earBack).toBeGreaterThan(0.2)

    const glide = sampleBunnyMotion({ vx: 120, vy: 180, onFloor: false, gliding: true, time: 0.6 })
    expect(glide.earSpread).toBeGreaterThan(0.15)
    expect(glide.flutter).toBeGreaterThan(rise.flutter!)
  })
})

describe("pickPlayerPose", () => {
  it("selects dash, glide, rise, fall, run cycle, and reduced-motion idle deterministically", () => {
    expect(
      pickPlayerPose({ vx: 500, vy: 0, onFloor: true, dashing: true, timeSec: 1, reducedMotion: false }),
    ).toBe("dash")
    expect(
      pickPlayerPose({ vx: 0, vy: 120, onFloor: false, dashing: false, gliding: true, timeSec: 1, reducedMotion: false }),
    ).toBe("glide")
    expect(
      pickPlayerPose({ vx: 0, vy: -200, onFloor: false, dashing: false, timeSec: 1, reducedMotion: false }),
    ).toBe("rise")
    expect(
      pickPlayerPose({ vx: 0, vy: 200, onFloor: false, dashing: false, timeSec: 1, reducedMotion: false }),
    ).toBe("fall")
    expect(
      pickPlayerPose({ vx: 200, vy: 0, onFloor: true, dashing: false, timeSec: 0, reducedMotion: false }),
    ).toBe("run0")
    expect(
      pickPlayerPose({ vx: 200, vy: 0, onFloor: true, dashing: false, timeSec: 1 / 9, reducedMotion: false }),
    ).toBe("run1")
    expect(
      pickPlayerPose({ vx: 200, vy: 0, onFloor: true, dashing: false, timeSec: 1 / 9, reducedMotion: true }),
    ).toBe("idle")
  })
})
