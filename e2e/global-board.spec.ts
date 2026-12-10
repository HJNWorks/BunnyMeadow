import { test as plain, type Page, type Route } from "@playwright/test"
import { expect, startScene, test } from "./game"

// The dev server points VITE_LEADERBOARD_URL at board.test (playwright.config.ts). Nothing serves
// it, so each test answers. Dev tools are on in the dev server, so the game never sends runs here.
const BOARD = "https://board.test"
const VIEW = {
  rows: [
    { rank: 1, name: 0, tag: "123", value: 61_234, at: "2026-12-10T10:00:00Z", mine: false },
    { rank: 2, name: 17, tag: "456", value: 70_000, at: "2026-12-10T11:00:00Z", mine: true },
  ],
  me: null,
}

async function serveBoard(page: Page, calls: string[], view: unknown = VIEW): Promise<void> {
  await page.route(`${BOARD}/**`, async (route: Route) => {
    const request = route.request()
    calls.push(`${request.method()} ${new URL(request.url()).pathname}${new URL(request.url()).search}`)
    const headers = { "access-control-allow-origin": "*", "content-type": "application/json" }
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: { ...headers, "access-control-allow-methods": "GET, POST, PATCH, DELETE", "access-control-allow-headers": "content-type" } })
    }
    return route.fulfill({ status: 200, headers, body: JSON.stringify(request.method() === "GET" ? view : { ok: true }) })
  })
}

test("the story board shows your times first and everyone on request", async ({ game }) => {
  const calls: string[] = []
  await serveBoard(game, calls)
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await game.locator("[data-ui=board]").click()
  await expect(game.locator("[data-gpane=mine]")).toBeVisible()
  expect(calls).toEqual([])

  await game.locator('[data-seg=boardView] input[value=all]').check({ force: true })
  await expect(game.locator("[data-ui=gList] li")).toHaveCount(2)
  await expect(game.locator("[data-ui=gList] li").first()).toContainText("Mossy Hare #123")
  await expect(game.locator("[data-ui=gList] li").first()).toContainText("1:01.2")
  await expect(game.locator("[data-ui=gList] li.mine")).toContainText("Swift Hedgehog #456")
  expect(calls.at(-1)).toBe("GET /v1/boards?scope=story%3Atotal")

  await game.locator('[data-seg=boardScope] input[value="story:ch2"]').check({ force: true })
  await expect.poll(() => calls.at(-1)).toBe("GET /v1/boards?scope=story%3Ach2")
})

test("sharing makes a name, rerolls it and removes it again", async ({ game }) => {
  const calls: string[] = []
  await serveBoard(game, calls)
  await startScene(game, "WorldMap", { chapter: "ch1" })
  await game.locator("[data-ui=board]").click()
  await game.locator('[data-seg=boardView] input[value=all]').check({ force: true })
  await expect(game.locator("[data-ui=gMe]")).toBeHidden()

  await game.locator("[data-ui=shareTimes]").check({ force: true })
  await expect(game.locator("[data-ui=gName]")).toContainText(/You appear as .+ #\d{3}/)
  const id = await game.evaluate(() => JSON.parse(localStorage.getItem("bunnymeadow.save.0")!).player.boardId as string)
  expect(id).toMatch(/^[0-9a-f]{32}$/)
  await expect.poll(() => calls.at(-1)).toContain(`player=${id}`)

  await game.locator("[data-ui=gReroll]").click()
  await expect.poll(() => calls.includes(`PATCH /v1/players/${id}`)).toBe(true)

  await game.locator("[data-ui=gRemove]").click()
  await expect(game.locator("[data-ui=gRemove]")).toHaveText("Click again to remove")
  await game.locator("[data-ui=gRemove]").click()
  await expect.poll(() => calls.includes(`DELETE /v1/players/${id}`)).toBe(true)
  await expect(game.locator("[data-ui=shareTimes]")).not.toBeChecked()
  await expect
    .poll(() => game.evaluate(() => JSON.parse(localStorage.getItem("bunnymeadow.save.0")!).player.boardId as string))
    .toBe("")
})

// The plain page: Chrome logs the blocked request itself. Thrown errors still fail the test.
plain("a board that cannot be reached says so and the lobby still works", async ({ page: game }) => {
  const thrown: string[] = []
  game.on("pageerror", (error) => thrown.push(error.message))
  await game.route(`${BOARD}/**`, (route) => route.abort())
  await game.goto("./")
  await expect(game.locator("[data-ui=play]")).toBeVisible({ timeout: 30_000 })
  await startScene(game, "Endless")
  await game.locator('[data-seg=boardView] input[value=all]').check({ force: true })
  await expect(game.locator("[data-ui=gList]")).toHaveText("The board can't be reached right now.")
  await expect(game.locator("[data-ui=start]")).toBeEnabled()
  expect(thrown).toEqual([])
})

test("the Endless board follows the chosen difficulty", async ({ game }) => {
  const calls: string[] = []
  await serveBoard(game, calls, { rows: [{ rank: 1, name: 5, tag: "001", value: 321, at: "2026-12-10T10:00:00Z", mine: false }], me: null })
  await startScene(game, "Endless")
  await game.locator('[data-seg=boardView] input[value=all]').check({ force: true })
  await expect(game.locator("[data-ui=gList] li")).toContainText("321 m")
  await game.locator("[data-diff=moonlit]").click()
  await expect.poll(() => calls.at(-1)).toBe("GET /v1/boards?scope=endless%3Amoonlit")
})
