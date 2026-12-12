import type { SaveV1 } from "../../core/save"
import { ChunkAssembler } from "../../systems/ChunkAssembler"
import { getStoryLevel } from "./levels"

/** What a level holds, counted from its chunks: carrots on the line and whether a seed hides in it. */
export type LevelHaul = { carrots: number; seed: boolean }

const assembler = new ChunkAssembler()
const hauls = new Map<string, LevelHaul>()

export function levelHaul(levelId: string): LevelHaul {
  const hit = hauls.get(levelId)
  if (hit) {
    return hit
  }
  let carrots = 0
  let seed = false
  for (const id of getStoryLevel(levelId)?.chunks ?? []) {
    const chunk = assembler.getChunk(id)
    carrots += chunk?.carrots?.length ?? 0
    for (const item of chunk?.items ?? []) {
      carrots += item.id === "carrot" ? 1 : 0
      seed ||= item.id === "osmanthus_seed"
    }
  }
  const haul = { carrots, seed }
  hauls.set(levelId, haul)
  return haul
}

/**
 * Lantern mark for a level: 0 not cleared, 1 bronze (cleared), 2 silver, 3 gold.
 * Silver and gold each take one more of "every carrot" and "the seed". A level with no
 * seed counts the seed as found, so its gold is "cleared with every carrot".
 */
export function lanternMark(save: SaveV1, levelId: string): 0 | 1 | 2 | 3 {
  const story = save.progress.story
  if (!story.cleared.includes(levelId)) {
    return 0
  }
  const haul = levelHaul(levelId)
  const allCarrots = (story.carrots[levelId] ?? 0) >= haul.carrots
  const seed = !haul.seed || story.keepsakes.includes(levelId)
  return (1 + (allCarrots ? 1 : 0) + (seed ? 1 : 0)) as 1 | 2 | 3
}
