import { defineConfig } from "vitest/config"

export default defineConfig({
  // The reach check searches tall stations for several seconds on CI machines.
  test: { include: ["src/**/*.test.ts", "scripts/**/*.test.mjs", "server/**/*.test.ts"], exclude: ["**/node_modules/**"], testTimeout: 60_000 },
})
