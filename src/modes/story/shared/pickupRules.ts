export const DEW_SLOW_FACTOR = 0.45
export const DEW_DURATION_S = 1.2
export const JUMP_BOOST_DURATION_S = 2.5
export const SLOW_FALL_DURATION_S = 2.5
export const GLOW_DURATION_S = 1.6

export type GlowKind = "well_silver" | "lantern" | "sparkler"

export type GlowVisualSpec = {
  tint: number
  alpha: number
  scale: number
  ringColor: number
  rimColor: number
}

export const GLOW_SPECS: Record<GlowKind, GlowVisualSpec> = {
  well_silver: {
    tint: 0x9ec8f0,
    alpha: 0.92,
    scale: 1.25,
    ringColor: 0xd8ecff,
    rimColor: 0x243b52,
  },
  lantern: {
    tint: 0xffe08a,
    alpha: 1,
    scale: 1.3,
    ringColor: 0xffe498,
    rimColor: 0x5c3416,
  },
  sparkler: {
    tint: 0xffa652,
    alpha: 1,
    scale: 1.35,
    ringColor: 0xffc472,
    rimColor: 0x622410,
  },
}

export function isGlowKind(value: string | null | undefined): value is GlowKind {
  return value === "well_silver" || value === "lantern" || value === "sparkler"
}

export type PickupFeedbackKind =
  | "carrot"
  | "mooncake"
  | "heart_cake"
  | "boss_mooncake"
  | "osmanthus_blossom"
  | "osmanthus_seed"
  | "dew"
  | "sparkler"
  | "lantern"
  | "star_grit"
  | "elixir_crumb"
  | "well_silver"
  | "glide"

export type PickupFeedbackSpec = {
  sfx: "pickup" | "pickup_heal" | "pickup_buff" | "pickup_glow" | "pickup_seed"
  ringColor: number
  rimColor: number
  moteColor: number
  textColor: string
  motes: number
  motion: "pop" | "rise" | "burst" | "ripple"
}

export const PICKUP_FEEDBACK_SPECS: Record<PickupFeedbackKind, PickupFeedbackSpec> = {
  carrot: {
    sfx: "pickup",
    ringColor: 0xf4943a,
    rimColor: 0x4b240c,
    moteColor: 0xffb85c,
    textColor: "#ffe4b8",
    motes: 6,
    motion: "pop",
  },
  mooncake: {
    sfx: "pickup_heal",
    ringColor: 0xf4c84a,
    rimColor: 0x52340a,
    moteColor: 0xffe694,
    textColor: "#fff0b8",
    motes: 8,
    motion: "rise",
  },
  heart_cake: {
    sfx: "pickup_heal",
    ringColor: 0xf28894,
    rimColor: 0x541a24,
    moteColor: 0xffc0c8,
    textColor: "#ffd8de",
    motes: 8,
    motion: "rise",
  },
  boss_mooncake: {
    sfx: "pickup_buff",
    ringColor: 0xffd25a,
    rimColor: 0x5a3408,
    moteColor: 0xfff0a8,
    textColor: "#fff2b2",
    motes: 10,
    motion: "burst",
  },
  osmanthus_blossom: {
    sfx: "pickup_buff",
    ringColor: 0xf6c4de,
    rimColor: 0x4d2238,
    moteColor: 0xffe49c,
    textColor: "#ffeaf4",
    motes: 8,
    motion: "rise",
  },
  osmanthus_seed: {
    sfx: "pickup_seed",
    ringColor: 0xf4cc58,
    rimColor: 0x3b2408,
    moteColor: 0xfff2b2,
    textColor: "#fff2b6",
    motes: 10,
    motion: "burst",
  },
  dew: {
    sfx: "pickup_buff",
    ringColor: 0x72c8ec,
    rimColor: 0x16384c,
    moteColor: 0xc8f0ff,
    textColor: "#d6f4ff",
    motes: 8,
    motion: "ripple",
  },
  sparkler: {
    sfx: "pickup_glow",
    ringColor: 0xff9a44,
    rimColor: 0x5a200c,
    moteColor: 0xffe07a,
    textColor: "#ffe2a6",
    motes: 12,
    motion: "burst",
  },
  lantern: {
    sfx: "pickup_glow",
    ringColor: 0xffc454,
    rimColor: 0x542c0c,
    moteColor: 0xffe698,
    textColor: "#ffebb2",
    motes: 8,
    motion: "rise",
  },
  star_grit: {
    sfx: "pickup_buff",
    ringColor: 0x9cc4ec,
    rimColor: 0x1d324c,
    moteColor: 0xe6f2ff,
    textColor: "#e4f2ff",
    motes: 9,
    motion: "rise",
  },
  elixir_crumb: {
    sfx: "pickup_buff",
    ringColor: 0xecc054,
    rimColor: 0x4c340a,
    moteColor: 0xfff0b0,
    textColor: "#fff0ba",
    motes: 8,
    motion: "pop",
  },
  well_silver: {
    sfx: "pickup_glow",
    ringColor: 0xa8d0f2,
    rimColor: 0x1c3248,
    moteColor: 0xe8f4ff,
    textColor: "#e6f4ff",
    motes: 9,
    motion: "ripple",
  },
  glide: {
    sfx: "pickup_buff",
    ringColor: 0x8ec4ec,
    rimColor: 0x1a344c,
    moteColor: 0xe2f2ff,
    textColor: "#e2f2ff",
    motes: 8,
    motion: "rise",
  },
}

