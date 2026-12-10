- story:
    - Chapters: [story/chapters.md](story/chapters.md). Chapter 1 live. Chapter 2 first stations live. Chapter 3 West of Silver: all six worlds and thirteen stations live.
    - Later: Remaining palace walk toward 18 chunks
      ([story/chapter1-overhaul.md](story/chapter1-overhaul.md)). Chapter 2 stations 2
      and 3. Far Silver One Moon Pool. Chapter 3 stations.

- moon tasks:
    - bunny jump (Moon Tasks, live)
        - == doodle jump
    - bunny up:
        - == only-up
        - simulate only-up with our game engine 
            - you get higher an higer in meters, but you can fall down to the very bottom at any time. 
            - again path from burrow to moon.
    - endless (goes here)
    - meadow
    - night watch
    - hide and seek

- alternate path optimization problem
    - offer more difficult alternate paths that allow a faster play-style

in general: playstyle variability optimization problem

evil Mei as hidden boss on first map

lantern mobs?

## Backlog from the release track (2026-12-02)

Moved here by the author, not dropped. See [the spec](superpowers/specs/2026-12-01-release-track-design.md).

- Real-phone check for touch controls (PR #6, I11): `npm run dev -- --host`, open the Network
  address on a phone. Thumb reach, no scroll or zoom, the notch side. Emulated tests pass.
- Native read of the German and Chinese copy added by the release track:
  `ach.CH2_CLEAR.*`, `ach.CH3_CLEAR.*`, `title.save.backedUp`, `title.save.protected`
  `touch.left`, `touch.right`, `touch.turn`, `story.han.moonObjective`, `story.win.moon`,
  `story.epilogue.3` (and its `voices.json` text). From the UI refresh: `tasks.tab.*`,
  `settings.section.tools`, `settings.saved`, `settings.keys.press`, `settings.keys.hint`,
  `title.progress`, `title.artAlt`, `hud.dawn`.
- Art for the nine stations in `e2e/contrast-known.json`: raft and log tops, pins and cliffs,
  crowns, the mortar and stair paintings behind the pads.
- West Pool court pillars.
- Daily Endless seed on the global board (out of the leaderboard spec's first version).
- Version 0.3.0 tag and release, on the author's word. Delete the merged branch
  `cursor/ink-feather-brush-path-8c56` then.
