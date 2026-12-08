import { describe, expect, it } from "vitest"
import de from "../../../data/i18n/de.json"
import en from "../../../data/i18n/en.json"
import zh from "../../../data/i18n/zh.json"
import { listItemLooks } from "./itemLooks"
import {
  blossomTrayLabel,
  DEW_SLOW_FACTOR,
  dewPhysicsTimeScale,
  GLOW_SPECS,
  PICKUP_FEEDBACK_SPECS,
  PICKUP_RESPAWN_DELAY_S,
  resetPlayerBuffsOnRespawn,
  tickPickupRespawnQueue,
} from "./pickupRules"

describe("pickupRules", () => {
  it("defines feedback specs for every item look and boss mooncake", () => {
    const ids = [...listItemLooks().map((look) => look.id), "boss_mooncake"]
    for (const id of ids) {
      expect(PICKUP_FEEDBACK_SPECS[id as keyof typeof PICKUP_FEEDBACK_SPECS], id).toBeDefined()
    }
  })

  it("slows physics world timeScale to 1 / 0.45 while dew is active and restores 1 at 0", () => {
    expect(dewPhysicsTimeScale(1.2)).toBeCloseTo(1 / DEW_SLOW_FACTOR, 5)
    expect(dewPhysicsTimeScale(0.01)).toBeCloseTo(1 / DEW_SLOW_FACTOR, 5)
    expect(dewPhysicsTimeScale(0)).toBe(1)
    expect(dewPhysicsTimeScale(-0.1)).toBe(1)
  })

  it("resets timed buffs and in-flight glide spend on respawn while keeping glide and unused charges", () => {
    const state = {
      dewSlow: 0.9,
      jumpBoost: 2.1,
      slowFall: 1.8,
      glide: true,
      glideCharges: 2,
      usedGlideCharge: true,
    }
    resetPlayerBuffsOnRespawn(state)
    expect(state.dewSlow).toBe(0)
    expect(state.jumpBoost).toBe(0)
    expect(state.slowFall).toBe(0)
    expect(state.usedGlideCharge).toBe(false)
    expect(state.glide).toBe(true)
    expect(state.glideCharges).toBe(2)
  })

  it("counts down pickup respawns deterministically with dt", () => {
    const queue = [
      { id: "star_grit", x: 100, y: 200, remaining: PICKUP_RESPAWN_DELAY_S.star_grit ?? 5 },
      { id: "heart_cake", x: 300, y: 400, remaining: PICKUP_RESPAWN_DELAY_S.heart_cake ?? 9 },
    ]
    const step1 = tickPickupRespawnQueue(queue, 3)
    expect(step1.due).toEqual([])
    expect(step1.pending.map((r) => r.remaining)).toEqual([2, 6])

    const step2 = tickPickupRespawnQueue(step1.pending, 2.5)
    expect(step2.due).toEqual([{ id: "star_grit", x: 100, y: 200 }])
    expect(step2.pending).toEqual([{ id: "heart_cake", x: 300, y: 400, remaining: 3.5 }])
  })

  it("gives well_silver, lantern, and sparkler distinct tints and boosted visibility above 0.55 baseline", () => {
    expect(GLOW_SPECS.well_silver.tint).not.toBe(GLOW_SPECS.lantern.tint)
    expect(GLOW_SPECS.sparkler.tint).not.toBe(GLOW_SPECS.lantern.tint)
    for (const spec of Object.values(GLOW_SPECS)) {
      expect(spec.alpha).toBeGreaterThan(0.55)
      expect(spec.scale).toBeGreaterThan(1)
    }
  })

  it("keeps the glide label readable when holding multiple blossom charges or permanent glide", () => {
    const tr = (key: string, vars?: Record<string, string | number>) => {
      const raw = (en as Record<string, string>)[key] ?? key
      return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? "")) : raw
    }
    expect(blossomTrayLabel(1, false, tr)).toBe("glide on")
    expect(blossomTrayLabel(2, false, tr)).toBe("Glide ×2")
    expect(blossomTrayLabel(1, true, tr)).toBe("Glide ×1")
  })

  it("keeps collectible HUD and workshop copy complete and accurate across all locales", () => {
    const requiredKeys = [
      "hud.glide.charges",
      "hud.buff.warmth",
      "hud.buff.star_grit",
      "hud.buff.elixir_crumb",
      "hud.buff.dew",
      "hud.buff.well_silver",
      "hud.buff.lantern",
      "hud.buff.sparkler",
      "hud.pickup.carrot",
      "hud.pickup.heal",
      "hud.pickup.full",
      "hud.pickup.glide_charge",
      "hud.pickup.glide",
      "hud.pickup.seed",
    ]
    for (const table of [en, de, zh] as Record<string, string>[]) {
      for (const key of requiredKeys) {
        expect(table[key], key).toBeTruthy()
      }
    }
    expect(en["workshop.item.mooncake.effect"]).toMatch(/Han/i)
    expect(en["workshop.item.mooncake.effect"]).toMatch(/Still Silver/i)
    expect(en["workshop.item.well_silver.effect"]).toMatch(/reflection|lips/i)
    expect(en["ach.KEEPSAKE_SET.desc"]).toMatch(/sixteen/i)
    expect(de["ach.KEEPSAKE_SET.desc"]).toMatch(/sechzehn/i)
    expect(zh["ach.KEEPSAKE_SET.desc"]).toMatch(/十六/)
  })
})