export function getPickupFeedbackSpec(id: string): PickupFeedbackSpec {
  return PICKUP_FEEDBACK_SPECS[id as PickupFeedbackKind] ?? PICKUP_FEEDBACK_SPECS.carrot
}

/** Phaser Arcade Physics `world.timeScale` is a divisor: > 1 slows simulation. */
export function dewPhysicsTimeScale(dewSlow: number): number {
  return dewSlow > 0 ? 1 / DEW_SLOW_FACTOR : 1
}

export type RespawnablePlayerBuffs = {
  dewSlow: number
  jumpBoost: number
  slowFall: number
  glide: boolean
  glideCharges: number
  usedGlideCharge: boolean
}

/**
 * On death respawn, clear timed buffs and any in-flight glide spend so landing on the
 * checkpoint never steals an unused blossom charge. Keep station-long `glide` and
 * unused `glideCharges`.
 */
export function resetPlayerBuffsOnRespawn(state: RespawnablePlayerBuffs): void {
  state.dewSlow = 0
  state.jumpBoost = 0
  state.slowFall = 0
  state.usedGlideCharge = false
}

export const PICKUP_RESPAWN_DELAY_S: Partial<Record<string, number>> = {
  heart_cake: 9,
  star_grit: 5,
  elixir_crumb: 5,
  well_silver: 5,
}

export type PendingPickupRespawn = {
  id: string
  x: number
  y: number
  remaining: number
}

export function tickPickupRespawnQueue(
  queue: PendingPickupRespawn[],
  dt: number,
): { due: { id: string; x: number; y: number }[]; pending: PendingPickupRespawn[] } {
  const due: { id: string; x: number; y: number }[] = []
  const pending: PendingPickupRespawn[] = []
  for (const row of queue) {
    const next = row.remaining - dt
    if (next <= 0) {
      due.push({ id: row.id, x: row.x, y: row.y })
    } else {
      pending.push({ ...row, remaining: next })
    }
  }
  return { due, pending }
}

export function blossomTrayLabel(
  charges: number,
  hasPermanentGlide: boolean,
  translate: (key: string, vars?: Record<string, string | number>) => string,
): string {
  if (charges > 1 || hasPermanentGlide) {
    return translate("hud.glide.charges", { n: charges })
  }
  return translate("hud.glide.on")
}
