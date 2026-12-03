export type ChunkId = string

export type BreakSource = "beam" | "stand" | "land" | "still"

export type BreakSpec = {
  profile: string
  hp?: number
  sources?: BreakSource[]
  /** Seconds until a broken object grows back by itself (Cassia healing bark). */
  regrow?: number
}

export type PadSurface = "default" | "slick"

export type ChunkRect = {
  x: number
  y: number
  w: number
  h: number
  break?: BreakSpec
  env?: string
  surface?: PadSurface
  /** Walls only: collision with no hedge or column art (a gate lintel behind a moon door). */
  hidden?: boolean
  /** Quiet Wells: a real ledge left in the dark until well silver lights it. Solid either way. */
  dim?: boolean
  asset?: "ground" | "hedge" | "bridge" | "log" | "pool" | "exit" | "rim" | "bowl" | "wound" | "cave" | "ice" | "chime" | "raft" | "skin" | "reed" | "pin" | "cliff" | "blossom" | "branch" | "trunk"
}

export type PlaceableTrigger = {
  kind: "proximity"
  radius: number
}

export type ChunkEnemySpawn = { id: string; x: number; y: number }

export type ChunkEnemySlot = { x: number; y: number; allow: string[]; minTier: number }

export type ChunkItemSlot = { x: number; y: number; allow: string[]; minTier: number }

export type ChunkMover = ChunkRect & {
  axis: "x" | "y"
  amplitude: number
  speed: number
  tint?: number
  kind?: "log" | "bridge" | "pestle" | "roller" | "screen" | "raft" | "bark" | "ford" | "cloud"
  phase?: number
}

export type ChunkHazard = ChunkRect & {
  kind: "water" | "tide" | "dust" | "drop"
  /** Drop hazard: what hangs at the top of the rect and falls its height. */
  drop?: "fruit" | "stalactite"
  current?: number
  /** Dust Sea tide: upward push in px/s. */
  lift?: number
  /** Dust Sea tide: seconds per breath. 0 or absent = always on. */
  period?: number
  /** 0–1 offset into the breath. */
  phase?: number
  trigger?: PlaceableTrigger
}

export type ChunkCarrot = { x: number; y: number }

export type ChunkItem = { id: string; x: number; y: number }

export type EndlessEnv =
  | "meadow"
  | "orchard"
  | "bamboo"
  | "riverbank"
  | "lantern"
  | "osmanthus"

export type ChunkEndlessMeta = {
  env: EndlessEnv
  tier: number
  entryY: number
  exitY: number
  bridgeTo?: EndlessEnv
}

export type ChunkDef = {
  id: string
  width: number
  height: number
  groundY: number
  platforms: ChunkRect[]
  walls: ChunkRect[]
  ceilings?: ChunkRect[]
  enemies?: ChunkEnemySpawn[]
  enemySlots?: ChunkEnemySlot[]
  movers?: ChunkMover[]
  hazards?: ChunkHazard[]
  carrots?: ChunkCarrot[]
  items?: ChunkItem[]
  decor?: AssembledDecor[]
  itemSlots?: ChunkItemSlot[]
  endless?: ChunkEndlessMeta
  color: string
}

export type AssembledRect = ChunkRect & {
  kind: "platform" | "wall" | "ceiling"
  asset?: "ground" | "hedge" | "bridge" | "log" | "pool" | "exit" | "rim" | "bowl" | "wound" | "cave" | "ice" | "chime" | "raft" | "skin" | "reed" | "pin" | "cliff" | "blossom" | "branch" | "trunk"
  rotation?: number
}

export type AssembledDecor = {
  kind:
    | "hedge"
    | "vine"
    | "grass"
    | "lantern"
    | "log"
    | "burrow"
    | "kit"
    | "falseMouth"
    | "rim"
    | "bowl"
    | "wound"
    | "cave"
    | "column"
    | "trough"
    | "rack"
    | "mortar"
    | "moonDoor"
    | "chimeFrame"
    | "crater"
    | "mast"
    | "heartwood"
    | "reflection"
    | "stalactite"
    | "wellhead"
    | "toad"
    | "dewPlate"
  x: number
  y: number
  w: number
  h: number
  rotation?: number
  asset?: string
  trigger?: PlaceableTrigger
  break?: BreakSpec
  env?: string
}

export type AssembledEnemy = ChunkEnemySpawn & { worldX: number; worldY: number }

export type AssembledMover = ChunkMover & { worldX: number; worldY: number }

export type AssembledHazard = ChunkHazard & { worldX: number; worldY: number }

export type AssembledCarrot = ChunkCarrot & { worldX: number; worldY: number }

export type AssembledItem = ChunkItem & { worldX: number; worldY: number }

export type AssembledLevel = {
  width: number
  height: number
  chunks: ChunkId[]
  platforms: AssembledRect[]
  enemies: AssembledEnemy[]
  movers: AssembledMover[]
  hazards: AssembledHazard[]
  carrots: AssembledCarrot[]
  items: AssembledItem[]
  decor: AssembledDecor[]
  chunkOrigins: number[]
  colors: { x: number; width: number; color: string }[]
}

