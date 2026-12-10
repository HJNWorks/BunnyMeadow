import type { DifficultyId } from "../save"

/** Shared by the game and the leaderboard Worker. No Phaser and no DOM here. */

export const DIFFICULTIES: readonly DifficultyId[] = ["sprout", "hopper", "wildhare", "moonlit", "hardcore"]

/** One finished run as the client sends it. Story values are ms, the others metres. */
export type BoardRun =
  | { kind: "story"; station: string; ms: number }
  | { kind: "endless"; difficulty: DifficultyId; meters: number; ms: number; seed: number }
  | { kind: "jump"; difficulty: DifficultyId; meters: number; ms: number }

/** A board row as anyone may see it: never the player id, which is the only key to rename or remove. */
export type BoardRow = { rank: number; name: number; tag: string; value: number; at: string; mine: boolean }

/** The top rows of a scope, plus the asking player's own row when it falls outside them. */
export type BoardView = { rows: BoardRow[]; me: BoardRow | null }

/** What one stored row ranks: Story stores ms per station, the others metres per difficulty. */
export function boardKey(run: BoardRun): string {
  return run.kind === "story" ? `story:${run.station}` : `${run.kind}:${run.difficulty}`
}

export function boardValue(run: BoardRun): number {
  return run.kind === "story" ? run.ms : run.meters
}

/** Story keeps the fastest time, the others the longest distance. */
export function lowerWins(board: string): boolean {
  return board.startsWith("story:")
}

export type StoryChapter = { id: string; stations: readonly string[] }

/**
 * A view the board can show. `story:total` and `story:<chapter>` sum each player's station
 * bests and list only players with every station in the scope, like the local Story times.
 */
export type Scope =
  | { kind: "single"; board: string }
  | { kind: "sum"; boards: readonly string[] }

export function parseScope(scope: string, chapters: readonly StoryChapter[]): Scope | null {
  const [kind, rest] = scope.split(":", 2) as [string, string | undefined]
  if (!rest) {
    return null
  }
  if (kind === "endless" || kind === "jump") {
    return (DIFFICULTIES as readonly string[]).includes(rest) ? { kind: "single", board: scope } : null
  }
  if (kind !== "story") {
    return null
  }
  const stationsOf = (list: readonly StoryChapter[]): string[] => list.flatMap((c) => c.stations.map((s) => `story:${s}`))
  if (rest === "total") {
    return { kind: "sum", boards: stationsOf(chapters) }
  }
  const chapter = chapters.find((c) => c.id === rest)
  if (chapter) {
    return { kind: "sum", boards: stationsOf([chapter]) }
  }
  return chapters.some((c) => c.stations.includes(rest)) ? { kind: "single", board: scope } : null
}
