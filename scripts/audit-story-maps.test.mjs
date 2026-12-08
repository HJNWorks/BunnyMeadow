import { describe, expect, it } from "vitest"
import { EXIT_CONTACT as TS_EXIT_CONTACT, EXIT_HOLE as TS_EXIT_HOLE } from "../src/modes/story/shared/contactSizes"
import {
  feltGravity as tsFeltGravity,
  HAN_MOON_HALF as TS_HAN_MOON_HALF,
  HAN_MOON_TOP as TS_HAN_MOON_TOP,
  JUMP as TS_JUMP,
  LOW_GRAVITY as TS_LOW_GRAVITY,
  MEI_BODY as TS_MEI_BODY,
  stairAltitude as tsStairAltitude,
  stairGravityScale as tsStairGravityScale,
  WORLD_GRAVITY as TS_WORLD_GRAVITY,
} from "../src/modes/story/shared/jumpModel"
import {
  EXIT_CONTACT,
  EXIT_HOLE,
  feltGravity,
  HAN_MOON_HALF,
  HAN_MOON_TOP,
  JUMP,
  LOW_GRAVITY,
  MEI_BODY,
  stairAltitude,
  stairGravityScale,
  WORLD_GRAVITY,
} from "./audit-reach.mjs"
import { assembleLevel, auditStation, evaluateStandard } from "./audit-story-maps.mjs"

/**
 * Helper to build a minimal valid special station (2 chunks, 1920 px wide) that
 * passes ALL baseline numeric and placement checks before injecting one defect.
 */
