# Release track Implementation Plan

> **For agentic workers:** one PR at a time, task by task, using superpowers:executing-plans. Steps
> use `- [ ]`. Tick them in the PR that does the work. Do not start a PR before the previous one
> is merged by the author.

**Goal:** take the October build to a v0.3.0 that is safe to show, playable on phones and finished.

**Architecture:** seven independent PRs. Shared rules (achievements, dev tools, jump numbers, touch
input) become small modules in `src/core`, `src/ui` and `src/modes/story/shared`. Scenes only
call them.

**Tech stack:** TypeScript, Phaser 4, Vite 6, Vitest 5, Playwright (from PR 2), Node 24 in CI.

**Spec:** [2026-12-01-release-track-design.md](../specs/2026-12-01-release-track-design.md)

## Global constraints

- `npm run build` is the gate. It includes `npm test` from PR 1 on. `npm audit` reports 0.
- Conventional Commits with a scope from `commitlint.config.js`. Branch from `main`, PR into `main`.
- SaveV1 keeps its shape. No second save format, no second input action enum.
- Player-facing copy in en, de and zh in the same commit.
- No folklore name without a LORE.md row. Cards never print the names UI and story docs forbid.
- No `package.json` version bump before PR 7 and the author's word.
- CHANGELOG entry under Unreleased and affected docs in the same PR.

## Detail level

PR 1 holds complete code. It was dry-run in a throwaway clone on 2026-12-01: 30 tests and the
build pass, `npm audit` reports 0, eight deliberate breakages each fail at least one test, and the
player build was checked in Chrome. PRs 2 to 7 fix files, interfaces, tests and acceptance. Their
code is written when they start, because each builds on merged work before it.

## Review focus

1. A save from a newer build, opened in an old tab, must survive.
2. A player with `devUnlockAll: true` from the October build must get the normal chain, without
   losing clears.
3. A finger that slides off a touch button, or a tab switch mid-press, must not leave Mei running.
4. Falling after Han settles must not restart his fight.

---

## PR 1: release hygiene — `fix/release-hygiene`

### Task 1: Dependencies, Node and a test runner

**Files:** modify `package.json`, `package-lock.json`, `.github/workflows/ci.yml`,
`.github/workflows/pages.yml`, `README.md`, `CONTRIBUTING.md`, `docs/ROADMAP.md`; rename
`commitlint.config.js` to `commitlint.config.mjs`.

- [x] `npm ci && npm audit fix && npm i -D vitest@^5.1.2`. Expect `found 0 vulnerabilities`.
- [x] Scripts, so CI and Pages both run the tests through the gate they already call:

```diff
+++ b/package.json
@@ -10,5 +10,6 @@
     "check:jumps": "node scripts/check-jump-reach.mjs",
     "check:endless": "node scripts/check-endless-chunks.mjs",
-    "build": "npm run check:path && npm run check:jumps && npm run check:endless && tsc --noEmit && vite build",
+    "test": "vitest run",
+    "build": "npm run test && npm run check:path && npm run check:jumps && npm run check:endless && tsc --noEmit && vite build",
     "preview": "vite preview",
     "prepare": "husky"
@@ -21,5 +22,6 @@
     "husky": "^9.1.7",
     "typescript": "^5.7.2",
-    "vite": "^6.3.1"
+    "vite": "^6.3.1",
+    "vitest": "^5.1.2"
   }
 }
```

- [x] `git mv commitlint.config.js commitlint.config.mjs`, and the new name in `ci.yml`, CONTRIBUTING and
  ROADMAP. `commitlint-github-action@v6` refuses a `.js` config, so the check fails on every PR.
  The local hook accepts and rejects the same messages with either name.
- [x] `node-version: "24"` in both workflows. "Requires Node 22.12+" in README and CONTRIBUTING, and
  add the tests to the sentence that lists what `npm run build` chains.
- [x] Commit `build(ci): update dependencies and run unit tests in the build gate`. The gate passes
  once Task 2 adds the first test.

### Task 2: Dev server

**Files:** create `scripts/dev-write-guard.mjs`, `scripts/dev-write-guard.test.mjs`; modify
`vite.config.ts`.

**Interfaces:** produces `isAllowedDevWrite(headers): boolean`.

- [x] Write the test, run `npm test`, see it fail on the missing module.

`scripts/dev-write-guard.test.mjs`

```js
import { describe, expect, it } from "vitest"
import { isAllowedDevWrite } from "./dev-write-guard.mjs"

const json = { "content-type": "application/json" }

describe("dev map writer", () => {
  it.each(["localhost:8080", "127.0.0.1:8080", "[::1]:8080"])("accepts its own page on %s", (host) => {
    expect(isAllowedDevWrite({ ...json, host, origin: `http://${host}` })).toBe(true)
  })

  it.each([
    ["another site", { ...json, host: "localhost:8080", origin: "https://evil.example" }],
    ["a rebound host", { ...json, host: "evil.example:8080", origin: "http://evil.example:8080" }],
    ["another port", { ...json, host: "localhost:8080", origin: "http://localhost:3000" }],
    ["the local network", { ...json, host: "192.168.1.5:8080", origin: "http://192.168.1.5:8080" }],
    ["a missing origin", { ...json, host: "localhost:8080" }],
    ["a plain-text body", { "content-type": "text/plain", host: "localhost:8080", origin: "http://localhost:8080" }],
    ["an opaque origin", { ...json, host: "localhost:8080", origin: "null" }],
  ])("refuses %s", (_label, headers) => {
    expect(isAllowedDevWrite(headers)).toBe(false)
  })
})
```

- [x] Implement, run `npm test`, see it pass.

`scripts/dev-write-guard.mjs`

```js
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

/** The map writer may only be called by this dev server's own page, on this machine. */
export function isAllowedDevWrite(headers) {
  const { host, origin } = headers
  if (!host || !origin || !(headers["content-type"] ?? "").startsWith("application/json")) {
    return false
  }
  try {
    const page = new URL(origin)
    return page.host === host && LOCAL_HOSTS.has(page.hostname)
  } catch {
    return false
  }
}
```

```diff
+++ b/vite.config.ts
@@ -2,4 +2,5 @@ import { defineConfig, type Plugin } from "vite"
 import fs from "node:fs"
 import path from "node:path"
