# Global leaderboard

Date: 2026-12-10 · Status: approved 2026-12-10 with the defaults ("your suggestions") · Hub:
[docs index](../../README.md) · Plan: [2026-12-10-global-leaderboard.md](../plans/2026-12-10-global-leaderboard.md)

## Intent

Every score lives in the browser save today. The World Map's Leaderboard shows your own Story
times, the Endless lobby your own top 10 per difficulty, Bunny Jump your best height. The roadmap
parked a global board as "later" for timing, not for a missing piece. This track adds one shared
board for players who opt in, without accounts and without changing how the game plays.

## What exists

| Score | Where | Kept |
| --- | --- | --- |
| Story station times | `progress.story.times` (`recordStoryAttempt`) | Every attempt and the best per station. Chapter sum and full-story total are sums of bests. Story ignores the difficulty preset (`baselineDifficulty`) |
| Endless distance | `progress.endlessRuns` | Top 10 per difficulty, with seed and date |
| Bunny Jump height | `progress.bunnyJumpBest` | One best. The run uses the difficulty preset (hearts, disc height) |

The site is static GitHub Pages, so a shared board needs a small server.

## Goals

1. Players who opt in see a global top 20 next to their own times: Story total, each chapter and
   each station, Endless per difficulty, Bunny Jump per difficulty.
2. Nothing leaves the browser unless the player switches sharing on. Sharing stays off by default.
3. No free text, no accounts, no IP addresses stored.
4. A missing or broken server never breaks a run. The board says it is unreachable, and play goes on.
5. The desktop build can swap the backend (Steam leaderboards) without touching game code.

## Non-goals

- Tamper-proof scores. Scores come from the browser. See the fairness section.
- A daily Endless seed. It pairs well with a board and goes to the backlog.
- Friends, chat, replays, ghost runs.
- Uploading times recorded before sharing was switched on. They carry no assist record.

## Decisions (defaults taken)

| # | Question | Default |
| --- | --- | --- |
| L1 | Which boards | Story: total, chapter sums, station bests (one board, Story ignores difficulty). Endless: distance per difficulty. Bunny Jump: height per difficulty |
| L2 | Server | A Cloudflare Worker with a D1 database, in `server/leaderboard/` with its own `package.json`, so the game's install stays as it is. Its URL reaches the Pages build as `VITE_LEADERBOARD_URL`. Without it the global view stays hidden |
| L3 | Names | Generated: adjective plus animal from two lists of 16, shown in the player's language, plus a three-digit tag from the player id ("Mossy Hare #417"). A reroll button. No free text, so nothing to moderate |
| L4 | Opt-in | A "Share my times" switch in the Leaderboard overlay and the Endless lobby, off by default. Only runs finished after it is on are sent. "Remove my times" deletes the player's rows on the server |
| L5 | Fair runs | The client sends a run only without Invincible, Slow time, Auto dash, dev tools, the map editor and custom difficulty overrides. The server checks bounds, rate-limits per IP through Cloudflare's rate-limit binding (the IP is never stored), and has an admin delete behind a secret |
| L6 | Data kept | Random player id, name indices, board key, value, Endless seed, date. Nothing else |

## Design

### Shared rules (`src/core/leaderboard/`)

Pure TypeScript with no Phaser, imported by both the game and the Worker:

- Board keys: `story:<stationId>`, `endless:<difficulty>`, `jump:<difficulty>`. Story chapter
  and total boards are not stored; the server sums each player's station bests, like
  `storyTimeRows` does locally, and lists only players with every station of the scope.
- Names: index pairs into translated lists, plus the tag.
- Bounds, from the movement numbers (`JUMP.dash` 520 px/s, `METER_PER_PX`, `PX_PER_METER`):
  a station takes at least 3 s and at most 1 h. An Endless or Bunny Jump run cannot cover more
  ground than its duration at twice dash speed, plus a small allowance.
- `eligible(save, context)`: sharing on, no assist, no dev tools, no editor, no overrides.

### Server (`server/leaderboard/`)

One table, one row per player per stored board, keeping the best:

```sql
CREATE TABLE runs (
  player TEXT NOT NULL,   -- random id from the client
  board  TEXT NOT NULL,   -- story:<station> | endless:<difficulty> | jump:<difficulty>
  value  INTEGER NOT NULL, -- ms for Story (lower wins), metres otherwise (higher wins)
  name   INTEGER NOT NULL, -- adjective * 16 + animal
  seed   INTEGER,          -- Endless only
  at     TEXT NOT NULL,
  PRIMARY KEY (player, board)
);
```

| Route | Does |
| --- | --- |
| `POST /v1/runs` | Checks bounds, keeps the better of old and new, answers with the player's rank |
| `GET /v1/boards?scope=` | Top 20 for `story:total`, `story:ch1`, `story:<station>`, `endless:<difficulty>`, `jump:<difficulty>`. `&player=` adds that player's own row and rank |
| `PATCH /v1/players/<id>` | New name after a reroll |
| `DELETE /v1/players/<id>` | Removes every row of that player |
| `DELETE /v1/admin/players/<id>` | Same, with the admin secret, for faked scores |

CORS allows the Pages origin and `localhost:8080`. Tests run the real SQL through Node's
built-in `node:sqlite`, so no Cloudflare tooling is needed in CI.

### Client

- `Platform` gains `leaderboard`: `available`, `submit(run)`, `top(scope, player?)`,
  `rename(player, name)`, `remove(player)`. The web version uses `fetch` with a 5 s timeout and
  never throws into a scene. Desktop can later answer with Steam leaderboards.
- Save gains `player.boardId` (made when sharing first turns on), `player.boardName` and
  `settings.shareTimes`, migrated with defaults.
- Story sends a station time on a clear. Endless and Bunny Jump send at the end of a run.
- The World Map Leaderboard overlay and the Endless lobby gain a Mine / Everyone switch, the
  sharing switch, the player's name with reroll, and "Remove my times". Bunny Jump shows its
  global top 5 on the result card.

## Fairness

The client can be changed, so a determined player can post any score. For a hobby game the
defence is: the eligibility rule, bounds per board, the rate limit, and an admin delete. Stronger
checks (per-station floors from the reach graph, server replay) are later work if fakes show up.

## Privacy

The overlay says what is sent: a random id, the generated name and the score. No IP is stored;
the rate limit keys on it in memory at the edge only. "Remove my times" deletes everything.

## Pull requests

| PR | Scope | New check |
| --- | --- | --- |
| 1 | This spec and plan | - |
| 2 | Shared rules: board keys, names, bounds, eligibility | Unit tests |
| 3 | Worker and schema, not deployed | Unit tests on real SQL through `node:sqlite` |
| 4 | Platform leaderboard, save fields, sending runs | Unit tests for migration and eligibility |
| 5 | Board views and the sharing switch | e2e with the server mocked by `page.route` |
| 6 | Deploy: D1, Worker, `VITE_LEADERBOARD_URL` in Pages | A live request from CI after deploy |

## Risks

- Deploying needs the author's Cloudflare login on this machine (`wrangler login`). PRs 1 to 5
  ship without it: with no URL the global view stays hidden.
- Name lists in German and Chinese need the native read in `docs/TODO.md`.
- D1 free tier limits (5 M reads a day) are far above this game's traffic.
