# Story Mode Map Standard & Data Pipeline

Status: live. Hub: [chapters.md](chapters.md). Editor notes: [../editor/README.md](../editor/README.md).

This page documents the numeric quality standard for Story Mode stations, how story level and chunk JSON files are discovered at runtime, and how `src/data/editor-out/` and `src/data/editor-shipped-stamp.json` relate to the runtime data.

## Measuring stations

Run the zero-dependency read-only audit script against the current working tree:

```sh
npm run audit:story                              # full summary, near-duplicate pairs, placement anomalies
npm run audit:story:check                        # PASS/FAIL per station against the standard (non-zero exit on failure)
npm run audit:story:check -- w1_1_soft_paths     # check one or more specific stations
npm run audit:story:check -- --chapter=ch2       # check all stations in a chapter (ch1, ch2, or ch3)
npm run audit:story -- --json                    # machine-readable JSON output
```

Filtered checks still compute cross-station layout similarity against **all** playable stations so `peerSim` remains accurate.

## Numeric thresholds (`audit:story:check`)

Viewport is `1920 × 1080 px` (`1 screen = 1920 px`, standard chunk = `960 px`). Thresholds are anchored to the strongest shipped stations (`ch2_outer_3_gate`, `ch2_outer_2_columns`, `ch2_mortar_1_bowls`, `ch2_cassia_2_closing`).

| Category | Metric | Standard Path | Vertical Tower (`height > 1080`, `netClimb ≥ 800`) | Special (Boss / Chase / W0 Intro / Finale) |
| --- | --- | --- | --- | --- |
| **Length** | Horizontal width | `≥ 3,840 px` (`≥ 2.00 screens`, `≥ 4 chunks`) | `≥ 1,920 px` (`≥ 1.00 screen`, `≥ 2 chunks`) | `≥ 1,920 px` (chases `≥ 2,400 px`; `moon_guanghan ≥ 8,640 px`) |
| **Length** | Verticality | Vertical span `≥ 350 px` | Peak climb `≥ 1,200 px` | — |
| **Distinct** | Distinct sections | `≥ 3` | `≥ 2` | `≥ 2` |
| **Distinct** | Unique chunk patterns | `≥ 3` | `≥ 2` | `≥ 2` |
| **Distinct** | Cross-station layout sim | `< 60%` vs every other station | `< 60%` | `< 60%` |
| **Distinct** | Intra-station chunk sim | `< 75%` between any two chunks in the same station | `< 75%` | `< 75%` |
| **Props** | Authored `chunk.decor` | `≥ 5.0 / screen` | `≥ 4.0 / screen` | `≥ 4.0 / screen` |
| **Props** | Decor + env features | `≥ 10.0 / screen` | `≥ 14.0 / screen` | `≥ 6.0 / screen` |
| **Props** | 480 px slice coverage / CV | `≥ 80%` / `≤ 0.65` | `≥ 75%` / `≤ 0.75` | `≥ 75%` / `≤ 0.75` |
| **Props** | Max no-prop gap | `≤ 720 px` | `≤ 600 px` | `≤ 760 px` |
| **Collectibles** | Density & counts | `≥ 6.0 / screen`, `≥ 8` carrots, `≥ 2` items | `≥ 10` total, `≥ 7` carrots | `≥ 4.0 / screen`, `≥ 6` carrots |
| **Collectibles** | Max X-gap / cleanliness | `≤ 760 px`, `0` stacked (`< 24 px`), `0` off-path/embedded | `≤ 700 px`, `0` stacked, `0` off-path/embedded | `≤ 760 px`, `0` stacked, `0` off-path/embedded |
| **Integrity** | Max dead stretch | `≤ 480 px` | `≤ 480 px` | `≤ 480 px` |
| **Integrity** | Structural cleanliness | `0` overhanging chunk platforms, `0` flat-slab chunks, `0` exits sliced by solids (`exit_in_solid`), `0` solid-embedded/void creatures, non-empty `moonLine` & `objective`, checkpoint unless `noCheckpoint: true`, `0` TODO markers | Same | Same |

