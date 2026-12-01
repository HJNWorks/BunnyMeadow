# Release track: from the October build to v0.3.0

Date: 2026-12-01 · Status: approved 2026-12-01 with the defaults, PR 1 built · Hub: [docs index](../../README.md) ·
Plan: [2026-12-01-release-track.md](../plans/2026-12-01-release-track.md)

## Intent

Chapters 2 and 3 are playable, but the build was last touched on 2026-10-18. This track makes
it safe to show to players, then playable on phones, then finished where it stops short. It
covers ten findings from a review on 2026-12-01 as seven pull requests, worked one after another.

## What the review measured

| Finding | Evidence |
| --- | --- |
| Build gate passes. All 46 stations load | Headless Chrome on an Apple GPU: no console errors, about 60 fps. First seconds of each station only, completion not tested |
| Dev unlock is shown to players | `WorldMapScene.ts:243`, also live on Pages |
| Four achievements cannot be earned | No code awards `TASK_DAILY`, `PANTRY_5`, `ALL_MAPS`, `PERFECT_HEARTS` |
| An unreadable save is overwritten | `save.ts` returns a blank save, the next `persistSave` replaces the original |
| The dev map writer takes requests from any site | A POST with a foreign `Origin` and `Host` reached the handler. Vite's own host check answers 403 for pages, but plugin middleware runs before it. Dev server only, Pages is not affected |
| The commitlint check fails on every PR | Found on PR #2: the action refuses `commitlint.config.js` and asks for `.mjs`. The message itself passes |
| Known-vulnerable dev dependencies | `npm audit`: 2 high, 1 moderate |
| Story cannot be played by touch | Emulated phone: three taps, Mei moved 0 px |
| Title waits for 9.3 MB of map art | `PreloadScene` awaits three PNGs |
| `dist` is 23 MB | Six large PNGs, 18.5 MB. `Chapter3.png` is byte-identical to `Story-Background-ch3.png` |
| Lunar stations are hard to read | Platform against backdrop, median contrast: Guanghan 1.82, Outer Cold 1.79, Mortar 1.89, Wells 1.35 |
| "One-button touch" does nothing | No scene reads the setting |

## Goals

1. Players cannot reach dev controls by accident, lose a save silently, or chase an achievement
   that does not exist.
2. `npm audit` reports 0, on a Node version that still gets fixes.
3. CI catches a station that fails to load and a hop that cannot be made.
4. Story, Endless and Bunny Jump can be played on a phone.
5. The title appears after at most 1 MB of art.
6. Chapter 1 ends the way [STORY.md](../../STORY.md) says it does.
7. Every pad on the required path of a lunar station reads against its backdrop.

## Non-goals

- Desktop shell, Steam store, global leaderboard, persistence server (M6 to M8 stay postponed).
- New stations, creatures or folklore. Palace walk toward 18 chunks stays later.
- Building Daily Moon or one-button touch mode.
- Splitting `StoryScene.ts`.

## Decisions for the author

The plan is written with the default. Comment on a line to change it.

| # | Question | Default |
| --- | --- | --- |
| D1 | `5cf296a` brought dev unlock back on purpose. Who may use it? | `npm run dev`, and Pages with `?dev=1` in the URL. Hidden and ignored otherwise |
| D2 | Map editor and Asset Workshop for players? | Unchanged. UI.md documents them as on |
| D3 | When is Soft Landing (`PERFECT_HEARTS`) earned? | World 1 or later, no heart lost and no restart since entering the station, invincible mode off. A clean second visit counts |
| D4 | Chapter 2 and 3 achievements? | Two new ids, `CH2_CLEAR` "Far Silver" and `CH3_CLEAR` "West Walker". Copy names the chapter only. German and Chinese copy needs your read |
| D5 | `TASK_DAILY` with no Daily Moon mode? | Keep the id for Steam, mark it `planned`, leave it off the list |
| D6 | When does Guanghan count as cleared? | On landing on Han's moon, as chapters.md says. A fall after Han settles does not restart the fight |
| D7 | Order | Test gates and load size move ahead of touch, so later work is guarded and phones benefit first |
| D8 | `.cursor/rules/pages-push.mdc` pushes to `main` without review. CONTRIBUTING asks for PRs | This track uses PRs. Rule removed at the author's word (2026-12-01), in PR 1 |
| D9 | Version | Bump to 0.3.0 and tag only in PR 7, and only after you say so there |
| D10 | Node | CI moves from 20 (end of life since April 2026) to 24. Minimum to develop becomes 22.12 |

## Design

### PR 1 — Release hygiene (items 1 to 4)

**Dev controls.** `src/core/devTools.ts` answers one question, `devToolsEnabled()`. The World Map
renders the button only when it is true, and `devOpen` in `path.ts` ignores a leftover
`devUnlockAll` otherwise, so saves that already have the flag follow the normal chain.

**Achievements.** Two kinds. *Provable* ones are derived from the save by `earnedFromSave` and
synced on load and on every `persistSave`, so old saves catch up and no scene needs its own
unlock code. *Event* ones (`FIRST_HOP`, `BASKET_FULL`, `HOME_SAFE`, `PERFECT_HEARTS`) are awarded
where they happen. The Chapter 3 ending skips the normal win path, so Soft Landing is awarded
there too. A test fails if a listed achievement has no way to be earned.

