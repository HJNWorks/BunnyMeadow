# UI refresh: Meadow Day and Lantern Night

Date: 2026-12-10 · Status: approved 2026-12-10 with the defaults · Hub: [docs index](../../README.md) ·
Plan: [2026-12-10-ui-refresh.md](../plans/2026-12-10-ui-refresh.md)

## Intent

The menus and the in-game bar look unfinished next to the painted maps. The title screen has had
no larger overhaul since it was first built, the World Map needs a scroll, Settings uses browser
default controls, and the Story bar takes the top of the screen. This track gives the whole UI
one look in two themes. The author chose direction A + B from the mockups shared on 2026-12-10:
**Meadow Day** is the light theme and **Lantern Night** is the dark one.

## What the review measured

Chrome on an Apple GPU, `npm run dev`, 2026-12-10.

| Finding | Evidence |
| --- | --- |
| Title shows no art | Text and four buttons on a flat fill. `docs/MoonRabbit.webp` (key art, logo painted in, 312 KB) is used only by the README |
| World Map scrolls at every size | Overflow 440 px at 1280×720, 260 at 1440×900, 178 at 1512×982, 80 at 1920×1080 |
| Story chrome takes the top | Header and button bar end at 136 px at every size: 19% of a 720 px screen |
| Dark theme breaks the Story bar | Bar keeps its light fill, text turns light: 1.04:1. Level name, goal, Mute and World Map cannot be read |
| Dark theme stops at the menus | Map cards, chapter chips and the play bars hard-code colours: WorldMapScene 35, ItemTray 37, StoryScene 27, MeadowScene 22, ControlCoach 12, EndlessScene 12, TouchControls 11, BunnyJumpScene 11 |
| Grey text is too faint | `--bm-muted` 3.67:1 and `--bm-eyebrow` 3.39:1 on the cream fill. Text needs 4.5:1 |
| Settings loses changes | Sliders, checkboxes and keys persist only on Save. Back throws them away. Theme alone saves at once |
| Settings looks default | Browser-blue sliders and checkboxes. Keys are typed as codes (`KeyR`) into text fields |
| Type is system default | Georgia and `system-ui`. Nothing is bundled, so the look changes per machine |

## Goals

1. One token set drives every menu and play bar, in both themes. No UI text below 4.5:1.
2. Title, Mode Select, World Map and Settings fit one screen from 1280×720 up, and in phone
   landscape (844×390), without a page scroll.
3. The Story playfield starts at most 72 px from the top at 1440×900 (today 146 px).
4. Settings save as you go and never lose a change.
5. The title still appears after at most 1 MB of art.

## Non-goals

- Game art: platforms, creatures, skies and map paintings stay as they are.
- New screens or modes. Customize and Achievements only pick up the tokens.
- The map editor and Asset Workshop beyond tokens.
- Splitting `StoryScene.ts`.

## Decisions for the author

The plan is written with the default. Comment on a line to change it.

| # | Question | Default |
| --- | --- | --- |
| D1 | Type | Fraunces for titles, Nunito for everything else, both bundled from `@fontsource-variable` (OFL), so the web and Steam builds look the same offline. Chinese falls back to the system serif and sans. Mockup B's Young Serif is dropped so both themes share type |
| D2 | Night replaces today's forest-green dark theme? | Yes. New saves still start in Day |
| D3 | Settings saving | As you go. The Save button goes. Back keeps every change |
| D4 | Title art | MoonRabbit key art, re-encoded to at most 200 KB. The `<h1>` stays for screen readers, hidden visually, since the logo is painted in |
| D5 | Title buttons | One large Play. Settings, Customize and Achievements become labelled icon buttons with today's names, so no new copy |
| D6 | Progress line under Play | Shows the furthest open station ("Chapter 1 · Cloud Stair · 0 of 3"). Clicking it opens the World Map at that world. Play still opens Mode Select |
| D7 | Story bar | One bar on the playfield: world and station name, hearts, carrots, stats, then icon buttons for Mute, Pause and World Map. The goal shows for 5 s at start and stays readable in Pause. Key chips leave the bar, and ControlCoach shows them at the bottom left |
| D8 | Which play bars | Story first (PR 6). Meadow, Tasks, Endless and Bunny Jump follow in PR 7 |
| D9 | Map on short screens | Below 560 px tall the station list slides over the map's right side and closes again. Above that it sits beside the map |
| D10 | Version | No bump in this track. The 0.3.0 tag stays on the author's word |

## Design

### Tokens

`menu.css` keeps one set of custom properties, redefined under `html.bm-theme-dark`. Scene CSS
strings use only tokens, so a theme switch reaches every screen.