### Mechanical placement checks (`audit:story:check`)

In addition to the numeric thresholds above, `audit:story:check` runs seven geometry and physics placement checks (`scripts/audit-reach.mjs` and `scripts/audit-placement-checks.mjs`) so placement regressions fail mechanically rather than only on visual review:

| # | Token in `--check-standard` | Kind | What it checks & data-driven allow-lists |
| --- | --- | --- | --- |
| 1 | `unreachableColl:<n>` | Fail | Every carrot and item must be reachable from `playerSpawn` under the full `ReachSim` jump/gravity/mover/ride/vent model (matching `check:reach`). |
| 2 | `pickupInSolid:<n>`, `pickupHidden:<n>` | Fail | No carrot or item sprite box may overlap a solid (`platform` excl. `reed`, `wall`, `ceiling`) or foreground decor (`depth >= 2` in `spawnDecor.ts`). Background decor (`heartwood`, `moonDoor`, `crater`, `chimeFrame`, `mast`, `reflection`, `grass`) is allowed behind pickups. |
| 3 | `decorFloating:<n>`, `decorClip:<n>` | Fail | Grounded props and visible `walls` must sit on solid non-breakable support (including stationary `amplitude=0` docks or world floor `y >= 1076`), never on breakable ledges or in mid-air, and must not clip into platforms or walls. Data-driven allow-lists: backdrop/illusion (`heartwood`, `wound`, `falseMouth`, `reflection`), ceiling/underside (`stalactite`, `rim`, must still touch a solid above/below), Dust Sea (`crater` in `dust`/sea floor `bot >= 980`, `mast` in `dust`), `mortar` wrapping `bowl`, `moonDoor` framing gate walls or top 20% arch lintels, and floor-reaching `column` piers (`bot >= 1076`). |
| 4 | `hazardFooting:<n>` | Fail | No decor over deadly `water` or `dust` hazards that reads as footing. Allow-lists: `reflection` only in stations that have both `well_silver` and `dim` platforms (Quiet Wells / Mirror Sky), `crater` and `mast` in `dust`, floor-reaching `column` piers, and grounded props resting on solid pads above the water line. |
| 5 | `moverSweep:<n>`, `rideBlocked:<n>` | Fail | No platform (including `reed`), wall, ceiling, or foreground decor inside a moving mover's travel sweep, and no platform, wall, ceiling, or mover inside a `ride` (tiger ride) waypoint corridor (including Mei's rider clearance; non-solid decor at `depth <= 3` sits behind the depth-4 tiger and depth-5 player). Mechanical pairings from `moversHazards.ts` are allowed: `screen` behind its gate pier wall, `bark` in `wound` trunk wood, `pestle` resting in `mortar`/`bowl`, and `roller` inside `trough`. |
| 6 | `poolPlacement:<n>` | Fail | Every Moon Pool must sit cleanly on solid non-breakable ground (`10 <= floorY - y <= 44`; catches sunk, floating, and unsupported pools) and, when `noCheckpoint` is not set (so `StoryScene.ts` spawns a `story_pool` checkpoint sprite), must not rest on or overlap foreground decor (`log`, `bowl`, `column`, etc.). |
| 7 | `WARN: propPadding:...` | Warning | Non-blocking padding signal when a multi-screen station (`>= 6` slices, `>= 8` props) has near-zero slice CV (`<= 0.10`), ruler-fixed prop X-spacing (`gapCV <= 0.22`), or `>= 5` same-kind props stamped at fixed intervals (`gapCV <= 0.12`). |

Every map change must also keep the repo build and smoke gates green (`npm run build`, which runs `check:reach`, `check:path`, `check:endless`, contrast tests, and `tsc`, plus `npm run test:smoke`).

## Auto-discovered chunks and levels

Both registries discover JSON files automatically via Vite `import.meta.glob` (eager JSON):