+import { isAllowedDevWrite } from "./scripts/dev-write-guard.mjs"
 
 function bunnyMeadowDevWrite(): Plugin {
@@ -12,4 +13,9 @@ function bunnyMeadowDevWrite(): Plugin {
           return
         }
+        if (!isAllowedDevWrite(req.headers)) {
+          res.statusCode = 403
+          res.end("forbidden")
+          return
+        }
         const chunks: Buffer[] = []
         req.on("data", (chunk) => {
@@ -57,5 +63,4 @@ export default defineConfig({
   plugins: [bunnyMeadowDevWrite()],
   server: {
-    host: true,
     port: 8080,
     strictPort: true,
```

- [x] With `npm run dev`: a `curl` POST to `/__bm/write` with a foreign `Origin` answers 403. Set
  active in the map editor still writes to `src/data/editor-out/` (restore the file after).
- [x] Commit `fix(core): accept dev map writes from the local page only`.

### Task 3: Dev unlock

**Files:** create `src/core/devTools.ts`, `src/core/devTools.test.ts`; modify
`src/modes/story/path.ts`, `src/modes/story/WorldMapScene.ts`.

**Interfaces:** produces `devToolsEnabled(dev?, search?): boolean`.

- [x] Test first, fails on the missing module.

`src/core/devTools.test.ts`

```ts
import { afterEach, describe, expect, it, vi } from "vitest"
import { isChapterUnlocked, isStationUnlocked, isWorldUnlocked } from "../modes/story/path"
import { devToolsEnabled } from "./devTools"
import { createDefaultSave } from "./save"

afterEach(() => vi.unstubAllEnvs())

describe("dev tools", () => {
  it.each([
    [true, "", true],
    [false, "", false],
    [false, "?dev=1", true],
    [false, "?dev=0", false],
  ])("dev build %s with %j is %s", (dev, search, expected) => {
    expect(devToolsEnabled(dev, search)).toBe(expected)
  })

  it("ignores a leftover unlock in a player build", () => {
    vi.stubEnv("DEV", false)
    const save = createDefaultSave()
    save.progress.story.devUnlockAll = true
    expect(isChapterUnlocked(save, "ch3")).toBe(false)
    expect(isWorldUnlocked(save, "w4")).toBe(false)
    expect(isStationUnlocked(save, "ch3_pool_1_court")).toBe(false)
  })
})
```

- [x] Implement.

`src/core/devTools.ts`

```ts
/** Dev-only controls: on in `npm run dev`, and on Pages only with `?dev=1` in the URL. */
export function devToolsEnabled(
  dev: boolean = import.meta.env.DEV,
  search: string = typeof location === "undefined" ? "" : location.search,
): boolean {
  return dev || new URLSearchParams(search).get("dev") === "1"
}
```

```diff
+++ b/src/modes/story/WorldMapScene.ts
@@ -1,3 +1,4 @@
 import Phaser from "phaser"
+import { devToolsEnabled } from "../../core/devTools"
 import { getSave, persistSave } from "../../core/session"
 import { mountDomShell, requireEl } from "../../ui/DomShell"
@@ -241,5 +242,5 @@ export class WorldMapScene extends Phaser.Scene {
           <button type="button" class="bm-btn ghost" data-ui="back">${t("common.modes")}</button>
           <button type="button" class="bm-btn ghost" data-ui="board">${t("story.board.open")}</button>
-          <button type="button" class="bm-btn ghost story-path-dev" data-ui="devUnlock" aria-pressed="${save.progress.story.devUnlockAll ? "true" : "false"}">${save.progress.story.devUnlockAll ? t("story.path.devLock") : t("story.path.devUnlock")}</button>
+          ${devToolsEnabled() ? `<button type="button" class="bm-btn ghost story-path-dev" data-ui="devUnlock" aria-pressed="${save.progress.story.devUnlockAll ? "true" : "false"}">${save.progress.story.devUnlockAll ? t("story.path.devLock") : t("story.path.devUnlock")}</button>` : ""}
         </div>
         <section class="bm-card story-board" data-ui="boardPanel" hidden>
@@ -366,7 +367,10 @@ export class WorldMapScene extends Phaser.Scene {
     }
 
-    requireEl<HTMLButtonElement>(root, "[data-ui=devUnlock]").onclick = () => {
-      getAudio().playSfx("confirm")
-      void this.toggleDevUnlock()
+    const devUnlock = root.querySelector<HTMLButtonElement>("[data-ui=devUnlock]")
+    if (devUnlock) {
+      devUnlock.onclick = () => {
+        getAudio().playSfx("confirm")
+        void this.toggleDevUnlock()
+      }
     }
 
+++ b/src/modes/story/path.ts
@@ -1,2 +1,3 @@
+import { devToolsEnabled } from "../../core/devTools"
 import type { SaveV1 } from "../../core/save"
 
@@ -775,5 +776,5 @@ export function worldIdForLevelId(id: string): StoryWorldId {
 
 function devOpen(save: SaveV1): boolean {
-  return save.progress.story.devUnlockAll === true
+  return devToolsEnabled() && save.progress.story.devUnlockAll === true
 }
 
```

- [x] `npm run build && npm run preview`: no button on the World Map, button with `?dev=1`.
- [x] Commit `fix(story): keep dev unlock out of the player build`.

### Task 4: Achievements

**Files:** create `src/core/achievements.ts`, `src/core/achievements.test.ts`; modify
`src/core/unlocks.ts`, `src/core/session.ts`, `src/data/achievements.json`, `src/data/i18n/*.json`,
`src/scenes/AchievementsScene.ts`, `src/modes/story/StoryScene.ts`,
`src/modes/endless/EndlessScene.ts`.

**Interfaces:** produces `KEEPSAKE_TOTAL`, `listAchievements()`, `earnedFromSave(save): string[]`,
`awardAchievement(save, id): Promise<void>`, `syncAchievements(save): Promise<void>`,
`earnsPerfectHearts(run): boolean`.

- [x] Test first, fails on the missing module.

`src/core/achievements.test.ts`

```ts
import { describe, expect, it } from "vitest"
import de from "../data/i18n/de.json"
import en from "../data/i18n/en.json"
import zh from "../data/i18n/zh.json"
import { earnedFromSave, earnsPerfectHearts, KEEPSAKE_TOTAL, listAchievements } from "./achievements"
import { createDefaultSave } from "./save"

const EVENT_IDS = ["FIRST_HOP", "BASKET_FULL", "HOME_SAFE", "PERFECT_HEARTS"]

function finishedSave() {
  const save = createDefaultSave()
  save.progress.pantryLevel = 5
  save.progress.endlessBest = 1000
  save.progress.story.keepsakes = Array.from({ length: KEEPSAKE_TOTAL }, (_, n) => `seed${n}`)
  save.progress.story.cleared = [
    "w1_3_cart_chase", "w2_3_raft_gauntlet", "w3_3_crane_summit", "w4_3_closing_gale",
    "moon_guanghan", "ch2_silver_3_one_pool", "ch3_pool_1_court",
  ]
  return save
}

describe("achievements", () => {
  it("has a way to earn every listed achievement", () => {
    const earnable = new Set([...earnedFromSave(finishedSave()), ...EVENT_IDS])
    expect(listAchievements().map((item) => item.id).filter((id) => !earnable.has(id))).toEqual([])
  })

  it("lists every achievement it can award", () => {
    const listed = listAchievements().map((item) => item.id)
    expect(earnedFromSave(finishedSave()).filter((id) => !listed.includes(id))).toEqual([])
  })

  it("has copy in every language", () => {
    for (const copy of [en, de, zh] as Record<string, string>[]) {
      for (const { id } of listAchievements()) {
        expect(copy[`ach.${id}.name`], id).toBeTruthy()
        expect(copy[`ach.${id}.desc`], id).toBeTruthy()
      }
    }
  })

  it("gives a new save nothing", () => {
    expect(earnedFromSave(createDefaultSave())).toEqual([])
  })

  it.each([
    [{ world: 1, stumbled: false, invincible: false }, true],
    [{ world: 1, stumbled: true, invincible: false }, false],
    [{ world: 1, stumbled: false, invincible: true }, false],
    [{ world: 0, stumbled: false, invincible: false }, false],
  ])("Soft Landing for %o is %s", (run, expected) => {
    expect(earnsPerfectHearts(run)).toBe(expected)
  })
})
```

- [x] Implement. In `session.ts`, call `await syncAchievements(save)` after `setSave` in
  `initSession` and first in `persistSave`. Task 5 shows the final file.

`src/core/achievements.ts`

```ts
import achievementsData from "../data/achievements.json"
import { getPlatform } from "./platform"
import type { SaveV1 } from "./save"
import { allMeadowMapsUnlocked } from "./unlocks"

export type AchievementDef = { id: string; name: string; description: string; planned?: boolean }

export const KEEPSAKE_TOTAL = 15

const CLEARED_BY: Record<string, string> = {
  WORLD1_CLEAR: "w1_3_cart_chase",
  FOX_FOILED: "w1_3_cart_chase",
  WORLD2_CLEAR: "w2_3_raft_gauntlet",
  WORLD3_CLEAR: "w3_3_crane_summit",
  CRANE_FRIEND: "w3_3_crane_summit",
  WORLD4_CLEAR: "w4_3_closing_gale",
  MOON_RETURN: "moon_guanghan",
  CH2_CLEAR: "ch2_silver_3_one_pool",
  CH3_CLEAR: "ch3_pool_1_court",
}

/** Achievements that can be earned today. Planned ones stay in the data, off the list. */
export function listAchievements(): AchievementDef[] {
  return (achievementsData.achievements as AchievementDef[]).filter((item) => !item.planned)
}

/** Every achievement the save itself proves, so old saves catch up on load. */
export function earnedFromSave(save: SaveV1): string[] {
  const { story, endlessBest, pantryLevel } = save.progress
  const earned = Object.entries(CLEARED_BY)
    .filter(([, station]) => story.cleared.includes(station))
    .map(([id]) => id)
  const seeds = story.keepsakes.length
  if (seeds >= 1) earned.push("KEEPSAKE_FIRST")
  if (seeds >= 8) earned.push("KEEPSAKE_EIGHT")
  if (seeds >= KEEPSAKE_TOTAL) earned.push("KEEPSAKE_SET")
  if (endlessBest >= 1000) earned.push("ENDLESS_1K")
  if (pantryLevel >= 5) earned.push("PANTRY_5")
  if (allMeadowMapsUnlocked(save)) earned.push("ALL_MAPS")
  return earned
}

export async function awardAchievement(save: SaveV1, id: string): Promise<void> {
  if (!save.progress.achievements.includes(id)) {
    save.progress.achievements.push(id)
  }
  await getPlatform().achievements.unlock(id)
}

export async function syncAchievements(save: SaveV1): Promise<void> {
  for (const id of earnedFromSave(save)) {
    if (!save.progress.achievements.includes(id)) {
      await awardAchievement(save, id)
    }
  }
}

/** Soft Landing: a real level, finished without a lost heart or a restart, with damage on. */
export function earnsPerfectHearts(run: { world: number; stumbled: boolean; invincible: boolean }): boolean {
  return run.world > 0 && !run.stumbled && !run.invincible
}
```

```diff
+++ b/src/core/unlocks.ts
@@ -29,4 +29,8 @@ export function syncMeadowMapUnlocks(save: SaveV1): void {
 }
 
+export function allMeadowMapsUnlocked(save: SaveV1): boolean {
+  return Object.values(MAP_UNLOCK_LEVEL).every((level) => save.progress.pantryLevel >= level)
+}
+
 export function isMapUnlocked(save: SaveV1, mapId: string): boolean {
   syncMeadowMapUnlocks(save)
+++ b/src/data/achievements.json
@@ -9,7 +9,9 @@
     { "id": "WORLD4_CLEAR", "name": "Cloud Step", "description": "Clear Story World 4." },
     { "id": "MOON_RETURN", "name": "Moon Return", "description": "Finish the moon finale." },
+    { "id": "CH2_CLEAR", "name": "Far Silver", "description": "Finish Journey on Moon." },
+    { "id": "CH3_CLEAR", "name": "West Walker", "description": "Finish West of Silver." },
     { "id": "FOX_FOILED", "name": "Fox Foiled", "description": "Beat Fox Hu cart chase." },
     { "id": "CRANE_FRIEND", "name": "Crane Friend", "description": "Resolve the Crane Envoy fight." },
-    { "id": "TASK_DAILY", "name": "Daily Moon", "description": "Complete a Daily Moon task." },
+    { "id": "TASK_DAILY", "name": "Daily Moon", "description": "Complete a Daily Moon task.", "planned": true },
     { "id": "ENDLESS_1K", "name": "Long Meadow", "description": "Reach 1000 m in Endless." },
     { "id": "PANTRY_5", "name": "Full Pantry", "description": "Reach pantry level 5." },
+++ b/src/modes/endless/EndlessScene.ts
@@ -2,5 +2,4 @@ import Phaser from "phaser"
 import { getDifficulty, listDifficultyIds } from "../../core/difficulty"
 import { getInput } from "../../core/input"
-import { getPlatform } from "../../core/platform"
 import type { DifficultyId } from "../../core/save"
 import { getSave, persistSave } from "../../core/session"
@@ -669,10 +668,4 @@ export class EndlessScene extends Phaser.Scene {
     save.progress.endlessRuns[preset] = runs.slice(0, 10)
     const rank = save.progress.endlessRuns[preset].findIndex((r) => r.seed === this.generator.seed && r.distance === distance) + 1
-    if (distance >= 1000) {
-      await getPlatform().achievements.unlock("ENDLESS_1K")
-      if (!save.progress.achievements.includes("ENDLESS_1K")) {
-        save.progress.achievements.push("ENDLESS_1K")
-      }
-    }
     await persistSave()
     if (this.hud) {
+++ b/src/modes/story/StoryScene.ts
@@ -18,5 +18,5 @@ import { getInput } from "../../core/input"
 import { getSave, persistSave } from "../../core/session"
 import { addPantryCarrots } from "../../core/unlocks"
-import { getPlatform } from "../../core/platform"
+import { awardAchievement, earnsPerfectHearts, KEEPSAKE_TOTAL } from "../../core/achievements"
 import { t } from "../../core/i18n"
 import { playVoiceCue, playVoiceQueue } from "../../data/voices"
@@ -450,5 +450,4 @@ function storyWallTexture(rect: AssembledRect, stationEnv: string): string {
 }
 
-const KEEPSAKE_TOTAL = 15
 
 export class StoryScene extends Phaser.Scene {
@@ -499,4 +498,5 @@ export class StoryScene extends Phaser.Scene {
   private chunkOrigins: number[] = []
   private epilogueStep = 0
+  private stumbled = false
   private epilogueLines: string[] = []
   private finalePhase: "speech" | "spiral" | null = null
@@ -615,4 +615,5 @@ export class StoryScene extends Phaser.Scene {
     this.foxResetOnRespawn = false
     this.runMs = 0
+    this.stumbled = false
     this.physics.world.isPaused = false
 
@@ -1543,25 +1544,5 @@ export class StoryScene extends Phaser.Scene {
         this.hud.ticker.show(t("story.seed.set"))
       }
-      void (async () => {
-        if (save.progress.story.keepsakes.length >= 1) {
-          await getPlatform().achievements.unlock("KEEPSAKE_FIRST")
-          if (!save.progress.achievements.includes("KEEPSAKE_FIRST")) {
-            save.progress.achievements.push("KEEPSAKE_FIRST")
-          }
-        }
-        if (save.progress.story.keepsakes.length >= 8) {
-          await getPlatform().achievements.unlock("KEEPSAKE_EIGHT")
-          if (!save.progress.achievements.includes("KEEPSAKE_EIGHT")) {
-            save.progress.achievements.push("KEEPSAKE_EIGHT")
-          }
-        }
-        if (save.progress.story.keepsakes.length >= KEEPSAKE_TOTAL) {
-          await getPlatform().achievements.unlock("KEEPSAKE_SET")
-          if (!save.progress.achievements.includes("KEEPSAKE_SET")) {
-            save.progress.achievements.push("KEEPSAKE_SET")
-          }
-        }
-        await persistSave()
-      })()
+      void persistSave()
       return
     }
@@ -1782,4 +1763,5 @@ export class StoryScene extends Phaser.Scene {
       return
     }
+    this.stumbled = true
     this.health -= opts?.amount ?? 1
     if (this.health < 0) {
@@ -1940,4 +1922,5 @@ export class StoryScene extends Phaser.Scene {
     }
     this.lost = true
+    this.stumbled = true
     this.player.setVelocity(0, 0)
     this.hud.title.textContent = t("story.dead.title")
@@ -3059,4 +3042,10 @@ export class StoryScene extends Phaser.Scene {
   }
 
+  private async awardPerfectHearts(): Promise<void> {
+    if (earnsPerfectHearts({ world: this.level.world, stumbled: this.stumbled, invincible: this.invincible })) {
+      await awardAchievement(getSave(), "PERFECT_HEARTS")
+    }
+  }
+
   private showLedger(): void {
     if (this.won) {
@@ -3075,5 +3064,5 @@ export class StoryScene extends Phaser.Scene {
         }
         recordStoryAttempt(save, this.level.id, runMs)
-        void persistSave()
+        void this.awardPerfectHearts().then(() => persistSave())
       } catch {
         // The ledger still opens if the save fails.
@@ -3215,27 +3204,5 @@ export class StoryScene extends Phaser.Scene {
       save.progress.story.level = Math.max(save.progress.story.level, this.level.index + 1)
       addPantryCarrots(save, 12)
-      const unlock = async (id: string): Promise<void> => {
-        await getPlatform().achievements.unlock(id)
-        if (!save.progress.achievements.includes(id)) {
-          save.progress.achievements.push(id)
-        }
-      }
-      if (this.level.id === "w1_3_cart_chase") {
-        await unlock("FOX_FOILED")
-        await unlock("WORLD1_CLEAR")
-      }
-      if (this.level.id === "w2_3_raft_gauntlet") {
-        await unlock("WORLD2_CLEAR")
-      }
-      if (this.level.id === "w3_3_crane_summit") {
-        await unlock("CRANE_FRIEND")
-        await unlock("WORLD3_CLEAR")
-      }
-      if (this.level.id === "w4_3_closing_gale") {
-        await unlock("WORLD4_CLEAR")
-      }
-      if (this.level.id === "moon_guanghan") {
-        await unlock("MOON_RETURN")
-      }
+      await this.awardPerfectHearts()
       recordStoryAttempt(save, this.level.id, this.runMs)
       await persistSave()
+++ b/src/scenes/AchievementsScene.ts
@@ -1,4 +1,4 @@
 import Phaser from "phaser"
-import achievementsData from "../data/achievements.json"
+import { listAchievements } from "../core/achievements"
 import { t } from "../core/i18n"
 import { getAudio } from "../core/audio"
@@ -62,5 +62,5 @@ export class AchievementsScene extends Phaser.Scene {
       .then((ids) => ids.forEach((id) => unlocked.add(id)))
 
-    const items = achievementsData.achievements
+    const items = listAchievements()
       .map((item) => {
         const got = unlocked.has(item.id)
```

- [x] Copy in all three languages (the two `title.save.*` lines belong to Task 5):

```diff
+++ b/src/data/i18n/de.json
@@ -282,4 +282,10 @@
   "ach.MOON_RETURN.name": "Mondkehr",
   "ach.MOON_RETURN.desc": "Beende das Mondfinale.",
+  "ach.CH2_CLEAR.name": "Fernes Silber",
+  "ach.CH2_CLEAR.desc": "Beende „Reise auf dem Mond“.",
+  "ach.CH3_CLEAR.name": "Westwanderer",
+  "ach.CH3_CLEAR.desc": "Beende „Westlich von Silber“.",
+  "title.save.backedUp": "Dein Spielstand war nicht lesbar. Eine Kopie bleibt in diesem Browser, du beginnst neu.",
+  "title.save.protected": "Dein Spielstand war nicht lesbar und nicht kopierbar. Er bleibt unverändert, dieser Besuch wird nicht gespeichert.",
   "ach.FOX_FOILED.name": "Fuchs vereitelt",
   "ach.FOX_FOILED.desc": "Besiege Fuchs Hus Karrenjagd.",
+++ b/src/data/i18n/en.json
@@ -282,4 +282,10 @@
   "ach.MOON_RETURN.name": "Moon Return",
   "ach.MOON_RETURN.desc": "Finish the moon finale.",
+  "ach.CH2_CLEAR.name": "Far Silver",
+  "ach.CH2_CLEAR.desc": "Finish Journey on Moon.",
+  "ach.CH3_CLEAR.name": "West Walker",
+  "ach.CH3_CLEAR.desc": "Finish West of Silver.",
+  "title.save.backedUp": "Your save could not be read. A copy is kept in this browser, and you start fresh.",
+  "title.save.protected": "Your save could not be read or copied. It is left untouched, and progress from this visit is not saved.",
   "ach.FOX_FOILED.name": "Fox Foiled",
   "ach.FOX_FOILED.desc": "Beat Fox Hu cart chase.",
+++ b/src/data/i18n/zh.json
@@ -282,4 +282,10 @@
   "ach.MOON_RETURN.name": "月归",
   "ach.MOON_RETURN.desc": "完成月亮终章。",
+  "ach.CH2_CLEAR.name": "远银",
+  "ach.CH2_CLEAR.desc": "完成“月上旅程”。",
+  "ach.CH3_CLEAR.name": "西行者",
+  "ach.CH3_CLEAR.desc": "完成“银西”。",
+  "title.save.backedUp": "存档无法读取。副本已保留在此浏览器中，你将重新开始。",
+  "title.save.protected": "存档无法读取，也无法复制。原存档保持不变，本次进度不会保存。",
   "ach.FOX_FOILED.name": "狐狸落败",
   "ach.FOX_FOILED.desc": "在车追中击败狐狸胡。",
```

- [x] In the browser: the Achievements page lists 19, without Daily Moon. Clear Soft Paths without
  a hit: Soft Landing. Again with one hit on a fresh save: not.
- [x] Commit `fix(core): make every listed achievement earnable`.

### Task 5: Saves

**Files:** create `src/core/save.test.ts`; modify `src/core/save.ts`, `src/core/session.ts`,
`src/scenes/TitleScene.ts`.

**Interfaces:** produces `tryMigrateSave(raw, slot): SaveV1 | null`, `LoadedSlot`,
`loadSlot(slot): Promise<LoadedSlot>`, `getSaveNotice(): "backedUp" | "protected" | null`.

- [x] Test first, fails: no copies are made.

`src/core/save.test.ts`

```ts
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Platform } from "./platform"
import { createDefaultSave } from "./save"

const data = new Map<string, string>()
const full = { on: false }
const unlocked: string[] = []
const platform = {
  kind: "web",
  save: {
    read: async (key: string) => data.get(key) ?? null,
    write: async (key: string, value: string) => {
      if (full.on) throw new Error("quota")
      data.set(key, value)
    },
    remove: async (key: string) => void data.delete(key),
    listKeys: async (prefix = "") => [...data.keys()].filter((key) => key.startsWith(prefix)),
  },
  achievements: {
    unlock: async (id: string) => unlocked.push(id) > 0,
    isUnlocked: async (id: string) => unlocked.includes(id),
    listUnlocked: async () => [...unlocked],
  },
} as unknown as Platform

vi.mock("./platform", () => ({ getPlatform: () => platform }))
vi.mock("./a11y", () => ({ applyAccessibilityDom: () => {}, applyThemeDom: () => {} }))

const SLOT = "bunnymeadow.save.0"
const backups = () => [...data.keys()].filter((key) => key.startsWith("bunnymeadow.backup.0."))

async function boot() {
  vi.resetModules()
  const session = await import("./session")
  await session.initSession()
  return session
}

beforeEach(() => {
  data.clear()
  unlocked.length = 0
  full.on = false
})

describe("loading a save", () => {
  it.each([["broken JSON", "{oops"], ["a newer version", JSON.stringify({ version: 2 })]])(
    "keeps a copy of %s before it starts fresh",
    async (_label, raw) => {
      data.set(SLOT, raw)
      const session = await boot()
      await session.persistSave()
      expect(backups().map((key) => data.get(key))).toEqual([raw])
      expect(session.getSaveNotice()).toBe("backedUp")
    },
  )

  it("does not copy the same data twice", async () => {
    data.set(SLOT, "{oops")
    await boot()
    await boot()
    expect(backups()).toHaveLength(1)
  })

  it("keeps the newest three copies", async () => {
    for (let n = 1; n <= 4; n += 1) data.set(`bunnymeadow.backup.0.${n}`, `old ${n}`)
    data.set(SLOT, "{oops")
    await boot()
    expect(backups().map((key) => data.get(key))).toEqual(["old 3", "old 4", "{oops"])
  })

  it("never overwrites the original when the copy fails", async () => {
    data.set(SLOT, "{oops")
    full.on = true
    const session = await boot()
    full.on = false
    await session.persistSave()
    expect(data.get(SLOT)).toBe("{oops")
    expect(session.getSaveNotice()).toBe("protected")
  })

  it("loads a good save without a notice", async () => {
    const save = createDefaultSave(0)
    save.player.name = "Yue"
    data.set(SLOT, JSON.stringify(save))
    const session = await boot()
    expect(session.getSave().player.name).toBe("Yue")
    expect(session.getSaveNotice()).toBeNull()
    expect(backups()).toEqual([])
  })

  it("gives an old save the achievements it already earned", async () => {
    const save = createDefaultSave(0)
    save.progress.pantryLevel = 5
    data.set(SLOT, JSON.stringify(save))
    const session = await boot()
    expect(session.getSave().progress.achievements).toEqual(expect.arrayContaining(["PANTRY_5", "ALL_MAPS"]))
    expect(unlocked).toContain("PANTRY_5")
  })
})
```

- [x] Implement.

```diff
+++ b/src/core/save.ts
@@ -91,6 +91,9 @@ export type MetaSettings = {
 
 export const SAVE_KEY_PREFIX = "bunnymeadow.save."
+export const BACKUP_KEY_PREFIX = "bunnymeadow.backup."
 export const META_KEY = "bunnymeadow.settings"
 
+const MAX_BACKUPS = 3
+
 export const DEFAULT_BINDINGS: Bindings = {
   moveUp: ["KeyW", "ArrowUp"],
@@ -200,10 +203,11 @@ function migrateStoryTimes(raw: unknown): SaveV1["progress"]["story"]["times"] {
 
 export function migrateSave(raw: unknown, slot = 0): SaveV1 {
-  const fallback = createDefaultSave(slot)
-  if (!isObject(raw)) {
-    return fallback
-  }
-  if (raw.version !== 1) {
-    return fallback
+  return tryMigrateSave(raw, slot) ?? createDefaultSave(slot)
+}
+
+/** Null when the data is not a save this build understands. Callers must not overwrite it blindly. */
+export function tryMigrateSave(raw: unknown, slot = 0): SaveV1 | null {
+  if (!isObject(raw) || raw.version !== 1) {
+    return null
   }
   const base = createDefaultSave(typeof raw.slot === "number" ? raw.slot : slot)
@@ -326,5 +330,5 @@ export function migrateSave(raw: unknown, slot = 0): SaveV1 {
     return merged
   } catch {
-    return fallback
+    return null
   }
 }
@@ -347,14 +351,52 @@ export async function writeMeta(meta: MetaSettings): Promise<void> {
 }
 
-export async function loadSlot(slot: number): Promise<SaveV1> {
-  const raw = await getPlatform().save.read(`${SAVE_KEY_PREFIX}${slot}`)
-  if (!raw) {
-    return createDefaultSave(slot)
+export type LoadedSlot = {
+  save: SaveV1
+  /** Where the unreadable original went, if there was one. */
+  backupKey: string | null
+  /** False when an unreadable original could not be copied. The slot must not be written. */
+  writable: boolean
+}
+
+async function backupRaw(slot: number, raw: string): Promise<string | null> {
+  const store = getPlatform().save
+  const prefix = `${BACKUP_KEY_PREFIX}${slot}.`
+  try {
+    const keys = (await store.listKeys(prefix)).sort()
+    for (const key of keys) {
+      if ((await store.read(key)) === raw) {
+        return key
+      }
+    }
+    const key = `${prefix}${Date.now()}`
+    await store.write(key, raw)
+    for (const old of keys.slice(0, Math.max(0, keys.length + 1 - MAX_BACKUPS))) {
+      await store.remove(old)
+    }
+    return key
+  } catch {
+    return null
   }
+}
+
+function parseSave(raw: string, slot: number): SaveV1 | null {
   try {
-    return migrateSave(JSON.parse(raw) as unknown, slot)
+    return tryMigrateSave(JSON.parse(raw) as unknown, slot)
   } catch {
-    return createDefaultSave(slot)
+    return null
+  }
+}
+
+export async function loadSlot(slot: number): Promise<LoadedSlot> {
+  const raw = await getPlatform().save.read(`${SAVE_KEY_PREFIX}${slot}`)
+  if (!raw) {
+    return { save: createDefaultSave(slot), backupKey: null, writable: true }
+  }
+  const save = parseSave(raw, slot)
+  if (save) {
+    return { save, backupKey: null, writable: true }
   }
+  const backupKey = await backupRaw(slot, raw)
+  return { save: createDefaultSave(slot), backupKey, writable: backupKey !== null }
 }
 
@@ -364,10 +406,11 @@ export async function writeSlot(save: SaveV1): Promise<void> {
 }
 
-export async function loadActiveSave(): Promise<SaveV1> {
+export async function loadActiveSave(): Promise<LoadedSlot> {
   const meta = await loadMeta()
-  const save = await loadSlot(meta.activeSlot)
+  const loaded = await loadSlot(meta.activeSlot)
+  const { save } = loaded
   const unlocked = await getPlatform().achievements.listUnlocked()
   const set = new Set([...save.progress.achievements, ...unlocked])
   save.progress.achievements = [...set]
-  return save
+  return loaded
 }
+++ b/src/core/session.ts
@@ -1,7 +1,25 @@
 import type { SaveV1 } from "./save"
 import { applyAccessibilityDom, applyThemeDom } from "./a11y"
-import { loadActiveSave, loadSlot, writeMeta, writeSlot } from "./save"
+import { syncAchievements } from "./achievements"
+import { loadActiveSave, loadSlot, writeMeta, writeSlot, type LoadedSlot } from "./save"
 
 let active: SaveV1 | null = null
+let writable = true
+let notice: SaveNotice = null
+
+/** Told to the player on the title screen. */
+export type SaveNotice = "backedUp" | "protected" | null
+
+export function getSaveNotice(): SaveNotice {
+  return notice
+}
+
+async function adopt(loaded: LoadedSlot): Promise<SaveV1> {
+  writable = loaded.writable
+  notice = !loaded.writable ? "protected" : loaded.backupKey ? "backedUp" : null
+  setSave(loaded.save)
+  await syncAchievements(loaded.save)
+  return loaded.save
+}
 
 export function getSave(): SaveV1 {
@@ -19,11 +37,13 @@ export function setSave(save: SaveV1): void {
 
 export async function initSession(): Promise<SaveV1> {
-  const save = await loadActiveSave()
-  setSave(save)
-  return save
+  return adopt(await loadActiveSave())
 }
 
 export async function persistSave(): Promise<void> {
   const save = getSave()
+  await syncAchievements(save)
+  if (!writable) {
+    return
+  }
   await writeSlot(save)
   await writeMeta({ activeSlot: save.slot })
@@ -31,8 +51,7 @@ export async function persistSave(): Promise<void> {
 
 export async function switchSlot(slot: number): Promise<SaveV1> {
-  const save = await loadSlot(slot)
-  setSave(save)
+  const save = await adopt(await loadSlot(slot))
   await writeMeta({ activeSlot: slot })
-  await writeSlot(save)
+  await persistSave()
   return save
 }
+++ b/src/scenes/TitleScene.ts
@@ -5,5 +5,5 @@ import { getAudio } from "../core/audio"
 import { preloadStoryMapArt } from "../modes/story/mapArt"
 import type { LanguageId } from "../core/save"
-import { getSave, persistSave } from "../core/session"
+import { getSave, getSaveNotice, persistSave } from "../core/session"
 import { applyThemeDom } from "../core/a11y"
 
@@ -18,4 +18,5 @@ export class TitleScene extends Phaser.Scene {
     const save = getSave()
     const dark = save.settings.theme === "dark"
+    const notice = getSaveNotice()
     const { root } = mountDomShell(
       this,
@@ -44,4 +45,5 @@ export class TitleScene extends Phaser.Scene {
         <h1>Bunny Meadow<span>.</span></h1>
         <p class="bm-tagline">${t("title.tagline")}</p>
+        ${notice ? `<p class="bm-tagline" role="status" data-ui="saveNotice">${t(`title.save.${notice}`)}</p>` : ""}
         <div class="bm-actions">
           <button type="button" class="bm-btn" data-ui="play">${t("title.play")}</button>
```

- [x] In the browser: set `bunnymeadow.save.0` to `{broken`, reload. The title shows the notice and
  a `bunnymeadow.backup.0.*` key holds the text.
- [x] Commit `fix(core): keep a copy of a save that cannot be read`.

### Task 6: Docs, review, PR

- [x] CHANGELOG Unreleased. GDD achievement table (`CH2_CLEAR`, `CH3_CLEAR`, Daily Moon planned, Soft
  Landing rule). UI.md (dev unlock rule, save notice, backup keys). STEAM.md (backup keys stay out
  of Auto-Cloud). `docs/modes/tasks/README.md` (Daily Moon).
- [x] `npm run build`, `npm audit`, then load every station once.
- [x] Review found two gaps in the code above, fixed with their own commits: a full store stopped the
  game at boot (`awardAchievement` now catches, with a test), and a Han or Still Silver restart
  cleared `stumbled` (now carried through `scene.restart`).
- [x] Review the diff against the spec, fix findings, open the PR with the template filled in.

## PR 2: test gates — `ci/test-gates`

### Task 7: Shared jump numbers

**Files:** create `src/modes/story/shared/jumpModel.ts`, `jumpModel.test.ts`; modify
`playerController.ts`, `scripts/check-jump-reach.mjs`.
**Interfaces:** `JUMP = { run: 260, dash: 520, dashTime: 0.16, jump: 720, air: 640, wallUp: 520, wallPush: 340 }`,
`reach({ gravity, rise, doubleJump, dash }): number` in px.

- [x] Built differently: the 311 and 631 px that `check:jumps` printed were wrong. Its gravity was 1200,
  the game's is 2800 (the controller adds the world value again on Mei's body). Measured in the
  game: single 134 px and 87 px high, double 221 and 154, limit about 300 to 310 px. `check:jumps`
  is removed. Movement in the game is unchanged, measured before and after.

### Task 8: Reach check

**Files:** create `src/modes/story/shared/reachGraph.ts`, `reachGraph.test.ts`,
`src/data/reach-exceptions.json`.
**Interfaces:** `stationReach(level): { connected: boolean; stuckAt: string[] }`.

- [x] Tests on tiny made-up chunks: plain hop, gap one px too wide, climb by wall bounce, mover at the
  far end of its travel, low gravity, exit above the spawn.
- [x] Run on all 46 stations and, beyond the plan, all 45 Endless chunks. 45 and 41 proven. Feather
  Line works off the reed mat. Four Endless chunks (bamboo tier 3, osmanthus tier 5) hold a gap no
  jump clears, replayed in the game. Reported to the author, maps not changed.
- [x] Gate: a Vitest case fails for an unproven station that is not listed, and for a listed station
  that is now proven.

### Task 9: Smoke

**Files:** create `e2e/smoke.spec.ts`, `playwright.config.ts`; modify `src/main.ts` (dev-only
`window.__bmGame`), `package.json` (`test:smoke`), `.github/workflows/ci.yml` (own job, Chromium).

- [x] Nine menus and modes, 46 stations, the failure rules from the spec.
- [x] Proven locally instead of on a scratch branch: a throwing station, a 404, a removed chunk floor, a
  stale exception and a drifted gravity each fail.
- [x] The job stays under five minutes, sharded if needed.

## PR 3: load size — `perf/load-size`

### Task 10: Art

**Files:** delete `public/Chapter3.png`, `public/Story-Background-ch2-1.png`; convert the three map
paintings to `public/*.webp`; move `MoonRabbit` to `docs/`; modify `mapArt.ts`, `PreloadScene.ts`,
`README.md`, links in `docs/story/`.

- [x] `grep -rn` each name across the repo first. Compare old and new at full size.
- [x] `preloadStoryMapArt(chapters)`: Preload awaits `["ch1"]`, Title warms the rest when idle.
- [x] Accept: at most 1 MB of art before the title (network log), `dist` under 5 MB, all three maps
  still draw, also when opened directly on a slow connection.

## PR 4: touch controls (I11) — `feat/touch-controls`

### Task 11: Virtual input

**Files:** modify `src/core/input.ts`; create `src/core/input.test.ts`.
**Interfaces:** `setVirtual(action: "left" | "right" | "jump" | "dash", down: boolean): void`,
`clearVirtual(): void`.

- [x] Tests: hold gives `moveX` every snapshot; jump press is one edge with `jumpHeld` until release
  (glide); keyboard plus touch does not double; blur, `stop()` and `clearKeys()` release everything.

### Task 12: Buttons and layout

**Files:** create `src/ui/TouchControls.ts`, `TouchControls.test.ts`; modify `StoryScene.ts`,
`EndlessScene.ts`, `BunnyJumpScene.ts`, `ControlCoach.ts`, `playfieldFrame.ts`, `SettingsScene.ts`,
`menu.css`, i18n.
**Interfaces:** `mountTouchControls(scene, { jump, active, pause }): void`. Built with a per-frame `active()`
instead of `setVisible`, so no scene can forget a state. Tested in Playwright with real touch events
instead of a DOM unit test.

- [x] Targets at least 56 px, safe-area insets, pointer capture, labels for screen readers.
- [x] Compact landscape header, portrait card, touch hints, one-button setting hidden.
- [x] Smoke on 844x390 with touch: hold right moves Mei, jump leaves the ground, dash covers ground,
  pause hides the buttons, a cancelled pointer stops her. Story, Endless and Bunny Jump.
- [ ] Author check on a real phone (`npm run dev -- --host`) before merge. `docs/iterations/i11-*.md`.

## PR 5: Han's moon (I12) — `feat/han-moon`

### Task 13: Moon as a pad

**Files:** modify `hanBoss.ts`, `levels.ts` (`boss.moonPad?: { x: number; y: number }`),
`moon_guanghan.json`; create `shared/landing.ts`, `landing.test.ts`.
**Interfaces:** `landsOn(feet, top, halfWidth, vy): boolean`, shared with `oldFaceBoss.ts`;
`HanFight.moonReady: boolean`, `HanFight.takeLanding(): boolean`, `HanFight.restMoon(x, y, done)`.

- [x] Tests for `landsOn`: from above, rising through, beside, below. Old Face behaves as before.
- [x] `moonPad` is reachable from the court floor by the PR 2 reach model.

### Task 14: Finale flow

**Files:** modify `StoryScene.ts`, i18n, `voices.json`, STORY, WORLDS, chapters, chapter1-overhaul,
LORE, `creatures/folk/han.md`, `universe/environments/moon.md`.

- [x] Order: settle, drift, four cards, control, landing, win. Burrow exit off after settling.
- [x] `retryStation` and `respawn` keep a settled Han. Leaving early does not clear the station. Found by
  the test: with reduced motion the cards could start before Mei touched the court, so the respawn
  point stayed at the station start. It now follows her last footing in the court.
- [x] Smoke drives it: settle Han through `__bmGame`, finish the cards, fall once, land, expect
  `moon_guanghan` cleared and Chapter 2 open. Repeat with reduced motion. Editor Play does not save.

## PR 6: readability and West Pool (I13) — `feat/lunar-readability`

### Task 15: Measure

**Files:** create `e2e/contrast.spec.ts`.

- [x] The 1.0 readings were real: the cap is drawn in the ground colour, which matched the sky, so Mei
  stood on an invisible line above the visible pad. The test samples Phaser's own frame.

### Task 16: Lunar pads

**Files:** modify `themeKit.ts`, `storyTextures.ts`, and `palettes.json` only if the lip is not enough.

- [x] Built for every station, not only lunar ones, because the vanishing cap was everywhere. 37 of 46
  at 3:1 (from 6). Nine listed with reasons in `e2e/contrast-known.json`, three of them lunar.
- [x] Stations whose caps already read do not change (9 measured identical). Pictures for the author.

### Task 17: West Pool

**Files:** modify `StoryScene.ts` (stamp marks), `storyTextures.ts`, `themeKit.ts`, west-pool.md.

- [x] Still surface line, pale shape, stamp marks with the existing aria label.
- [ ] Author approves the look.

## PR 7: docs and release — `docs/release-0.3.0`

### Task 18: Docs

- [x] README status, `docs/TODO.md`, docs index, ROADMAP snapshot, iterations I11 to I13. The CHANGELOG
  stays under Unreleased until the version is tagged.

### Task 19: Release, on the author's word only

- [ ] Version bump, tag `v0.3.0`, GitHub release, delete `cursor/ink-feather-brush-path-8c56`.
