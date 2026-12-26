/**
 * The forgiving parts of Mei's jump: a late press off an edge, an early press before
 * landing, and a short hop on release. No Phaser here, so tests can load it.
 */
export const FEEL = {
  /** After walking off an edge, a press this late (s) is still the ground jump. */
  coyote: 0.1,
  /** A press this long (s) before landing jumps on landing. */
  buffer: 0.1,
  /** A jump rises at least this long (s) before letting go can cut it. */
  hopHold: 0.06,
  /** Letting go while rising keeps this share of the upward speed. */
  hopCut: 0.4,
} as const

export type JumpFeel = {
  /** Seconds left in which a press is still a ground jump. */
  coyote: number
  /** Seconds left in which a stored press still jumps. */
  jumpBuffer: number
  /** Seconds since a jump that letting go can cut began, or -1. */
  jumpRise: number
}

export type JumpKind = "ground" | "air" | "wall"

export function restJumpFeel(): JumpFeel {
  return { coyote: 0, jumpBuffer: 0, jumpRise: -1 }
}

export function tickJumpFeel(feel: JumpFeel, dt: number): void {
  feel.coyote = Math.max(0, feel.coyote - dt)
  feel.jumpBuffer = Math.max(0, feel.jumpBuffer - dt)
  if (feel.jumpRise >= 0) {
    feel.jumpRise += dt
  }
}

/**
 * The upward speed to keep when the player has let go of jump, or null to leave it.
 * Only jumps the button started are cut: a chime, a bounce and a wall kick keep their arc.
 */
export function hopCut(feel: JumpFeel, now: { held: boolean; vy: number }): number | null {
  if (feel.jumpRise < 0) {
    return null
  }
  if (now.vy >= 0) {
    feel.jumpRise = -1
    return null
  }
  if (now.held || feel.jumpRise < FEEL.hopHold) {
    return null
  }
  feel.jumpRise = -1
  return now.vy * FEEL.hopCut
}

/**
 * Which jump a frame starts, if any. A press in the air with an air jump left is spent at
 * once, as before; one with none left is kept for the landing.
 */
export function chooseJump(
  feel: JumpFeel,
  now: { onFloor: boolean; onWall: boolean; pressed: boolean; vy: number; airJumps: number },
): JumpKind | null {
  if (now.onFloor) {
    feel.coyote = FEEL.coyote
  }
  if (now.pressed) {
    feel.jumpBuffer = FEEL.buffer
  }
  const wants = feel.jumpBuffer > 0
  // Rising means something launched her (a jump, a chime): that is not walking off an edge.
  const late = !now.onFloor && feel.coyote > 0 && now.vy >= 0
  let kind: JumpKind | null = null
  if (now.onWall && !now.onFloor && wants) {
    kind = "wall"
  } else if (wants && (now.onFloor || late)) {
    kind = "ground"
  } else if (now.pressed && !now.onFloor && now.airJumps > 0) {
    kind = "air"
  }
  if (kind) {
    feel.jumpBuffer = 0
    feel.coyote = 0
    feel.jumpRise = kind === "wall" ? -1 : 0
  }
  return kind
}
