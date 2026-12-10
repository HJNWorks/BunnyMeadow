import { describe, expect, it, vi } from "vitest"
import { createWebLeaderboard } from "./webLeaderboard"

const ok = (body: unknown = { ok: true }) => new Response(JSON.stringify(body), { status: 200 })

describe("web leaderboard", () => {
  it("is unavailable without a URL and never calls out", async () => {
    const fetcher = vi.fn()
    const board = createWebLeaderboard("", fetcher)
    expect(board.available).toBe(false)
    expect(await board.submit("a".repeat(32), 0, { kind: "story", station: "w1_1", ms: 9000 })).toBe(false)
    expect(await board.top("story:total")).toBeNull()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it("posts runs and reads boards", async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => ok({ rows: [], me: null }))
    const board = createWebLeaderboard("https://board.test/", fetcher as typeof fetch)
    expect(board.available).toBe(true)
    expect(await board.submit("a".repeat(32), 5, { kind: "jump", difficulty: "sprout", meters: 30, ms: 20_000 })).toBe(true)
    const [url, init] = fetcher.mock.calls[0]!
    expect(url).toBe("https://board.test/v1/runs")
    expect(init?.method).toBe("POST")
    expect(JSON.parse(String(init?.body))).toMatchObject({ player: "a".repeat(32), name: 5, run: { kind: "jump" } })
    expect(await board.top("endless:hopper", "b".repeat(32))).toEqual({ rows: [], me: null })
    expect(fetcher.mock.calls[1]![0]).toBe(`https://board.test/v1/boards?scope=endless%3Ahopper&player=${"b".repeat(32)}`)
  })

  it("settles on errors instead of throwing", async () => {
    const down = createWebLeaderboard("https://board.test", (async () => {
      throw new TypeError("offline")
    }) as typeof fetch)
    expect(await down.top("story:total")).toBeNull()
    expect(await down.remove("a".repeat(32))).toBe(false)
    const refused = createWebLeaderboard("https://board.test", (async () => new Response("{}", { status: 422 })) as typeof fetch)
    expect(await refused.submit("a".repeat(32), 0, { kind: "story", station: "w1_1", ms: 9000 })).toBe(false)
    const garbled = createWebLeaderboard("https://board.test", (async () => new Response("<html>", { status: 200 })) as typeof fetch)
    expect(await garbled.top("story:total")).toBeNull()
  })
})
