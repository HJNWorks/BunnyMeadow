# UI refresh plan

Spec: [2026-12-10-ui-refresh-design.md](../specs/2026-12-10-ui-refresh-design.md), approved by the
author on 2026-12-10 with all defaults (D1 to D10). Each PR goes live once CI is green: squash-merge,
then the Pages workflow deploys `main`.

## Progress

- [x] PR 1 — tokens, Night theme, fonts (#24)
- [x] PR 2 — shared controls (shipped with 3 to 5)
- [x] PR 3 — Settings
- [x] PR 4 — Title
- [x] PR 5 — World Map
- [x] PR 6 — Story bar (#26)
- [x] PR 7 — other play bars, alias cleanup

## PR 1 — Tokens, Night theme, fonts (`feat/ui-tokens`)

1. `npm i @fontsource-variable/fraunces @fontsource-variable/nunito`. Import both in `src/main.ts`.
2. `menu.css`: the Day and Night token table from the spec. Add `--bm-surface`, `--bm-line`,
   `--bm-glass`, `--bm-font-display`, `--bm-font-ui`. Keep `--bm-card`, `--bm-border` and
   `--bm-eyebrow` as aliases. Headings use the display font, everything else the UI font.
3. `src/ui/themeTokens.ts` exports the token values, so the contrast test and `menu.css` agree.
   `themeTokens.test.ts`: every text pair is at least 4.5:1 in Day and Night.
4. Move UI colours in the CSS strings of `WorldMapScene.ts`, `StoryScene.ts`, `TouchControls.ts`,
   `ControlCoach.ts`, `ItemTray.ts` and `StoryTicker.ts` to tokens. Phaser colours stay.
5. Check: `npm run build`, smoke, and screenshots of Title, World Map, Settings and Story in both
   themes at 1440×900.

## PR 2 — Shared controls (`feat/ui-controls`)

1. `src/ui/controls.ts`: `segmented`, `toggle`, `slider`, `keyBinder`, `iconButton`, each returning
   HTML around a native `<input>` or `<button>`, plus `bindKeyCapture(el, onKey)`.
2. `src/ui/icons.ts`: the SVG icons used by title, settings and play bars.
3. Styles in `menu.css`. Unit test for key names and capture (Escape cancels, codes stored as before).

## PR 3 — Settings (`feat/ui-settings`)

1. Rail with Sound, Assists, Controls, Map tools. Theme and language as segmented controls.
2. Every input persists on change. Save button removed. Fullscreen in Assists.
3. e2e `settings.spec.ts`: move a slider, Back, reload, value kept.

## PR 4 — Title (`feat/ui-title`)

1. `public/title-art.webp` from `docs/MoonRabbit.webp`, at most 200 KB.
2. Art band, Play, progress line (furthest open station, opens World Map there), three icon buttons.
3. `load.spec.ts` keeps passing under 1 MB with the art.

## PR 5 — World Map (`feat/ui-map`)

1. Header row: back, chapter title, chapter tabs. Map and station panel side by side, sized to the
   viewport. Below 560 px tall the panel slides over the map.
2. e2e: no page scroll at 1280×720, 1440×900, 844×390.

## PR 6 — Story bar (`feat/ui-story-bar`)

1. `src/ui/playBar.ts` holds the bar styles and icon buttons. Story uses it. The goal stays in the
   bar, cut with an ellipsis when long, and shows in full in Pause.
2. Key chips move to the bottom left of the playfield. Touch layout keeps its compact form.
3. e2e: playfield top at most 72 px at 1440×900, bar text at least 4.5:1 in both themes.

## PR 7 — Other play bars (`feat/ui-play-bars`)

1. Meadow, TaskRun, Endless and Bunny Jump use `playBar.ts`. Their colours move to tokens. The bar
   gains a stats row (`.bm-play-stats`) and a compact row on phones. Story alone splits the bar
   apart on phones. Game art colours (field and preview fills) stay as they are.
2. Remove the `--bm-card`, `--bm-border` and `--bm-eyebrow` aliases.
3. e2e `play-bars.spec.ts`: every bar is one row at 1280×720 and all its text is at least 4.5:1 in
   both themes.

## Follow-up — language and phone fit (`fix/ui-fit`)

1. German Settings title fits the rail. Meadow and Task bars show only the name, so German stats
   never run into it. The Night Watch timer reads "Dawn" in every language (`hud.dawn`).
2. Menu shells tighten below 520 px tall: Mode Select and Task Select fit a phone held sideways.
3. The closed World Map panel is hidden and clipped, so focus can never scroll the page sideways.
4. e2e `languages-fit.spec.ts`: menus fit and cut no label, bars keep name, stats and buttons
   apart, in English, German and Chinese.
