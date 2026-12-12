/** How far the gale wall eases off before its hold line, in world px. */
export const GALE_EASE_PX = 260

/**
 * Next x of the Closing Gale wall. Without a hold line it advances at `speed`. With one it
 * slows over the last GALE_EASE_PX (never below a 15% crawl) and stops there, so the
 * final stair stays climbable while the gale still presses on its foot.
 */
export function advanceGale(x: number, speed: number, dt: number, holdX?: number): number {
  if (dt <= 0 || speed <= 0) {
    return x
  }
  if (holdX === undefined) {
    return x + speed * dt
  }
  if (x >= holdX) {
    return x
  }
  const left = holdX - x
  const ease = Math.max(0.15, Math.min(1, left / GALE_EASE_PX))
  return Math.min(holdX, x + speed * ease * dt)
}