- **Story chunks:** `src/systems/ChunkAssembler.ts` loads `src/data/chunks/*.json` (and `src/data/chunks/endless/*.json` for Endless).
- **Story levels:** `src/modes/story/levels.ts` loads `src/data/story/**/*.json` and sorts deterministically by chapter, world, and station index.

Rules enforced on load and by `src/systems/ChunkAssembler.test.ts`:

- Every chunk file's stem must match its internal `"id"` field (`src/data/chunks/<id>.json`).
- Every story level file's stem must match its internal `"id"` field (`src/data/story/<world>/<id>.json`).
- No duplicate IDs and no unreferenced/orphaned chunk files under `src/data/chunks/`.

Adding a new chunk to a station only requires creating `src/data/chunks/<new_id>.json` and adding `"<new_id>"` to that station's `chunks` array — no shared TypeScript registry files need editing.

## Runtime JSON vs `src/data/editor-out/` and `editor-shipped-stamp.json`

### Source of truth

**Runtime JSON (`src/data/story/**/*.json` and `src/data/chunks/*.json`) is the single source of truth.**

- The game, unit tests (`check:reach`, `ChunkAssembler.test.ts`), and Playwright smoke tests read **only** `src/data/story/**/*.json` and `src/data/chunks/*.json`.
- `src/data/editor-out/*.editor.json` is **never loaded at runtime**. Those files are optional local dumps written by the in-browser Story Map Editor (`Set active` / `Apply maps` via Vite's dev-only `/__bm/write` middleware). Twelve of the thirteen Chapter 3 stations do not even have `.editor.json` files.
- `scripts/bake-editor-out.mjs` is a **one-way** bridge that copies `.editor.json` bundles from `src/data/editor-out/` into `src/data/story/` and `src/data/chunks/`.

### Is editing runtime JSON directly safe? Do map workers need to re-bake?

- **Yes, editing runtime JSON directly is safe and recommended.** Map workers should edit `src/data/story/<world>/<station>.json` and `src/data/chunks/<chunk>.json` directly.
- **Do not run `node scripts/bake-editor-out.mjs` (with no arguments) after editing runtime JSON directly.** Running a full bake overwrites runtime JSON for all 34 stations present in `src/data/editor-out/` with whatever stale bundle happens to live there.
- If you edit a specific station in the in-browser Story Map Editor and want to bake just that station without clobbering others, pass its ID:
  ```sh
  node scripts/bake-editor-out.mjs --no-stamp <station_id>
  ```

### Role of `src/data/editor-shipped-stamp.json` and avoiding parallel merge conflicts

`src/data/editor-shipped-stamp.json` is imported only by `src/modes/story/editor/overlayStore.ts` (`EDITOR_SHIPPED_STAMP`). Its sole job is invalidating stale browser `localStorage` editor overlays (`bunnymeadow.editor.overlay.v2`) when a player who previously clicked **Set active** in the in-browser editor loads a newer shipped build. Fresh browsers and normal players are completely unaffected by it.

Note that `overlayMatchesShipped()` already invalidates a station's browser overlay automatically whenever its `chunks` list changes (for example, adding a new chunk to lengthen a station).

To avoid merge conflicts across parallel map PRs:

1. **During parallel map work:** Do **not** touch `src/data/editor-shipped-stamp.json` or `src/data/editor-out/`. Each chapter/station worker edits only its own disjoint files under `src/data/story/` and `src/data/chunks/`.
2. **After a batch of map PRs lands (if editor-overlay invalidation is wanted):** Run `node scripts/bake-editor-out.mjs --stamp-runtime` once in a follow-up commit to recompute the stamp directly from runtime JSON (`src/data/story/` + `src/data/chunks/`).
3. **Long-term cleanup (follow-up proposal):** Compute `EDITOR_SHIPPED_STAMP` at build time in `vite.config.ts` (or hash the shipped `def` + `world` per station inside `overlayStore.ts`) and remove the checked-in `src/data/editor-shipped-stamp.json` file altogether.
