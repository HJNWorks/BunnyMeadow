# Iteration I12 — Han's moon

Status: built. Hub: [README.md](README.md). Spec:
[release track](../superpowers/specs/2026-12-01-release-track-design.md). Story:
[../story/chapters.md](../story/chapters.md).

Chapter 1 ends the way STORY.md tells it: Mei jumps onto Han's grown moon, the inner gate
into lunar country.

## Deltas

- `boss.moonPad` in `moon_guanghan.json` (chunk 8, x 620, y 600): where the moon rests. The
  reach check ends Guanghan on its top
- Settle, drift (instant with reduced motion), four cards as the gift beat, then control.
  The burrow exit goes away and the objective reads "Jump onto Han's moon."
- Standing on the moon clears the station and opens Chapter 2. Leaving before that does not
- A fall on the way respawns at Mei's last footing in the court. Han stays settled
- `src/modes/story/shared/landing.ts`: one stand-on-top rule for the seal and the moon
- Copy: `story.han.moonObjective`, `story.win.moon`, new `story.epilogue.3` (en, de, zh),
  `voices.json`

## Still later

Remaining palace walk toward 18 chunks.
