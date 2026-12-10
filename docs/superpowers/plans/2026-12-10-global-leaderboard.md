# Global leaderboard plan

Spec: [2026-12-10-global-leaderboard-design.md](../specs/2026-12-10-global-leaderboard-design.md),
approved by the author on 2026-12-10 with the defaults (L1 to L6). Each PR goes live once CI is
green: squash-merge, then the Pages workflow deploys `main`.

## Progress

- [x] PR 1 — spec and plan
- [ ] PR 2 — shared rules
- [ ] PR 3 — Worker and schema
- [ ] PR 4 — platform leaderboard, save fields, sending runs
- [ ] PR 5 — board views and the sharing switch
- [ ] PR 6 — deploy

## PR 2 — Shared rules (`feat/board-rules`)

1. `src/core/leaderboard/boards.ts`: board keys, scopes, which way a board sorts.
2. `src/core/leaderboard/names.ts`: name indices, tag from the player id, translated lists
   (`board.adj.*`, `board.animal.*` in en, de, zh).
3. `src/core/leaderboard/rules.ts`: bounds per board and `eligible(save, context)`.
4. Unit tests for all three.

## PR 3 — Worker (`feat/board-worker`)

1. `server/leaderboard/`: `package.json` (wrangler only), `wrangler.toml`, `schema.sql`,
   `src/worker.ts` (routes, CORS, rate limit), `src/store.ts` (SQL behind a small interface).
2. Tests in `server/leaderboard/*.test.ts` run the SQL through `node:sqlite`. Vitest picks them up.

## PR 4 — Client (`feat/board-client`)

1. `Leaderboard` in `src/core/platform/types.ts`, the web version in `web.ts`.
2. Save: `player.boardId`, `player.boardName`, `settings.shareTimes`, with migration tests.
3. Story, Endless and Bunny Jump send eligible runs.

## PR 5 — Views (`feat/board-views`)

1. `src/ui/globalBoard.ts`: Mine / Everyone switch, sharing switch, name and reroll, remove.
2. World Map Leaderboard overlay, Endless lobby, Bunny Jump result card.
3. e2e `global-board.spec.ts` with `page.route` standing in for the server.

## PR 6 — Deploy (`chore/board-deploy`)

1. Create the D1 database, apply `schema.sql`, set the admin secret, deploy the Worker.
2. `VITE_LEADERBOARD_URL` in `pages.yml`. A curl check against the live Worker.
