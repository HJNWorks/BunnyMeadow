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
