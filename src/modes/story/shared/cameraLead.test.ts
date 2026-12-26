import { describe, expect, it } from "vitest"
import { LEAD, restCameraLead, stepCameraLead, STORY_ZOOM } from "./cameraLead"
import { JUMP } from "./jumpModel"

const DT = 1 / 60

function play(lead = restCameraLead(), seconds: number, now: { vx?: number; vy?: number; ahead?: boolean }) {
  for (let t = 0; t < seconds; t += DT) {
    stepCameraLead(lead, { dt: DT, vx: now.vx ?? 0, vy: now.vy ?? 0, ahead: now.ahead ?? true })
  }
  return lead
}

describe("camera look-ahead", () => {
  it("runs ahead of Mei the way she is going", () => {
    const right = play(undefined, 2.5, { vx: JUMP.run })
    expect(right.x).toBeGreaterThan(LEAD.ahead * 0.95)
    const left = play(undefined, 2.5, { vx: -JUMP.run })
    expect(left.x).toBeLessThan(-LEAD.ahead * 0.95)
  })

  it("stays where it was when she stops", () => {
    const lead = play(undefined, 2.5, { vx: JUMP.run })
    const before = lead.x
    play(lead, 2, { vx: 0 })
    expect(lead.x).toBeGreaterThanOrEqual(before)
  })

  it("does not swing on a short step back", () => {
    const lead = play(undefined, 2.5, { vx: JUMP.run })
    const before = lead.x
    play(lead, LEAD.commit * 0.8, { vx: -JUMP.run })
    expect(lead.x).toBeGreaterThanOrEqual(before)
    play(lead, 2.5, { vx: -JUMP.run })
    expect(lead.x).toBeLessThan(-LEAD.ahead * 0.9)
  })

  it("never moves faster than a slow pan", () => {
    const lead = play(undefined, 2.5, { vx: JUMP.run })
    let fastest = 0
    for (let t = 0; t < 3; t += DT) {
      const before = lead.x
      stepCameraLead(lead, { dt: DT, vx: -JUMP.run, vy: 0, ahead: true })
      fastest = Math.max(fastest, Math.abs(lead.x - before) / DT)
    }
    // Twice the lead at the ease rate, at the very start of a turn.
    expect(fastest).toBeLessThanOrEqual(2 * LEAD.ahead * LEAD.ease + 1)
  })

  it("lifts on a climb and drops on a long fall, but not for one jump on the flat", () => {
    const climb = play(undefined, 2, { vy: -220 })
    expect(climb.y).toBeGreaterThan(60)
    expect(climb.y).toBeLessThanOrEqual(LEAD.up)
    const fall = play(undefined, 2, { vy: JUMP.maxVy })
    expect(fall.y).toBeLessThan(-LEAD.down * 0.9)
    expect(fall.y).toBeGreaterThanOrEqual(-LEAD.down)

    // One full jump: up at 720, down again, 31 frames. The view moves a few pixels at most.
    const hop = restCameraLead()
    let vy = -JUMP.jump
    let most = 0
    for (let frame = 0; frame < 31; frame += 1) {
      vy += 2800 * DT
      stepCameraLead(hop, { dt: DT, vx: JUMP.run, vy, ahead: true })
      most = Math.max(most, Math.abs(hop.y))
    }
    expect(most).toBeLessThan(40)
  })

  it("holds the view on Mei in a boss court and comes back to centre", () => {
    const lead = play(undefined, 2.5, { vx: JUMP.run, vy: -220 })
    play(lead, 3, { vx: JUMP.run, vy: -220, ahead: false })
    expect(Math.abs(lead.x)).toBeLessThan(1)
    expect(Math.abs(lead.y)).toBeLessThan(1)
  })

  it("keeps the whole screen: the camera is not zoomed in", () => {
    expect(STORY_ZOOM).toBe(1)
  })
})
