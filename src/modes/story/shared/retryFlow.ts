/**
 * What happens when Mei is lost. A slip on the path is undone at once: a short fade and
 * she is back at the last Moon Pool. A boss keeps its Retry card, because the fight starts
 * over and the player should choose the moment. No Phaser here, so tests can load it.
 */
export type BossWatch = {
  kind: string
  /** The fight has started: Mei is in the court, or the station is the fight. */
  begun: boolean
  /** The boss is done with her. */
  settled: boolean
}

export type RetryFlow = "quick" | "card"

export const RETRY_FADE = { outMs: 140, inMs: 240 } as const

export function bossIsOpen(boss: BossWatch | null): boolean {
  return !!boss && boss.begun && !boss.settled
}

export function retryFlow(boss: BossWatch | null): RetryFlow {
  return bossIsOpen(boss) ? "card" : "quick"
}

/** Chases are run, not fought in a court: the camera may still look ahead in them. */
export function isCourtFight(boss: BossWatch | null): boolean {
  return bossIsOpen(boss) && boss!.kind !== "gale" && boss!.kind !== "fox_cart"
}