const storyModules = import.meta.glob<{ default: ChunkDef }>(
  "../data/chunks/*.json",
  { eager: true },
)

const endlessModules = import.meta.glob<{ default: ChunkDef }>(
  "../data/chunks/endless/*.json",
  { eager: true },
)

const REGISTRY: Record<string, ChunkDef> = {}

function registerChunk(file: string, def: ChunkDef): void {
  const stem = file.replace(/^.*\//, "").replace(/\.json$/, "")
  if (def.id !== stem) {
    throw new Error(`Chunk filename/id mismatch in ${file}: file "${stem}" !== id "${def.id}"`)
  }
  if (REGISTRY[def.id]) {
    throw new Error(`Duplicate chunk id "${def.id}" in ${file}`)
  }
  REGISTRY[def.id] = def
}

for (const [file, mod] of Object.entries(storyModules).sort(([a], [b]) => a.localeCompare(b))) {
  registerChunk(file, mod.default)
}

export const ENDLESS_CHUNKS: ChunkDef[] = []
for (const [file, mod] of Object.entries(endlessModules).sort(([a], [b]) => a.localeCompare(b))) {
  const def = mod.default
  registerChunk(file, def)
  if (def.endless) {
    ENDLESS_CHUNKS.push(def)
  }
}

export class ChunkAssembler {
  getChunk(id: ChunkId): ChunkDef | undefined {
    return REGISTRY[id]
  }

  assemble(ids: ChunkId[]): AssembledLevel {
    const platforms: AssembledRect[] = []
    const enemies: AssembledEnemy[] = []
    const movers: AssembledMover[] = []
    const hazards: AssembledHazard[] = []
    const carrots: AssembledCarrot[] = []
    const items: AssembledItem[] = []
    const decor: AssembledDecor[] = []
    const chunkOrigins: number[] = []
    const colors: { x: number; width: number; color: string }[] = []
    let x = 0
    let height = 1080

    for (const id of ids) {
      const chunk = REGISTRY[id]
      if (!chunk) {
        continue
      }
      chunkOrigins.push(x)
      height = Math.max(height, chunk.height)
      colors.push({ x, width: chunk.width, color: chunk.color })
      for (const p of chunk.platforms) {
        const slick = p.surface === "slick"
        platforms.push({
          x: x + p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          kind: "platform",
          asset: p.asset ?? (slick ? "ice" : "ground"),
          surface: slick ? "slick" : p.surface,
          env: p.env,
          break: p.break,
          dim: p.dim,
        })
      }
      for (const w of chunk.walls) {
        platforms.push({
          x: x + w.x,
          y: w.y,
          w: w.w,
          h: w.h,
          kind: "wall",
          asset: "hedge",
          break: w.break,
          hidden: w.hidden,
        })
        if (w.hidden) {
          continue
        }
        decor.push({
          kind: "hedge",
          x: x + w.x,
          y: w.y,
          w: w.w,
          h: w.h,
          rotation: 0,
          asset: "hedge",
        })
      }
      for (const c of chunk.ceilings ?? []) {
        platforms.push({
          x: x + c.x,
          y: c.y,
          w: c.w,
          h: c.h,
          kind: "ceiling",
          asset: "cave",
          break: c.break,
        })
      }
      for (const e of chunk.enemies ?? []) {
        enemies.push({
          id: e.id,
          x: e.x,
          y: e.y,
          worldX: x + e.x,
          worldY: e.y,
        })
      }
      for (const m of chunk.movers ?? []) {
        movers.push({
          ...m,
          worldX: x + m.x,
          worldY: m.y,
        })
      }
      for (const h of chunk.hazards ?? []) {
        hazards.push({
          ...h,
          worldX: x + h.x,
          worldY: h.y,
        })
      }
      for (const c of chunk.carrots ?? []) {
        carrots.push({
          ...c,
          worldX: x + c.x,
          worldY: c.y,
        })
      }
      for (const item of chunk.items ?? []) {
        items.push({
          ...item,
          worldX: x + item.x,
          worldY: item.y,
        })
      }
      for (const piece of chunk.decor ?? []) {
        decor.push({
          ...piece,
          x: x + piece.x,
        })
      }
      x += chunk.width
    }

    return {
      width: x,
      height,
      chunks: [...ids],
      platforms,
      enemies,
      movers,
      hazards,
      carrots,
      items,
      decor,
      chunkOrigins,
      colors,
    }
  }

  worldPoint(
    assembled: AssembledLevel,
    anchor: { chunk: number; x: number; y: number },
  ): { x: number; y: number } {
    const origin = assembled.chunkOrigins[anchor.chunk] ?? 0
    return { x: origin + anchor.x, y: anchor.y }
  }
}
