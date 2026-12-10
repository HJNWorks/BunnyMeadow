import type { BoardRun, BoardView } from "../leaderboard/boards"

export interface SaveStore {
  read(key: string): Promise<string | null>
  write(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
  listKeys(prefix?: string): Promise<string[]>
}

export interface Achievements {
  unlock(id: string): Promise<boolean>
  isUnlocked(id: string): Promise<boolean>
  listUnlocked(): Promise<string[]>
}

export interface WindowControl {
  setFullscreen(enabled: boolean): Promise<void>
  isFullscreen(): boolean
  quit(): void
}

export interface Presence {
  set(status: string): void
  clear(): void
}

/** The opt-in global board. Every call settles: null or false when the board cannot be reached. */
export interface Leaderboard {
  /** False when this build has no board server. The global view stays hidden then. */
  readonly available: boolean
  submit(player: string, name: number, run: BoardRun): Promise<boolean>
  top(scope: string, player?: string): Promise<BoardView | null>
  rename(player: string, name: number): Promise<boolean>
  remove(player: string): Promise<boolean>
}

export interface Platform {
  readonly kind: "web" | "desktop"
  readonly save: SaveStore
  readonly achievements: Achievements
  readonly window: WindowControl
  readonly presence: Presence
  readonly leaderboard: Leaderboard
}
