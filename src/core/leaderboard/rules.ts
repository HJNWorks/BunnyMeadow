import endlessData from "../../data/endless.json"
import { JUMP } from "../../modes/story/shared/jumpModel"
import { BOOST_VY, PX_PER_METER } from "../../modes/tasks/jumpWorld"
import type { AccessibilitySettings } from "../save"
import { DIFFICULTIES, type BoardRun, type StoryChapter } from "./boards"

/** Shared by the game and the leaderboard Worker. Bounds stay generous: they stop typos, not cheats. */

export const STORY_MIN_MS = 3_000
export const STORY_MAX_MS = 60 * 60_000
export const RUN_MAX_MS = 6 * 60 * 60_000
const SLACK_M = 20

/** Endless counts metres as world px over this. */
const ENDLESS_PX_PER_M = endlessData.meterPerPx as number
/** Twice dash speed across, twice the boost bounce up: faster than any real run. */
const MAX_ACROSS_PX_S = JUMP.dash * 2
const MAX_UP_PX_S = Math.abs(BOOST_VY) * 2

const whole = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= min && n <= max

/** Null when the run could be real, else a short reason. */
export function checkRun(run: BoardRun, chapters: readonly StoryChapter[]): string | null {
  if (run.kind === "story") {
    if (!chapters.some((c) => c.stations.includes(run.station))) {
      return "unknown station"
    }
    return whole(run.ms, STORY_MIN_MS, STORY_MAX_MS) ? null : "time out of range"
  }
  if (!DIFFICULTIES.includes(run.difficulty)) {
    return "unknown difficulty"
  }
  if (!whole(run.ms, 1_000, RUN_MAX_MS) || !whole(run.meters, 1, 1_000_000)) {
    return "run out of range"
  }
  const reach =
    run.kind === "endless"
      ? ((run.ms / 1000) * MAX_ACROSS_PX_S) / ENDLESS_PX_PER_M
      : ((run.ms / 1000) * MAX_UP_PX_S) / PX_PER_METER
  if (run.meters > reach + SLACK_M) {
    return "too far for the time"
  }
  if (run.kind === "endless" && !whole(run.seed, 0, 2 ** 32 - 1)) {
    return "bad seed"
  }
  return null
}

export type ShareSettings = {
  shareTimes?: boolean
  accessibility: Pick<AccessibilitySettings, "invincible" | "slowTime" | "autoDash">
  difficultyOverrides: Record<string, number>
}

/** A run goes to the global board only with sharing on, no assists, no custom tuning, no dev tools or editor. */
export function eligible(settings: ShareSettings, context: { dev: boolean; editor: boolean }): boolean {
  const a = settings.accessibility
  return (
    settings.shareTimes === true &&
    !a.invincible &&
    !a.slowTime &&
    !a.autoDash &&
    Object.keys(settings.difficultyOverrides).length === 0 &&
    !context.dev &&
    !context.editor
  )
}