function makeCleanFixture(overrides = {}) {
  const c0 = {
    id: "fix_a",
    width: 960,
    height: 1080,
    groundY: 980,
    platforms: [
      { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
      { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
      { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
    ],
    walls: [],
    ceilings: [],
    enemies: [],
    movers: [],
    hazards: [],
    carrots: [
      { x: 260, y: 720 },
      { x: 400, y: 860 },
      { x: 640, y: 760 },
      { x: 860, y: 760 },
    ],
    items: [{ id: "dew", x: 560, y: 760 }],
    decor: [
      { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
      { kind: "hedge", x: 310, y: 820, w: 36, h: 80, asset: "hedge" },
      { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
      { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
    ],
    color: "#334433",
    ...(overrides.c0 || {}),
  }

  const c1 = {
    id: "fix_b",
    width: 960,
    height: 1080,
    groundY: 980,
    platforms: [
      { x: 0, y: 800, w: 360, h: 40, asset: "ground" },
      { x: 440, y: 680, w: 200, h: 28, asset: "ice", surface: "slick" },
      { x: 660, y: 820, w: 300, h: 80, asset: "ground" },
    ],
    walls: [],
    ceilings: [],
    enemies: [],
    movers: [],
    hazards: [],
    carrots: [
      { x: 160, y: 760 },
      { x: 540, y: 640 },
      { x: 760, y: 780 },
    ],
    items: [{ id: "mooncake", x: 480, y: 640 }],
    decor: [
      { kind: "lantern", x: 40, y: 752, w: 28, h: 48, asset: "lantern" },
      { kind: "column", x: 520, y: 700, w: 36, h: 380, asset: "hedge" },
      { kind: "lantern", x: 700, y: 772, w: 28, h: 48, asset: "lantern" },
      { kind: "burrow", x: 840, y: 750, w: 72, h: 70, asset: "exit" },
    ],
    color: "#334433",
    ...(overrides.c1 || {}),
  }

  const chunks = overrides.chunks || [c0, c1]
  const def = {
    id: "w0_lore_moon",
    name: "Fixture Station",
    chapter: "ch1",
    world: 0,
    index: 1,
    chunks: chunks.map((c) => c.id),
    playerSpawn: { x: 80, y: 860 },
    exit: { chunk: chunks.length - 1, x: 860, y: 780 },
    moonPools: [{ chunk: 0, x: 240, y: 870 }],
    moonLine: "Fixture moon line.",
    objective: "Reach the fixture exit.",
    ...(overrides.def || {}),
  }

  const registry = new Map()
  for (const c of chunks) {
    registry.set(c.id, { id: c.id, file: `src/data/chunks/${c.id}.json`, data: c })
  }
  const assembled = assembleLevel(def, registry)
  assembled.file = `src/data/story/w0/${def.id}.json`
  const audit = auditStation(assembled)
  const standard = evaluateStandard(audit)
  return { audit, standard }
}

describe("audit-reach parity with src/modes/story/shared", () => {
  it("matches jumpModel and contactSizes constants exactly", () => {
    expect(JUMP).toEqual(TS_JUMP)
    expect(MEI_BODY).toEqual(TS_MEI_BODY)
    expect(WORLD_GRAVITY).toBe(TS_WORLD_GRAVITY)
    expect(LOW_GRAVITY).toBe(TS_LOW_GRAVITY)
    expect(HAN_MOON_TOP).toBe(TS_HAN_MOON_TOP)
    expect(HAN_MOON_HALF).toBe(TS_HAN_MOON_HALF)
    expect(EXIT_CONTACT).toEqual(TS_EXIT_CONTACT)
    expect(EXIT_HOLE).toEqual(TS_EXIT_HOLE)
    expect(feltGravity(1)).toBe(tsFeltGravity(1))
    expect(feltGravity(LOW_GRAVITY)).toBe(tsFeltGravity(LOW_GRAVITY))
    expect(stairAltitude("w4_2_no_return", 600, -400)).toBe(tsStairAltitude("w4_2_no_return", 600, -400))
    expect(stairGravityScale(0.5)).toBe(tsStairGravityScale(0.5))
  })
})

describe("baseline clean fixture", () => {
  it("passes all standard and placement checks with zero warnings", () => {
    const { standard } = makeCleanFixture()
    expect(standard.fails).toEqual([])
    expect(standard.warns).toEqual([])
    expect(standard.pass).toBe(true)
  })
})

describe("Check 1: collectible reachability (unreachableColl)", () => {
  it("fails when a collectible sits on an unreachable high ledge, and passes once a step is added", () => {
    const highPlat = { x: 260, y: 500, w: 160, h: 24, asset: "ground" } // 260px above y=760 ledge -> unreachable
    const bad = makeCleanFixture({
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
          { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
          highPlat,
        ],
        items: [
          { id: "dew", x: 560, y: 760 },
          { id: "osmanthus_seed", x: 340, y: 460 },
        ],
      },
    })
    expect(bad.audit.unreachableCollCount).toBe(1)
    expect(bad.standard.fails).toContain("unreachableColl:1")
    expect(bad.standard.pass).toBe(false)

    // Add a reachable mid-step at y=630 so Mei can climb to y=500
    const good = makeCleanFixture({
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
          { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
          { x: 60, y: 630, w: 140, h: 24, asset: "ground" },
          highPlat,
        ],
        items: [
          { id: "dew", x: 560, y: 760 },
          { id: "osmanthus_seed", x: 340, y: 460 },
        ],
      },
    })
    expect(good.audit.unreachableCollCount).toBe(0)
    expect(good.standard.fails).not.toContain("unreachableColl:1")
    expect(good.standard.pass).toBe(true)
  })
})

describe("Check 2: pickups inside solids or hidden behind foreground props", () => {
  it("fails when a pickup is embedded inside a solid edge (pickupInSolid) and passes once moved clear", () => {
    const bad = makeCleanFixture({
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
          { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
          { x: 680, y: 620, w: 34, h: 180, asset: "wound" },
        ],
        carrots: [
          { x: 260, y: 720 },
          { x: 400, y: 860 },
          { x: 710, y: 710 }, // 4px inside the 680..714 vertical pillar
          { x: 860, y: 760 },
        ],
      },
    })
    expect(bad.audit.pickupInSolidCount).toBe(1)
    expect(bad.standard.fails).toContain("pickupInSolid:1")

    const good = makeCleanFixture({
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
          { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
          { x: 680, y: 620, w: 34, h: 180, asset: "wound" },
        ],
        carrots: [
          { x: 260, y: 720 },
          { x: 400, y: 860 },
          { x: 790, y: 710 }, // clear of pillar and lantern
          { x: 860, y: 760 },
        ],
      },
    })
    expect(good.audit.pickupInSolidCount).toBe(0)
    expect(good.standard.pass).toBe(true)
  })

  it("fails when a pickup overlaps foreground decor (pickupHidden), and allows background moonDoor", () => {
    const bad = makeCleanFixture({
      c0: {
        carrots: [
          { x: 260, y: 720 },
          { x: 325, y: 860 }, // hidden inside hedge@(310,820 36x80)
          { x: 640, y: 760 },
          { x: 860, y: 760 },
        ],
      },
    })
    expect(bad.audit.pickupHiddenCount).toBe(1)
    expect(bad.standard.fails).toContain("pickupHidden:1")

    // Background moonDoor (depth 0.8) behind a carrot is allowed
    const good = makeCleanFixture({
      c0: {
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "hedge", x: 310, y: 820, w: 36, h: 80, asset: "hedge" },
          { kind: "moonDoor", x: 580, y: 600, w: 200, h: 200, asset: "moondoor" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(good.audit.pickupHiddenCount).toBe(0)
    expect(good.standard.pass).toBe(true)
  })
})

describe("Check 3: floating decor/walls, breakable support, and decor clipping", () => {
  it("flags floating props, props on breakables, and floating walls, while allowing ceiling-hung stalactite & underside rim", () => {
    const bad = makeCleanFixture({
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
          { x: 180, y: 760, w: 180, h: 24, asset: "ground", break: { profile: "stone", hp: 1 } },
        ],
        walls: [{ x: 470, y: 600, w: 36, h: 180 }], // floating wall in mid-air
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "lantern", x: 200, y: 712, w: 28, h: 48, asset: "lantern" }, // on breakable ledge
          { kind: "crater", x: 600, y: 400, w: 180, h: 100, asset: "crater" }, // floating in open sky
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(bad.audit.decorFloatingCount).toBe(3)
    expect(bad.standard.fails).toContain("decorFloating:3")

    // Grounded wall + ceiling-hung stalactite + underside rim all pass
    const good = makeCleanFixture({
      c0: {
        ceilings: [{ x: 520, y: 200, w: 360, h: 60 }],
        walls: [{ x: 920, y: 660, w: 36, h: 140 }], // sits on platform y=800
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "rim", x: 190, y: 784, w: 160, h: 24, asset: "rim" }, // attached under ledge y=760..784
          { kind: "stalactite", x: 640, y: 252, w: 40, h: 110, asset: "stalactite" }, // hangs from ceiling y=260
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
        ],
      },
    })
    expect(good.audit.decorFloatingCount).toBe(0)
    expect(good.standard.pass).toBe(true)
  })

  it("flags decor intersecting platforms (decorClip) and passes when clear", () => {
    const bad = makeCleanFixture({
      c0: {
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "column", x: 310, y: 640, w: 36, h: 260, asset: "hedge" }, // slices through platform (180,760 180x24)
          { kind: "moonDoor", x: 160, y: 660, w: 200, h: 240, asset: "moondoor" }, // sliced horizontally by ledge y=760
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(bad.audit.decorClipCount).toBe(2)
    expect(bad.standard.fails).toContain("decorClip:2")

    const good = makeCleanFixture({
      c0: {
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "column", x: 310, y: 780, w: 36, h: 120, asset: "hedge" }, // cleanly under ledge down to y=900
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(good.audit.decorClipCount).toBe(0)
    expect(good.standard.pass).toBe(true)
  })
})

describe("Check 4: decor over deadly hazards reading as footing (hazardFooting)", () => {
  it("flags reflection over water without well_silver+dim, and allows it when well_silver+dim exist", () => {
    const bad = makeCleanFixture({
      c0: {
        hazards: [{ x: 460, y: 920, w: 220, h: 160, kind: "water" }],
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "reflection", x: 480, y: 916, w: 120, h: 24, asset: "reflection" },
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(bad.audit.hazardFootingCount).toBe(1)
    expect(bad.standard.fails).toContain("hazardFooting:1")

    const good = makeCleanFixture({
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground", dim: true },
          { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
        ],
        items: [{ id: "well_silver", x: 560, y: 760 }],
        hazards: [{ x: 460, y: 920, w: 220, h: 160, kind: "water" }],
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "reflection", x: 480, y: 916, w: 120, h: 24, asset: "reflection" },
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(good.audit.hazardFootingCount).toBe(0)
    expect(good.standard.pass).toBe(true)
  })
})

describe("Check 5: mover sweeps and ride paths (moverSweep, rideBlocked)", () => {
  it("flags a mover sweeping through a platform or foreground decor, and passes when clear", () => {
    const bad = makeCleanFixture({
      c1: {
        platforms: [
          { x: 0, y: 800, w: 280, h: 40, asset: "ground" },
          { x: 440, y: 700, w: 160, h: 24, asset: "ground" },
          { x: 660, y: 820, w: 300, h: 80, asset: "ground" },
        ],
        movers: [{ x: 340, y: 696, w: 100, h: 24, axis: "x", amplitude: 60, speed: 1, kind: "cloud" }],
      },
    })
    expect(bad.audit.moverSweepCount).toBeGreaterThanOrEqual(1)
    expect(bad.standard.fails.some((f) => f.startsWith("moverSweep:"))).toBe(true)

    const good = makeCleanFixture({
      c1: {
        platforms: [
          { x: 0, y: 800, w: 280, h: 40, asset: "ground" },
          { x: 520, y: 700, w: 140, h: 24, asset: "ground" },
          { x: 680, y: 820, w: 280, h: 80, asset: "ground" },
        ],
        movers: [{ x: 340, y: 696, w: 100, h: 24, axis: "x", amplitude: 50, speed: 1, kind: "cloud" }],
        decor: [
          { kind: "lantern", x: 40, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "column", x: 560, y: 720, w: 36, h: 360, asset: "hedge" },
          { kind: "lantern", x: 720, y: 772, w: 28, h: 48, asset: "lantern" },
          { kind: "burrow", x: 840, y: 750, w: 72, h: 70, asset: "exit" },
        ],
      },
    })
    expect(good.audit.moverSweepCount).toBe(0)
    expect(good.standard.pass).toBe(true)
  })

  it("flags a tiger ride flying through a solid platform (rideBlocked) and passes when path is clear", () => {
    const ride = {
      w: 118,
      h: 44,
      speed: 130,
      waypoints: [
        { chunk: 0, x: 180, y: 600 },
        { chunk: 0, x: 760, y: 600 },
      ],
    }
    const bad = makeCleanFixture({
      def: { ride },
      c0: {
        platforms: [
          { x: 0, y: 900, w: 460, h: 80, asset: "ground" },
          { x: 520, y: 800, w: 440, h: 40, asset: "ground" },
          { x: 420, y: 590, w: 120, h: 28, asset: "ground" }, // directly across tiger flight at y=600
          { x: 180, y: 760, w: 180, h: 24, asset: "ground" },
        ],
      },
    })
    expect(bad.audit.rideBlockedCount).toBeGreaterThanOrEqual(1)
    expect(bad.standard.fails.some((f) => f.startsWith("rideBlocked:"))).toBe(true)

    const good = makeCleanFixture({ def: { ride } })
    expect(good.audit.rideBlockedCount).toBe(0)
    expect(good.standard.pass).toBe(true)

    // Non-solid decor (depth <= 3) standing behind the tiger ride (depth 4) does not block Mei
    const rideBehindDecor = makeCleanFixture({
      def: {
        ride: {
          w: 118,
          h: 44,
          speed: 130,
          waypoints: [
            { chunk: 0, x: 140, y: 840 },
            { chunk: 0, x: 420, y: 840 },
          ],
        },
      },
      c0: {
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "hedge", x: 310, y: 820, w: 36, h: 80, asset: "hedge" }, // tiger passes in front of hedge
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(rideBehindDecor.audit.rideBlockedCount).toBe(0)
    expect(rideBehindDecor.standard.pass).toBe(true)
  })
})

describe("Check 6: Moon Pool placement (poolPlacement)", () => {
  it("flags Moon Pools that float, sink, or rest on decor, and passes when cleanly seated", () => {
    const badFloating = makeCleanFixture({
      def: { moonPools: [{ chunk: 0, x: 240, y: 840 }] }, // dy=60 above y=900
    })
    expect(badFloating.audit.poolPlacementCount).toBe(1)
    expect(badFloating.standard.fails).toContain("poolPlacement:1")

    const badSunk = makeCleanFixture({
      def: { moonPools: [{ chunk: 0, x: 240, y: 900 }] }, // dy=0 sunk into y=900 floor
    })
    expect(badSunk.audit.poolPlacementCount).toBe(1)
    expect(badSunk.standard.fails).toContain("poolPlacement:1")

    const badOnLog = makeCleanFixture({
      def: { moonPools: [{ chunk: 0, x: 240, y: 868 }] },
      c0: {
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "log", x: 190, y: 880, w: 96, h: 20, asset: "log" }, // directly under Moon Pool
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(badOnLog.audit.poolPlacementCount).toBe(1)
    expect(badOnLog.standard.fails).toContain("poolPlacement:1")

    const good = makeCleanFixture({
      def: { moonPools: [{ chunk: 0, x: 240, y: 870 }] },
    })
    expect(good.audit.poolPlacementCount).toBe(0)
    expect(good.standard.pass).toBe(true)

    // When noCheckpoint: true, StoryScene.ts does not spawn a ground story_pool sprite
    // (e.g. Still Silver uses moonPools[0] only as a floating portal anchor over a ceremonial bowl).
    // Decor beneath the anchor is allowed, while floating/sunk anchors still fail.
    const portalOverBowl = makeCleanFixture({
      def: { noCheckpoint: true, moonPools: [{ chunk: 0, x: 240, y: 868 }] },
      c0: {
        decor: [
          { kind: "lantern", x: 120, y: 852, w: 28, h: 48, asset: "lantern" },
          { kind: "bowl", x: 180, y: 872, w: 120, h: 28, asset: "bowl" },
          { kind: "lantern", x: 740, y: 752, w: 28, h: 48, asset: "lantern" },
          { kind: "rack", x: 890, y: 704, w: 64, h: 96, asset: "rack" },
        ],
      },
    })
    expect(portalOverBowl.audit.poolPlacementCount).toBe(0)
    expect(portalOverBowl.standard.pass).toBe(true)

    const floatingPortalAnchor = makeCleanFixture({
      def: { noCheckpoint: true, moonPools: [{ chunk: 0, x: 240, y: 800 }] },
    })
    expect(floatingPortalAnchor.audit.poolPlacementCount).toBe(1)
    expect(floatingPortalAnchor.standard.fails).toContain("poolPlacement:1")
  })
})

describe("Check 7: suspiciously even prop spacing (propPadding warning)", () => {
  it("emits a non-blocking warning when slices have uniform counts (cv=0) and stays clean with natural clustering", () => {
    // Build a 3-chunk (2880px, 6 slices) fixture with exact [2,2,2,2,2,2] decor slices
    const makeChunk = (id, decorXs) => ({
      id,
      width: 960,
      height: 1080,
      groundY: 980,
      platforms: [
        { x: 0, y: 900, w: 960, h: 80, asset: "ground" },
        { x: 240, y: 760, w: 180, h: 24, asset: "ground" },
      ],
      walls: [],
      ceilings: [],
      enemies: [],
      movers: [],
      hazards: [],
      carrots: [
        { x: 120, y: 860 },
        { x: 440, y: 860 },
        { x: 760, y: 860 },
      ],
      items: [{ id: "dew", x: 330, y: 720 }],
      decor: decorXs.map((dx, i) => ({
        kind: i % 2 === 0 ? "lantern" : "hedge",
        x: dx,
        y: i % 2 === 0 ? 852 : 820,
        w: i % 2 === 0 ? 28 : 36,
        h: i % 2 === 0 ? 48 : 80,
        asset: i % 2 === 0 ? "lantern" : "hedge",
      })),
      color: "#334433",
    })

    const padded = makeCleanFixture({
      chunks: [
        makeChunk("pad_a", [180, 380, 620, 840]),
        makeChunk("pad_b", [180, 380, 620, 840]),
        makeChunk("pad_c", [180, 380, 620, 840]),
      ],
      def: {
        id: "w0_controls",
        exit: { chunk: 2, x: 880, y: 860 },
        moonPools: [{ chunk: 0, x: 60, y: 870 }],
      },
    })
    expect(padded.audit.propPaddingWarning).toBeTruthy()
    expect(padded.standard.warns.some((w) => w.startsWith("propPadding:"))).toBe(true)
    // Warning only — does not fail check-standard by itself
    expect(padded.standard.fails.some((f) => f.startsWith("propPadding"))).toBe(false)

    const natural = makeCleanFixture({
      chunks: [
        makeChunk("nat_a", [160, 210, 340, 640]),
        makeChunk("nat_b", [80, 560, 630, 820, 880]),
        makeChunk("nat_c", [200, 610, 790]),
      ],
      def: {
        id: "w0_controls",
        exit: { chunk: 2, x: 880, y: 860 },
        moonPools: [{ chunk: 0, x: 60, y: 870 }],
      },
    })
    expect(natural.audit.propPaddingWarning).toBeNull()
    expect(natural.standard.warns).toEqual([])
  })
})

describe("Structural integrity: exit_in_solid", () => {
  it("flags an exit sliced horizontally by a solid ledge and passes once clear", () => {
    const bad = makeCleanFixture({
      def: { exit: { chunk: 1, x: 760, y: 830 } }, // platform is y=820..900 -> slices through exit
    })
    expect(bad.audit.issues).toContain("exit_in_solid")
    expect(bad.standard.pass).toBe(false)

    const good = makeCleanFixture({
      def: { exit: { chunk: 1, x: 760, y: 780 } },
    })
    expect(good.audit.issues).not.toContain("exit_in_solid")
    expect(good.standard.pass).toBe(true)
  })
})
