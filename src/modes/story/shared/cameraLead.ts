/**
 * Where the Story camera looks, relative to Mei: a little ahead of the way she is going,
 * up on a climb and down on a long fall. No Phaser here, so tests can load it.
 */
export const LEAD = {
  /** Px the view runs ahead of Mei once she has gone one way for `commit` seconds. */
  ahead: 200,
  /** A turn shorter than this (s) does not swing the view. */
  commit: 0.3,
  /** Slower than this (px/s) is standing: the view stays where it was. */
  walking: 60,
  /** Px the view lifts while she keeps gaining height. */
  up: 90,
  /** Px the view drops on a long fall, so the landing shows early. */
  down: 140,
  /** Seconds over which her rise or fall is averaged: one jump on the flat cancels out. */
  trend: 0.7,
  /** Px of lift or drop per px/s of that average. */
  perSpeed: 0.45,
  /** How fast the view eases to its target, per second. */
  ease: 1.8,
} as const

/** How close the Story camera sits. See docs/story/feel.md for why it is not closer. */
export const STORY_ZOOM = 1

export type CameraLead = {
  /** Px the view is ahead of Mei now (negative: to her left). */
  x: number
  /** Px the view is above Mei now (negative: below). */
  y: number
  /** The side the view has settled on: -1, 0 (not yet) or 1. */
  side: number
  /** Seconds she has moved against `side`. */
  turning: number
  /** Her vertical speed, averaged (px/s, down is positive). */
  fall: number
}

export function restCameraLead(): CameraLead {
  return { x: 0, y: 0, side: 0, turning: 0, fall: 0 }
}

export type LeadInput = {
  dt: number
  vx: number
  vy: number
  /** False holds the view on Mei: a boss court has to stay whole, and so does a calm screen. */
  ahead: boolean
}

export function stepCameraLead(lead: CameraLead, now: LeadInput): void {
  const dt = Math.min(now.dt, 0.1)
  const going = Math.abs(now.vx) > LEAD.walking ? Math.sign(now.vx) : 0
  if (going !== 0 && going !== lead.side) {
    lead.turning += dt
    if (lead.turning >= LEAD.commit) {
      lead.side = going
      lead.turning = 0
    }
  } else {
    lead.turning = 0
  }
  lead.fall += (now.vy - lead.fall) * Math.min(1, dt / LEAD.trend)
  const wantX = now.ahead ? lead.side * LEAD.ahead : 0
  const wantY = now.ahead ? Math.max(-LEAD.down, Math.min(LEAD.up, -lead.fall * LEAD.perSpeed)) : 0
  const k = 1 - Math.exp(-LEAD.ease * dt)
  lead.x += (wantX - lead.x) * k
  lead.y += (wantY - lead.y) * k
}
