import { defineConfig } from "@playwright/test"

const CI = !!process.env.CI

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: CI,
  workers: CI ? 2 : 4,
  timeout: 60_000,
  reporter: CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:8080/games/bunny-meadow/",
    viewport: { width: 1280, height: 800 },
    channel: CI ? undefined : "chrome",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:8080/games/bunny-meadow/",
    reuseExistingServer: !CI,
    // A board URL nobody serves: e2e/global-board.spec.ts answers it with page.route.
    env: { VITE_LEADERBOARD_URL: "https://board.test" },
  },
})
