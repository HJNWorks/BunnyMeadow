# Leaderboard Worker

The opt-in global board ([spec](../../docs/superpowers/specs/2026-12-10-global-leaderboard-design.md)).
A Cloudflare Worker with one D1 table. Board keys, names and run checks come from
`src/core/leaderboard/`, shared with the game.

| Route | Does |
| --- | --- |
| `POST /v1/runs` | `{ player, name, run }`. Checks the run, keeps the player's best |
| `GET /v1/boards?scope=&player=` | Top 20 for `story:total`, `story:<chapter>`, `story:<station>`, `endless:<difficulty>`, `jump:<difficulty>`, plus the player's own row |
| `PATCH /v1/players/<id>` | `{ name }` after a reroll |
| `DELETE /v1/players/<id>` | Removes the player's rows |
| `DELETE /v1/admin/players/<id>` | Same, with `Authorization: Bearer <ADMIN_TOKEN>` |

Rows never carry the player id: it is the only key to rename or remove. Tests in
`worker.test.ts` run the real SQL through `node:sqlite` with `npm test` at the repo root.

## Deploy

Live at `https://bunnymeadow-board.wagnerp4.workers.dev` with the D1 database `bunnymeadow-board`.
Wrangler is pinned here and installed only in this folder; it needs `npx wrangler login` once.

```sh
cd server/leaderboard
npm install            # wrangler only
npm run schema         # creates the table, safe to repeat
npm run deploy
npx wrangler secret put ADMIN_TOKEN   # once; the author keeps it in the macOS Keychain
```

To remove a faked score, find the player id in D1
(`npx wrangler d1 execute bunnymeadow-board --remote --command "SELECT player, value FROM runs WHERE board = 'jump:sprout'"`)
and call the admin route:

```sh
curl -X DELETE -H "Authorization: Bearer $(security find-generic-password -s bunnymeadow-board-admin -w)" \
  https://bunnymeadow-board.wagnerp4.workers.dev/v1/admin/players/<id>
```

The Pages build gets the URL as `VITE_LEADERBOARD_URL` (`.github/workflows/pages.yml`) and asks the
board for `story:total` after each deploy. A failed check warns; the game falls back to local times.
