import { DIFFICULTIES, parseScope, type BoardRun, type StoryChapter } from "../../../src/core/leaderboard/boards"
import { isName, isPlayerId } from "../../../src/core/leaderboard/names"
import { checkRun } from "../../../src/core/leaderboard/rules"
import type { DifficultyId } from "../../../src/core/save"
import { storyClockChapters } from "../../../src/modes/story/path"
import { removePlayer, renamePlayer, saveRun, topRows, type Db } from "./store"

export interface Env {
  DB: Db
  /** Cloudflare rate-limit binding, keyed by IP at the edge. The IP is never stored. */
  LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  ADMIN_TOKEN?: string
  /** Comma-separated origins allowed to call the board. */
  ALLOWED_ORIGINS: string
}

const CHAPTERS: StoryChapter[] = storyClockChapters().map((c) => ({ id: c.id, stations: c.stations.map((s) => s.id) }))
const MAX_BODY = 2_048

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env, () => new Date().toISOString())
  },
}

export async function handle(request: Request, env: Env, now: () => string): Promise<Response> {
  const origin = request.headers.get("origin") ?? ""
  const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
  const cors: Record<string, string> = allowed.includes(origin)
    ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "access-control-allow-headers": "content-type, authorization",
        "access-control-max-age": "86400",
        vary: "origin",
      }
    : {}
  const reply = (status: number, body?: unknown): Response =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { ...cors, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    })

  if (request.method === "OPTIONS") {
    return reply(204)
  }
  const url = new URL(request.url)
  const path = url.pathname.replace(/\/+$/, "")

  if (request.method !== "GET" && env.LIMIT) {
    const { success } = await env.LIMIT.limit({ key: request.headers.get("cf-connecting-ip") ?? "unknown" })
    if (!success) {
      return reply(429, { error: "slow down" })
    }
  }

  try {
    if (request.method === "GET" && path === "/v1/boards") {
      const scope = parseScope(url.searchParams.get("scope") ?? "", CHAPTERS)
      if (!scope) {
        return reply(400, { error: "unknown scope" })
      }
      const player = url.searchParams.get("player")
      return reply(200, await topRows(env.DB, scope, isPlayerId(player) ? player : undefined))
    }
    if (request.method === "POST" && path === "/v1/runs") {
      const body = await readJson(request)
      const run = parseRun(body?.run)
      if (!body || !isPlayerId(body.player) || !isName(body.name) || !run) {
        return reply(400, { error: "bad run" })
      }
      const problem = checkRun(run, CHAPTERS)
      if (problem) {
        return reply(422, { error: problem })
      }
      await saveRun(env.DB, body.player, body.name, run, now())
      return reply(200, { ok: true })
    }
    const player = path.match(/^\/v1\/players\/([0-9a-f]{32})$/)?.[1]
    if (player && request.method === "PATCH") {
      const body = await readJson(request)
      if (!isName(body?.name)) {
        return reply(400, { error: "bad name" })
      }
      await renamePlayer(env.DB, player, body.name)
      return reply(200, { ok: true })
    }
    if (player && request.method === "DELETE") {
      await removePlayer(env.DB, player)
      return reply(200, { ok: true })
    }
    const banned = path.match(/^\/v1\/admin\/players\/([0-9a-f]{32})$/)?.[1]
    if (banned && request.method === "DELETE") {
      if (!env.ADMIN_TOKEN || !sameText(request.headers.get("authorization") ?? "", `Bearer ${env.ADMIN_TOKEN}`)) {
        return reply(401, { error: "no" })
      }
      await removePlayer(env.DB, banned)
      return reply(200, { ok: true })
    }
    return reply(404, { error: "not found" })
  } catch {
    return reply(500, { error: "board unavailable" })
  }
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text()
  if (text.length > MAX_BODY) {
    return null
  }
  try {
    const value: unknown = JSON.parse(text)
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Only the fields a run of its kind has, with the right types. Ranges are checkRun's job. */
export function parseRun(raw: unknown): BoardRun | null {
  if (!raw || typeof raw !== "object") {
    return null
  }
  const r = raw as Record<string, unknown>
  const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)
  const difficulty = (DIFFICULTIES as readonly unknown[]).includes(r.difficulty) ? (r.difficulty as DifficultyId) : null
  if (r.kind === "story" && typeof r.station === "string" && num(r.ms)) {
    return { kind: "story", station: r.station, ms: r.ms }
  }
  if (r.kind === "endless" && difficulty && num(r.meters) && num(r.ms) && num(r.seed)) {
    return { kind: "endless", difficulty, meters: r.meters, ms: r.ms, seed: r.seed }
  }
  if (r.kind === "jump" && difficulty && num(r.meters) && num(r.ms)) {
    return { kind: "jump", difficulty, meters: r.meters, ms: r.ms }
  }
  return null
}

/** Compares secrets without stopping at the first difference. */
function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  }
  return diff === 0
}
