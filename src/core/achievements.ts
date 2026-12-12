import achievementsData from "../data/achievements.json"
import { getPlatform } from "./platform"
import type { SaveV1 } from "./save"
import { allMeadowMapsUnlocked } from "./unlocks"

export type AchievementDef = { id: string; name: string; description: string; planned?: boolean }

export const KEEPSAKE_TOTAL = 16
/** One hidden blossom per story map painting. */
export const MAP_BLOSSOM_TOTAL = 3

const CLEARED_BY: Record<string, string> = {
  WORLD1_CLEAR: "w1_3_cart_chase",
  FOX_FOILED: "w1_3_cart_chase",
  WORLD2_CLEAR: "w2_3_raft_gauntlet",
  WORLD3_CLEAR: "w3_3_crane_summit",
  CRANE_FRIEND: "w3_3_crane_summit",
  WORLD4_CLEAR: "w4_3_closing_gale",
  MOON_RETURN: "moon_guanghan",
  CH2_CLEAR: "ch2_silver_3_one_pool",
  CH3_CLEAR: "ch3_pool_1_court",
}

/** Achievements that can be earned today. Planned ones stay in the data, off the list. */
export function listAchievements(): AchievementDef[] {
  return (achievementsData.achievements as AchievementDef[]).filter((item) => !item.planned)
}

/** Every achievement the save itself proves, so old saves catch up on load. */
export function earnedFromSave(save: SaveV1): string[] {
  const { story, endlessBest, pantryLevel } = save.progress
  const earned = Object.entries(CLEARED_BY)
    .filter(([, station]) => story.cleared.includes(station))
    .map(([id]) => id)
  const seeds = story.keepsakes.length
  if (seeds >= 1) earned.push("KEEPSAKE_FIRST")
  if (seeds >= 8) earned.push("KEEPSAKE_EIGHT")
  if (seeds >= KEEPSAKE_TOTAL) earned.push("KEEPSAKE_SET")
  if (new Set(story.mapBlossoms).size >= MAP_BLOSSOM_TOTAL) earned.push("MAP_BLOSSOMS")
  if (endlessBest >= 1000) earned.push("ENDLESS_1K")
  if (pantryLevel >= 5) earned.push("PANTRY_5")
  if (allMeadowMapsUnlocked(save)) earned.push("ALL_MAPS")
  return earned
}

export async function awardAchievement(save: SaveV1, id: string): Promise<void> {
  if (!save.progress.achievements.includes(id)) {
    save.progress.achievements.push(id)
  }
  try {
    await getPlatform().achievements.unlock(id)
  } catch {
    // The save holds it too. A full or blocked store must not stop the game.
  }
}

export async function syncAchievements(save: SaveV1): Promise<void> {
  for (const id of earnedFromSave(save)) {
    if (!save.progress.achievements.includes(id)) {
      await awardAchievement(save, id)
    }
  }
}

/** Soft Landing: a real level, finished without a lost heart or a restart, with damage on. */
export function earnsPerfectHearts(run: { world: number; stumbled: boolean; invincible: boolean }): boolean {
  return run.world > 0 && !run.stumbled && !run.invincible
}
