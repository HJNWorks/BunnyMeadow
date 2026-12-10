import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { beforeEach, describe, expect, it } from "vitest"
import { storyClockChapters } from "../../src/modes/story/path"
import type { BoardView } from "../../src/core/leaderboard/boards"
import type { Db, Statement } from "./src/store"
import { handle, parseRun, type Env } from "./src/worker"

/** D1's statement API over node:sqlite, so the real SQL runs in tests. */
function sqliteDb(): Db {
  const db = new DatabaseSync(":memory:")
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"))
  const statement = (sql: string, args: (string | number | null)[] = []): Statement => ({
    bind: (...values) => statement(sql, values),
    first: async <T>() => (db.prepare(sql).get(...args) as T | undefined) ?? null,
    all: async <T>() => ({ results: db.prepare(sql).all(...args) as T[] }),
    run: async () => db.prepare(sql).run(...args),
  })
  return { prepare: (sql) => statement(sql) }
}

const ORIGIN = "https://hjnworks.github.io"
const [first, second] = storyClockChapters()[0]!.stations.map((s) => s.id) as [string, string]
const chapterOne = storyClockChapters()[0]!.stations.map((s) => s.id)
const A = "a".repeat(32)
const B = "b".repeat(32)

let env: Env
let clock = 0
const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const response = await handle(
    new Request(`https://board.test${path}`, {
      method,
      headers: { origin: ORIGIN, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
    () => new Date(Date.UTC(2026, 11, 10, 0, 0, clock++)).toISOString(),
  )
  return { status: response.status, json: (response.status === 204 ? null : await response.json()) as Record<string, unknown>, headers: response.headers }
}
const board = async (scope: string, player?: string) =>
  (await call("GET", `/v1/boards?scope=${scope}${player ? `&player=${player}` : ""}`)).json as BoardView
const story = (player: string, station: string, ms: number, name = 0) =>
  call("POST", "/v1/runs", { player, name, run: { kind: "story", station, ms } })

beforeEach(() => {
  env = { DB: sqliteDb(), ALLOWED_ORIGINS: `${ORIGIN},http://localhost:8080`, ADMIN_TOKEN: "secret" }
  clock = 0
})

describe("leaderboard worker", () => {
  it("keeps each player's best station time and ranks the fastest first", async () => {
    expect((await story(A, first, 40_000)).status).toBe(200)
    await story(A, first, 50_000)
    await story(B, first, 30_000, 17)
    const { rows } = await board(`story:${first}`, A)
    expect(rows.map((r) => [r.rank, r.value, r.mine])).toEqual([[1, 30_000, false], [2, 40_000, true]])
    expect(rows[0]!.name).toBe(17)
    expect(JSON.stringify(rows)).not.toContain(A)
  })

  it("sums a chapter only for players with every station", async () => {
    for (const station of chapterOne) {
      await story(A, station, 10_000)
    }
    await story(B, first, 5_000)
    await story(B, second, 5_000)
    const { rows } = await board("story:ch1")
    expect(rows).toHaveLength(1)
    expect(rows[0]!.value).toBe(10_000 * chapterOne.length)
  })

  it("keeps the longest Endless run per difficulty and shows the player's own row", async () => {
    const run = (player: string, meters: number) =>
      call("POST", "/v1/runs", { player, name: 3, run: { kind: "endless", difficulty: "hopper", meters, ms: 120_000, seed: 9 } })
    await run(A, 120)
    await run(A, 80)
    await run(B, 200)
    const { rows, me } = await board("endless:hopper", A)
    expect(rows.map((r) => r.value)).toEqual([200, 120])
    expect(me).toMatchObject({ rank: 2, value: 120, mine: true })
  })

  it("turns away bad runs, bad scopes and unknown origins", async () => {
    expect((await story(A, "nowhere", 40_000)).status).toBe(422)
    expect((await story(A, first, 100)).status).toBe(422)
    expect((await call("POST", "/v1/runs", { player: "x", name: 0, run: { kind: "story", station: first, ms: 9000 } })).status).toBe(400)
    expect((await call("GET", "/v1/boards?scope=story:nowhere")).status).toBe(400)
    const stranger = await call("GET", `/v1/boards?scope=story:${first}`, undefined, { origin: "https://evil.test" })
    expect(stranger.headers.get("access-control-allow-origin")).toBeNull()
    expect((await call("OPTIONS", "/v1/runs")).headers.get("access-control-allow-origin")).toBe(ORIGIN)
  })

  it("renames and removes a player, and lets the admin remove one", async () => {
    await story(A, first, 40_000)
    await story(B, first, 41_000)
    expect((await call("PATCH", `/v1/players/${A}`, { name: 200 })).status).toBe(200)
    expect((await board(`story:${first}`)).rows[0]!.name).toBe(200)
    expect((await call("DELETE", `/v1/players/${A}`)).status).toBe(200)
    expect((await call("DELETE", `/v1/admin/players/${B}`, undefined, { authorization: "Bearer wrong" })).status).toBe(401)
    expect((await call("DELETE", `/v1/admin/players/${B}`, undefined, { authorization: "Bearer secret" })).status).toBe(200)
    expect((await board(`story:${first}`)).rows).toEqual([])
  })

  it("answers 429 when the edge rate limit says so", async () => {
    env.LIMIT = { limit: async () => ({ success: false }) }
    expect((await story(A, first, 40_000)).status).toBe(429)
    expect((await call("GET", `/v1/boards?scope=story:${first}`)).status).toBe(200)
  })
})

describe("parseRun", () => {
  it("keeps only the fields of each kind", () => {
    expect(parseRun({ kind: "jump", difficulty: "sprout", meters: 4, ms: 9000, extra: 1 })).toEqual({ kind: "jump", difficulty: "sprout", meters: 4, ms: 9000 })
    expect(parseRun({ kind: "endless", difficulty: "sprout", meters: 4, ms: 9000 })).toBeNull()
    expect(parseRun({ kind: "story", station: 5, ms: 9000 })).toBeNull()
    expect(parseRun("story")).toBeNull()
  })
})
