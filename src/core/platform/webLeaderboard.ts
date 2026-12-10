import type { BoardRun, BoardView } from "../leaderboard/boards"
import type { Leaderboard } from "./types"

const TIMEOUT_MS = 5_000

/**
 * The global board over `fetch`. With no URL (local builds, forks) it is unavailable and every
 * call settles at once. A slow or broken server never throws into a scene.
 */
export function createWebLeaderboard(
  base: string | undefined = import.meta.env.VITE_LEADERBOARD_URL,
  fetcher: typeof fetch = (...args) => fetch(...args),
): Leaderboard {
  const root = base?.replace(/\/+$/, "") ?? ""
  const call = async (method: string, path: string, body?: unknown): Promise<Response | null> => {
    if (!root) {
      return null
    }
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS)
    try {
      const response = await fetcher(`${root}${path}`, {
        method,
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      })
      return response.ok ? response : null
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
  return {
    available: root !== "",
    submit: async (player: string, name: number, run: BoardRun) => (await call("POST", "/v1/runs", { player, name, run })) !== null,
    top: async (scope: string, player?: string) => {
      const query = new URLSearchParams({ scope, ...(player ? { player } : {}) })
      const response = await call("GET", `/v1/boards?${query}`)
      try {
        return response ? ((await response.json()) as BoardView) : null
      } catch {
        return null
      }
    },
    rename: async (player: string, name: number) => (await call("PATCH", `/v1/players/${player}`, { name })) !== null,
    remove: async (player: string) => (await call("DELETE", `/v1/players/${player}`)) !== null,
  }
}
