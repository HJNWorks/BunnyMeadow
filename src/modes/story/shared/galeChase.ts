/** How far before its hold line the gale wall eases from full speed to its crawl, in world px. */
export const GALE_EASE_PX = 260

/**
 * Next x of the Closing Gale wall. Without a hold line it advances at `speed`. With one it
 * eases over the last GALE_EASE_PX down to `crawl` and keeps creeping at that pace past the
 * line, so the final stair closes on a timer instead of all at once (crawl 0 parks it there).
 */
export function advanceGale(x: number, speed: number, dt: number, holdX?: number, crawl = 0): number {
  if (dt <= 0 || speed <= 0) {
    return x
  }
  if (holdX === undefined) {
    return x + speed * dt
  }
  if (x >= holdX) {
    return x + crawl * dt
  }
  const ease = Math.min(1, (holdX - x) / GALE_EASE_PX)
  const pace = Math.max(crawl, speed * 0.15, speed * ease)
  return Math.min(holdX, x + pace * dt)
}

/** Seconds until the gale wall first reaches `targetX`, sampled at 60 fps (Infinity if never). */
export function galeArrival(
  targetX: number,
  start: number,
  speed: number,
  holdX?: number,
  crawl = 0,
  limit = 600,
): number {
  let x = start
  for (let t = 0; t <= limit; t += 1 / 60) {
    if (x >= targetX) {
      return t
    }
    x = advanceGale(x, speed, 1 / 60, holdX, crawl)
  }
  return Infinity
}
