import { boardKey, boardValue, lowerWins, type BoardRow, type BoardRun, type BoardView, type Scope } from "../../../src/core/leaderboard/boards"
import { nameTag } from "../../../src/core/leaderboard/names"

/** The part of Cloudflare D1 the board uses. Tests back it with node:sqlite. */
export interface Db {
  prepare(sql: string): Statement
}
export interface Statement {
  bind(...values: (string | number | null)[]): Statement
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
  run(): Promise<unknown>
}

const LIMIT = 20

export async function saveRun(db: Db, player: string, name: number, run: BoardRun, at: string): Promise<void> {
  const board = boardKey(run)
  const better = lowerWins(board) ? "<" : ">"
  await db
    .prepare(
      `INSERT INTO runs (player, board, value, name, seed, at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (player, board) DO UPDATE SET value = excluded.value, seed = excluded.seed, at = excluded.at
       WHERE excluded.value ${better} runs.value`,
    )
    .bind(player, board, boardValue(run), name, run.kind === "endless" ? run.seed : null, at)
    .run()
  await db.prepare("UPDATE runs SET name = ? WHERE player = ?").bind(name, player).run()
}

type Ranked = { player: string; name: number; value: number; at: string; rank: number }

/**
 * Top rows for a scope, plus the asking player's own row when it falls outside them. A sum scope
 * lists only players with a best on every board in it. Ties go to whoever got there first.
 */
export async function topRows(db: Db, scope: Scope, player?: string): Promise<BoardView> {
  const boards = scope.kind === "single" ? [scope.board] : [...scope.boards]
  if (boards.length === 0 || boards.length > 90) {
    return { rows: [], me: null }
  }
  const dir = lowerWins(boards[0]!) ? "ASC" : "DESC"
  const marks = boards.map(() => "?").join(", ")
  const ranked = `
    WITH sums AS (
      SELECT player, MAX(name) AS name, SUM(value) AS value, MAX(at) AS at
      FROM runs WHERE board IN (${marks}) GROUP BY player HAVING COUNT(*) = ${boards.length}
    ),
    ranked AS (SELECT *, ROW_NUMBER() OVER (ORDER BY value ${dir}, at ASC) AS rank FROM sums)`
  const top = await db.prepare(`${ranked} SELECT * FROM ranked ORDER BY rank LIMIT ${LIMIT}`).bind(...boards).all<Ranked>()
  const shown = (row: Ranked): BoardRow => ({
    rank: row.rank,
    name: row.name,
    tag: nameTag(row.player),
    value: row.value,
    at: row.at,
    mine: row.player === player,
  })
  const rows = top.results.map(shown)
  let me: BoardRow | null = rows.find((row) => row.mine) ?? null
  if (player && !me) {
    const own = await db.prepare(`${ranked} SELECT * FROM ranked WHERE player = ?`).bind(...boards, player).first<Ranked>()
    me = own ? shown(own) : null
  }
  return { rows, me }
}

export async function renamePlayer(db: Db, player: string, name: number): Promise<void> {
  await db.prepare("UPDATE runs SET name = ? WHERE player = ?").bind(name, player).run()
}

export async function removePlayer(db: Db, player: string): Promise<void> {
  await db.prepare("DELETE FROM runs WHERE player = ?").bind(player).run()
}