**Saves.** `loadSlot` reports whether the stored data was readable. If not, the raw text goes to
`bunnymeadow.backup.<slot>.<time>` (newest three, no duplicates) and the title screen says so. If
the copy cannot be written, the slot is not written either during that visit. A newer save
version counts as unreadable, which protects players when a tab runs an old build. Restoring a
backup is manual. SaveV1 does not change.

**Dependencies and dev server.** `npm audit fix` stays inside current ranges (Vite 6.4.6). The
commitlint config becomes `.mjs`, which the CI action requires. The dev
server listens on localhost, `npm run dev -- --host` opts in to the network. The map writer
accepts only JSON from its own page on a loopback host. Vitest 5 is added as the test runner:
Vitest 3 fits Node 20 but carries two critical advisories.

### PR 2 — Test gates (item 8)

- **Smoke.** Playwright starts the dev server, opens every menu and all 46 stations, and fails on
  a page error, a console error, an HTTP error, or a station that is not running after 1.5 s. The
  list comes from `listStoryLevels()`. A dev-only `window.__bmGame` gives the test its handle. No
  frame-rate assertion: CI has no GPU.
- **Reach.** `check:reach` builds a graph of standable tops per station (pads, mover travel, walls
  where `wallBounce` is on) and checks that spawn connects to the exit. Reach comes from the
  numbers in `playerController.ts`, moved to `jumpModel.ts` so the game and the check share them,
  with 0.42 g for `lowGravity`. It is conservative, so it starts as a report. Stations it cannot
  prove go in a checked-in list with a reason, and only a new failure breaks the build.

Rejected: a bot that plays each station. It would prove more, but is slow and flaky, and the
cost returns with every layout change.

### PR 3 — Load size (item 9)

Delete `Chapter3.png` and `Story-Background-ch2-1.png` (no references in `src`; docs and prompts
are checked first). Map paintings become WebP at quality 82: 9.3 MB to 1.1 MB, measured. The
README picture moves to `docs/` so it is not deployed. Preload waits for Chapter 1 only; the
others load when the title is idle.

Code splitting is dropped. The review suggested it, but the bundle is mostly Phaser; the editor
and workshop are about 160 KB of source, and StoryScene imports the editor synchronously.

### PR 4 — Touch controls, iteration I11 (item 5)

`InputBus` gains `setVirtual(action, down)`; scenes keep reading `snapshot()` and do not change.
`src/ui/TouchControls.ts` draws left, right, jump and dash for Story and Endless, and left, right
and dash for Bunny Jump. Pointer events with capture, so sliding between left and right works and
a lost pointer always releases. Shown on `(pointer: coarse)` or after the first touch, hidden
while paused or in dialogue. In landscape under 500 px the header collapses so the playfield
uses the full height; portrait shows a turn-your-phone card. Hints show touch symbols. The dead
one-button setting is hidden until the mode exists; its save field stays.

### PR 5 — Han's moon, iteration I12 (item 6)

1. Han settles. His moon drifts to an authored rest, `boss.moonPad` (at once with reduced motion),
   because Han can settle anywhere in the court.
2. The four cards play as the gift beat. The last one changes to: "The Crane Envoy carries Yue and
   the kits home. Mei stays a little longer."
3. Control returns. The burrow exit is gone and the objective is "Jump onto Han's moon."
4. Landing from above clears the station, as the Old Face seal does today.

A fall in step 3 respawns in the court with Han settled. `retryStation` restarts the scene for
Han today, so that path needs a settled check. Copy in three languages plus `voices.json`.
STORY, WORLDS, chapters and LORE drop their "visual only" notes.

### PR 6 — Readability and West Pool art, iteration I13 (item 7)

Goal: median contrast of at least 3:1 between the top edge of pads on the required path and
their backdrop, in every lunar station. Dim lips and reflections are meant to be faint and are
excluded. The measuring script joins the repo first: today's version reads 1.0 in Paper Lights
and First Steps, where the visible pad is probably a separate sprite, so it must be fixed before
its numbers count. Then a light top lip on lunar pads above the night overlay, before touching
palettes. West Pool gets a still surface line, the pale shape under it, and four stamp marks
instead of hearts. Before and after pictures go in the PR; the look is the author's call.

### PR 7 — Docs and release (item 10)

README version and status, `docs/TODO.md`, docs index lines that call live chapters planned, the
Daily Moon note, iterations table, CHANGELOG for 0.3.0. The branch
`cursor/ink-feather-brush-path-8c56` was merged as PR #1 and can be deleted.

## Risks

| Risk | Answer |
| --- | --- |
| Retroactive achievements surprise a player | They are only ones the save proves |
| WebP support | Every browser that runs Phaser 4's WebGL has it |
| Reach check cries wolf | Report first, reasoned exceptions, gate new failures only |
| Emulated touch is not a phone | PR 4 is not merged before a check on a real device |
| A lip above the night overlay looks wrong | Author approves pictures before merge |

## Review

Each PR: CI green, the PR template filled in, a review of the diff against this spec, then the
author merges. The next PR starts from the merged `main`. Nothing is merged, tagged or released
without the author.
