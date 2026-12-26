# How Mei's jump feels

Mei's reach is the same as before: a held jump still leaves the ground at 720 px/s and tops out
where it always did (86.67 px at meadow gravity, 214.44 px on the moon, measured in the running
game). What changed is how forgiving the button is. Story and Endless share the controller, so
both get it, on keyboard, gamepad and touch.

| What | Rule | Number | Where |
|---|---|---|---|
| Coyote time | Walk off an edge and press jump a moment late: it is still the ground jump, and the air jump is kept | 0.1 s (5 frames at 60 Hz, about 22 px at a run) | `FEEL.coyote` |
| Jump buffer | Press jump a moment before landing with no air jump left: Mei jumps as she lands | 0.1 s | `FEEL.buffer` |
| Short hop | Let go while rising and the upward speed is cut to 40%. A tap is a hop of about 47 px | cut 0.4, after at least 0.06 s of rise | `FEEL.hopCut`, `FEEL.hopHold` |
| Look-ahead | The view runs 200 px ahead of the way Mei is going, once she has gone that way for 0.3 s. It lifts up to 90 px on a climb and drops up to 140 px on a long fall. | see `LEAD` | `cameraLead.ts` |
| Quick retry | A fall or a last heart on the path: a short fade and Mei is at the last Moon Pool. No button | 0.14 s out, 0.24 s in | `retryFlow.ts` |

All of it is in `src/modes/story/shared/`: `jumpFeel.ts`, `cameraLead.ts` and `retryFlow.ts` hold the
rules without Phaser, so the unit tests next to them run them directly. `e2e/feel.spec.ts` and
`e2e/feel-touch.spec.ts` play the four jump cases frame by frame in the real game, on keys and
by touch.

In the Cassia shaft, `e2e/camera.spec.ts` measures the visible world around Mei while the camera
is clear of its bounds. After climbing at 200 px/s for 4 s, she can see 574 px above her. After
falling at 350 px/s for 2.5 s, she can see 601 px below her. The view stays 1080 px tall.

## What stays as it was

- **A press in the air with an air jump left** is spent at once. Only a press with none left waits
  for the landing.
- **Launches the button did not start** (chime pads, a bounce off a creature, a goat or boar push,
  a pestle or wheel bump, a wall kick) are never cut by letting go, and never count as "just walked
  off an edge".
- **Quick retry drops jump and dash presses made during fade-out.** Held directions still work,
  and a fresh press counts as soon as Mei returns.
- **Glide** still needs jump held on the way down.
- **Boss fights keep the Retry card**: Han's court once he has woken, Penghou's and the Old Face's
  courts once Mei is inside, and the whole of Crane Summit, Still Silver, the cart chase and the
  Closing Gale. There the fight starts over, so the player chooses the moment. The walk up to Han,
  and any slip after a boss has settled, retry at once.
- **In a boss court the camera stays centred on Mei**, as before: the boss must not slide off the
  far edge. With Reduced motion on, the camera does not look ahead at all.

## Why the camera is not zoomed in

Zoom 1.15 to 1.25 was tried so Mei would be larger. It is not kept, because the stations are drawn
for a whole 1920 × 1080 screen:

- Crane Summit and Still Silver are exactly one screen. At 1.2 the outer pads, the lanterns and the
  exit basket are cut off.
- In Han's court at 1.2, Han is off the right edge while his stars are already flying in.
- Towers that are one screen wide (the Cassia shafts, Ridges 1) would start to scroll sideways.
- Every path station is one screen tall. Zoomed in, the floor and the water under it leave the
  view when Mei is on the high pads.

A zoom chosen per station (closer on the long path stations, whole on one-screen stations and in
courts) would work, but Mei would change size from station to station. That is a design choice,
not a tuning one.

## The reach check

`reachGraph.ts` and `scripts/audit-reach.mjs` are unchanged and still model the old controller: take
off from standing on the pad, one air jump. Coyote time lets a player take off up to about 22 px
past an edge, which the check does not count, so it errs on the safe side: anything it calls
reachable is reachable without using the new help.

The check does press the air jump while Mei is still rising, which now needs the button let go
first, and letting go cuts the rise. That costs no reach: an air jump sets her speed instead of
adding to it, and she steers freely in the air, so the same spot can be had by holding to the top
and pressing on the way back down.
