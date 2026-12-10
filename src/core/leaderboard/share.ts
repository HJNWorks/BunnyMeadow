import { devToolsEnabled } from "../devTools"
import { getPlatform } from "../platform"
import type { SaveV1 } from "../save"
import type { BoardRun } from "./boards"
import { storyClockChapters } from "../../modes/story/path"
import { newPlayerId, randomName } from "./names"
import { checkRun, eligible } from "./rules"

/**
 * Sends a finished run to the global board when the player shares and the run is plain (see
 * `eligible`). Fire and forget: the run is already saved locally, and a failed send changes nothing.
 */
export function shareRun(save: SaveV1, run: BoardRun, context: { editor?: boolean } = {}): void {
  const board = getPlatform().leaderboard
  if (!board.available || !save.player.boardId) {
    return
  }
  if (!eligible(save.settings, { dev: devToolsEnabled(), editor: context.editor === true })) {
    return
  }
  const chapters = storyClockChapters().map((c) => ({ id: c.id, stations: c.stations.map((s) => s.id) }))
  if (checkRun(run, chapters) !== null) {
    return
  }
  void board.submit(save.player.boardId, save.player.boardName, run)
}

/** Turning sharing on makes the player id and a first name once; turning it off keeps them. */
export function setSharing(save: SaveV1, on: boolean): void {
  save.settings.shareTimes = on
  if (on && !save.player.boardId) {
    save.player.boardId = newPlayerId()
    save.player.boardName = randomName()
  }
}
