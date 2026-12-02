/**
 * Mei's movement numbers, shared by the game and the reach check. No Phaser here, so
 * tests can load it.
 */
export const JUMP = {
  run: 260,
  dash: 520,
  dashTime: 0.16,
  jump: 720,
  air: 640,
  boostJump: 880,
  boostAir: 780,
  wallUp: 520,
  wallPush: 340,
  glideScale: 0.22,
  glideFall: 90,
  slowFallScale: 0.28,
  slowFallSpeed: 220,
  chime: 880,
  maxVx: 560,
  maxVy: 900,
} as const

/** Han's grown moon: its top sits this far above its centre, and Mei stands within HALF of it. */
export const HAN_MOON_TOP = 92
export const HAN_MOON_HALF = 70

/** `physics.arcade.gravity.y` in main.ts. */
export const WORLD_GRAVITY = 1400
export const LOW_GRAVITY = 0.42

/** Mei's Arcade body relative to her position, at her Story display size. */
export const MEI_BODY = { left: -18.75, right: 0.75, top: -21.78, bottom: 7.78 } as const

const STAIR_SLICE: Record<string, [number, number]> = {
  w4_1_first_steps: [0, 0.34],
  w4_2_no_return: [0.34, 0.67],
  w4_3_closing_gale: [0.67, 1],
}

export function stairSlice(levelId: string): [number, number] | null {
  return STAIR_SLICE[levelId] ?? null
}

export function stairAltitude(levelId: string, y: number, worldTop: number, floor = 1080): number | null {
  const slice = stairSlice(levelId)
  if (!slice) {
    return null
  }
  const span = Math.max(1, floor - worldTop)
  const climb = Math.max(0, Math.min(1, (floor - y) / span))
  return slice[0] + (slice[1] - slice[0]) * climb
}

export function stairGravityScale(t: number): number {
  return 1 - t * 0.58
}

/**
 * Gravity Mei feels. The controller sets her body gravity to the world's on top of the
 * world's own, so she falls at twice the world value.
 */
export function feltGravity(scale: number): number {
  return WORLD_GRAVITY * scale * 2
}
