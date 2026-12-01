# Iteration I11 — Touch controls

Status: built, waits for a check on a real phone. Hub: [README.md](README.md). Spec:
[release track](../superpowers/specs/2026-12-01-release-track-design.md).

Story, Endless and Bunny Jump can be played by touch. Meadow, Night Watch and Hide and Seek
already follow the finger.

## Deltas

- `InputBus.setVirtual(action, down)` and `clearVirtual()`. Scenes still read `snapshot()`
- `src/ui/TouchControls.ts`: left and right on one pad (slide across without lifting), jump, dash.
  No jump in Bunny Jump. Shown on a touch screen or after the first touch, hidden while paused,
  in dialogue, won or lost
- A cancelled touch, a lost window, or a pause lets go of everything
- Under 500 px height the story header and bar float on the playfield, so it gets the full height
- Upright phones see a turn-your-phone card. The game pauses behind it
- Control hints show touch symbols
- The one-button setting is hidden until that mode exists. The save field stays

## Still later

One-button mode, button size and position settings, haptics.
