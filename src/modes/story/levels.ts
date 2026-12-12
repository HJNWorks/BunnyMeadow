export type StoryBossDef = {
  kind: "fox_cart" | "heron" | "crane" | "gale" | "han" | "still" | "penghou" | "old_face"
  hitsNeeded?: number
  divesNeeded?: number
  x?: number
  y?: number
  /** Penghou: the heartwood room. Entering starts the fight, leaving before it settles resets it. */
  court?: { chunk: number; x: number; y: number; w: number; h: number }
  /** Penghou: open gold cuts Mei closes by touch. */
  cuts?: { chunk: number; x: number; y: number }[]
  /** Han: where his grown moon comes to rest. Mei jumps onto it to finish the station. */
  moonPad?: { chunk: number; x: number; y: number }
}

export type StoryLeftChase = {
  kind: "fox_cart" | "gale"
  startX: number
  y: number
  speed: number
  /** Gale only: world x where the wall drops from `speed` to `crawl`. */
  holdX?: number
  /** Gale only: px/s the wall keeps creeping past `holdX` (0 parks it there). */
  crawl?: number
}

export type MoonPoolDef = {
  chunk: number
  x: number
  y: number
  line?: string
}

export type StoryLevelDef = {
  id: string
  chapter?: "ch1" | "ch2" | "ch3"
  world: number
  index: number
  name: string
  chunks: string[]
  playerSpawn: { x: number; y: number }
  moonPool?: MoonPoolDef
  moonPools?: MoonPoolDef[]
  exit: { chunk: number; x: number; y: number }
  moonLine: string
  objective: string
  wallBounce?: boolean
  glide?: boolean
  tutorial?: boolean
  lowGravity?: boolean
  epilogue?: boolean
  noCheckpoint?: boolean
  height?: number
  sky?: string
  env?: string
  hour?: string
  weather?: string
  foxHu?: { startX: number; y: number; speed: number }
  cartFlag?: { x: number; y: number }
  leftChase?: StoryLeftChase
  boss?: StoryBossDef
  ride?: {
    w: number
    h: number
    speed: number
    waypoints: { chunk: number; x: number; y: number }[]
  }
}

const CHAPTER_RANK: Record<string, number> = { ch1: 1, ch2: 2, ch3: 3 }

function levelSortRank(level: StoryLevelDef): [number, number, number, string] {
  const ch = CHAPTER_RANK[level.chapter ?? "ch1"] ?? 99
  const world = (level.chapter ?? "ch1") === "ch1" && level.id.startsWith("moon_") ? 5 : level.world
  return [ch, world, level.index, level.id]
}

const levelModules = import.meta.glob<{ default: StoryLevelDef }>(
  "../../data/story/**/*.json",
  { eager: true },
)

const seenIds = new Set<string>()
const LEVELS: StoryLevelDef[] = Object.entries(levelModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([file, mod]) => {
    const def = mod.default
    const stem = file.replace(/^.*\//, "").replace(/\.json$/, "")
    if (def.id !== stem) {
      throw new Error(`Story level filename/id mismatch in ${file}: file "${stem}" !== id "${def.id}"`)
    }
    if (seenIds.has(def.id)) {
      throw new Error(`Duplicate story level id "${def.id}" in ${file}`)
    }
    seenIds.add(def.id)
    return def
  })
  .sort((a, b) => {
    const [ac, aw, ai, aid] = levelSortRank(a)
    const [bc, bw, bi, bid] = levelSortRank(b)
    return ac - bc || aw - bw || ai - bi || aid.localeCompare(bid)
  })

export function listStoryLevels(): StoryLevelDef[] {
  return [...LEVELS]
}

export function listWorld1Levels(): StoryLevelDef[] {
  return LEVELS.filter((level) => level.world === 1)
}

export function getStoryLevel(id: string): StoryLevelDef | undefined {
  return LEVELS.find((level) => level.id === id)
}

export function cloneMoonPool(pool: MoonPoolDef): MoonPoolDef {
  const next: MoonPoolDef = { chunk: pool.chunk, x: pool.x, y: pool.y }
  if (pool.line) {
    next.line = pool.line
  }
  return next
}

export function poolsOf(def: Pick<StoryLevelDef, "moonPool" | "moonPools">): MoonPoolDef[] {
  if (def.moonPools) {
    return def.moonPools.map((pool) => cloneMoonPool(pool))
  }
  if (def.moonPool) {
    return [cloneMoonPool(def.moonPool)]
  }
  return []
}