| Token | Day | Night |
| --- | --- | --- |
| `--bm-bg` | `#f5f1e6` | `#141b2e` |
| `--bm-surface` | `#fffaf0` | `#1d2540` |
| `--bm-ink` | `#2f4a37` (8.6:1) | `#f3ecdc` (14.6:1) |
| `--bm-muted` | `#5f6e59` (4.8:1) | `#aab1c6` (8.0:1) |
| `--bm-accent` / `--bm-on-accent` | `#34583e` / `#ffffff` (8.0:1) | `#f0c76a` / `#1b2236` (9.9:1) |
| `--bm-warm` | `#dc854e` | `#e8823a` |
| `--bm-line` | `#d6dac6` | `#2f3852` |
| `--bm-glass` | `#fbf8efe8` | `#141b2ed0` |

High contrast keeps its own overrides on top of either theme. `--bm-eyebrow` and `--bm-card` stay
as aliases until PR 7 removes them.

### Shared controls

`src/ui/controls.ts` returns HTML strings for a segmented control, a switch, a slider, a keycap
binder and an icon button. Each is a real `<input>` or `<button>` with a drawn skin, so keyboard,
touch and screen readers work as before. The key binder listens for one keydown, shows `R`
rather than `KeyR`, and Escape cancels.

### Title

The key art fills the top band and fades into `--bm-bg`. Under it sit Play, the progress line
and three icon buttons. Theme and language stay at the top right. The dedication stays at the
bottom. In Night the art band is taller and fades into the night fill from 72% down so the
pond stays visible. Unless Reduced motion is on, a Canvas 2D overlay (`src/ui/titleArt.ts`)
heals the static sky specks once and animates star fly-in trajectories, drifting osmanthus
blossoms, multi-source light emission, water refraction with silver Moon Pool ripples, and
subtle Crane Envoy / Fox Hu micro-life at zero extra image bytes.

### World Map

One header row: back, chapter title, chapter tabs. Below it the map and a station panel side by
side, both as tall as the space left. The map keeps its aspect and crops at most 12% per side.
Pins sit on the painting, and the panel lists the stations of the chosen world with Play and
Leaderboard at its foot. The story beat and leaderboard panels open over the map.

### Settings

A left rail with four sections: Sound, Assists, Controls, Map tools (shown only when the tools
are). Theme and language sit at the top as segmented controls. Each change is saved at once,
and a quiet "Saved" line confirms it. Fullscreen moves into Assists.

### Play bars

One component, `src/ui/playBar.ts`, turns `.meadow-header` plus `.meadow-bar` into one slim row
in Story and, later, the other modes. Built in PR 6, it differs from D7 in two ways. The bar
stays above the playfield instead of floating on it, because a floating bar hides the top of
the level and the contrast test samples that area. One 50 px row still gives the field 90% of a
900 px screen. The goal also stays in the bar, cut with an ellipsis when long, instead of a 5 s
toast, so a player never loses it. Pause shows it in full. The phone layout in
`TouchControls.ts` keeps its compact form and reads the same tokens.

## Pull requests

Each PR passes `npm run build` and the smoke test, and stays near 150 changed lines per commit.

| PR | Scope | New check |
| --- | --- | --- |
| 1 | Tokens, Night theme, fonts, faint greys fixed, hard-coded UI colours moved to tokens | Unit test: every text token pair is at least 4.5:1 in both themes |
| 2 | Shared controls | Unit tests for the key binder |
| 3 | Settings | e2e: a change survives Back and a reload |
| 4 | Title | Load test stays under 1 MB with the key art |
| 5 | World Map | e2e: no page scroll at 1280×720, 1440×900 and 844×390 |
| 6 | Story bar | e2e: field top at most 72 px at 1440×900, bar text at least 4.5:1 in both themes |
| 7 | Meadow, Tasks, Endless, Bunny Jump bars, alias cleanup | Smoke test covers every bar in both themes |

## Risks

- Contrast test (`e2e/contrast.spec.ts`) samples the playfield. A floating bar covers the top, so
  its sample rows may need to move.
- Fonts add 76 KB (Latin subsets, measured in PR 1). They load after the title art and do not
  count toward the art budget.
- German labels run about 30% longer. The rail and the bar are checked in German at 1280×720.
  `e2e/languages-fit.spec.ts` does this in English, German and Chinese, at 1280×720 and 844×390.
  It found the German Settings title and Task bar name running into their neighbours. To fix it,
  the rail grew to 272 px, and the Meadow and Task bars show only the name, without eyebrow and
  tagline.
- New strings (section names, "Saved", the progress line) need the native German and Chinese
  read, added to the existing backlog item.
