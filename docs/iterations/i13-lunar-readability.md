# Iteration I13 — Readable pads and West Pool

Status: built, the look waits for the author. Hub: [README.md](README.md). Spec:
[release track](../superpowers/specs/2026-12-01-release-track-design.md).

## Found

Each Story pad has a 12 px cap in the palette's ground colour. In many stations that colour
matched the sky, so the cap vanished and Mei seemed to stand on air above the visible pad.
Only 6 of 46 stations had pad tops at 3:1 contrast or better.

## Deltas

- `src/render/contrast.ts`: `readableCap` keeps a cap that reads, and otherwise shifts it
  lighter or darker in its own hue until it reads against the sky (through the night overlay),
  preferring one that also reads against the far layer
- 37 of 46 stations now read at 3:1. Nine are listed with reasons in `e2e/contrast-known.json`
  (pads with their own art, painted layers behind the pads)
- `e2e/contrast.spec.ts` measures every station from Phaser's frame and keeps the rest at 3:1
- West Pool: four stamp marks instead of hearts, a still pool line, a pale shape under it

## Still later

Art for the nine listed stations: raft and log tops, pins and cliffs, crowns, the mortar and
stair paintings behind the pads. Court pillars in West Pool.
