import { defineConfig } from "@playwright/test"

const CI = !!process.env.CI
// Another checkout's dev server may already hold 8080: E2E_PORT runs this one beside it.
const PORT = Number(process.env.E2E_PORT ?? 8080)
const URL = `http://localhost:${PORT}/games/bunny-meadow/`

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  workers: CI ? 2 : 4,
  timeout: 60_000,
  reporter: CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: URL,
    viewport: { width: 1280, height: 800 },
    channel: CI ? undefined : "chrome",
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: URL,
    reuseExistingServer: !CI,
    // A board URL nobody serves: e2e/global-board.spec.ts answers it with page.route.
    env: { VITE_LEADERBOARD_URL: "https://board.test" },
  },
})
