/**
 * Mechanical placement checks for BunnyMeadow Story Mode maps (Checks 2-7).
 *
 * All allow-lists and dimensions are derived directly from the runtime rendering
 * and physics code (src/modes/story/editor/spawnDecor.ts, moversHazards.ts,
 * contactSizes.ts, stamps.ts) and the shipped chunk data.
 */

import { pickupSize } from "./audit-reach.mjs"

/**
 * Decor rendered behind platforms or below pickup depth (depth < 2 in spawnDecor.ts).
 * - heartwood: 0.6, moonDoor/crater: 0.8, chimeFrame/mast: 0.9, reflection: 1.0, grass: 1.4
 * Everything else renders at depth >= 2 (same as or in front of pickups at depth 2).
 */
export const BACKGROUND_DECOR_KINDS = new Set([
  "heartwood",
  "moonDoor",
  "crater",
  "chimeFrame",
  "mast",
  "reflection",
  "grass",
])

/**
 * Decor kinds exempt from bottom-floor support checks because they are backdrop
 * or illusion elements by design (derived from shipped chunk data).
 * - heartwood: Cassia giant tree heart background canvas
 * - wound: Cassia tree trunk bark scars on the interior trunk backdrop
 * - falseMouth: Quiet Wells cavern wall false openings
 * - reflection: Quiet Wells / Mirror Sky illusion false-lip decoys (validated by Check 4)
 */
export const DECOR_BACKDROP_EXEMPT_KINDS = new Set([
  "heartwood",
  "wound",
  "falseMouth",
  "reflection",
])

/**
 * Decor kinds that legitimately hang from a ceiling or attach beneath a platform.
 * They must still touch a solid surface above (or below for `rim`) — never float in open air.
 */
export const DECOR_CEILING_HANG_KINDS = new Set(["stalactite", "rim"])

/**
 * Decor kinds that legitimately rise out of or rest in a `dust` hazard (Dust Sea).
 * They must still touch solid ground or a `dust` hazard — never float in open sky.
 */
export const DECOR_DUST_SEA_KINDS = new Set(["crater", "mast"])

/**
 * Background / backdrop decor kinds exempt from solid-intersection clipping checks.
 */
export const DECOR_CLIP_EXEMPT_KINDS = new Set([
  "heartwood",
  "crater",
  "wound",
  "reflection",
])

export function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  const ox = Math.min(ax + aw, bx + bw) - Math.max(ax, bx)
  const oy = Math.min(ay + ah, by + bh) - Math.max(ay, by)
  return ox > 0 && oy > 0 ? { ox, oy, area: ox * oy } : null
}

function isStationaryMover(m) {
  return !m.amplitude || Math.abs(m.amplitude) === 0 || !m.speed || m.speed === 0
}

/**
 * Compute exact sweep rectangle for a moving mover, matching src/modes/story/shared/moversHazards.ts.
 */
export function moverSweepRect(m) {
  const beat = m.kind === "pestle" || m.kind === "screen" || m.kind === "bark"
  if (m.axis === "x") {
    const x0 = beat ? Math.min(m.worldX, m.worldX + m.amplitude) : m.worldX - Math.abs(m.amplitude)
    const x1 = beat
      ? Math.max(m.worldX, m.worldX + m.amplitude) + m.w
      : m.worldX + Math.abs(m.amplitude) + m.w
    return { x: x0, y: m.worldY, w: x1 - x0, h: m.h }
  }
  const y0 = beat ? Math.min(m.worldY, m.worldY - m.amplitude) : m.worldY - Math.abs(m.amplitude)
  const y1 = beat
    ? Math.max(m.worldY, m.worldY - m.amplitude) + m.h
    : m.worldY + Math.abs(m.amplitude) + m.h
  return { x: m.worldX, y: y0, w: m.w, h: y1 - y0 }
}

/**
 * Check 2: Pickups inside solids, or hidden behind foreground props.
 */
export function checkPickupPlacement(assembled) {
  const { platforms, walls, ceilings, carrots, items, authoredDecor } = assembled
  const solids = [
    ...platforms.filter((p) => p.asset !== "reed").map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "platform" })),
    ...walls.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h, kind: "wall" })),
    ...ceilings.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, kind: "ceiling" })),
  ]
  const fgDecor = authoredDecor.filter((d) => !BACKGROUND_DECOR_KINDS.has(d.kind))
  const allPickups = [...carrots, ...items]

  const inSolid = []
  const hiddenBehindProp = []

  for (const pk of allPickups) {
    const sz = pickupSize(pk.id)
    const px = pk.worldX - sz.w / 2
    const py = pk.worldY - sz.h / 2

    for (const s of solids) {
      const centerInside =
        pk.worldX >= s.x && pk.worldX <= s.x + s.w && pk.worldY >= s.y && pk.worldY <= s.y + s.h
      const ov = rectOverlap(px, py, sz.w, sz.h, s.x, s.y, s.w, s.h)
      if (centerInside || (ov && ov.ox >= 2 && ov.oy >= 2)) {
        inSolid.push({
          id: pk.id,
          worldX: pk.worldX,
          worldY: pk.worldY,
          chunkIndex: pk.chunkIndex,
          solidKind: s.kind,
          detail: `${pk.id}@(${pk.worldX},${pk.worldY}):in_${s.kind}`,
        })
        break
      }
    }

    for (const d of fgDecor) {
      const ov = rectOverlap(px, py, sz.w, sz.h, d.worldX, d.worldY, d.w, d.h)
      if (ov && ov.ox >= 1 && ov.oy >= 4 && ov.area >= 24) {
        hiddenBehindProp.push({
          id: pk.id,
          worldX: pk.worldX,
          worldY: pk.worldY,
          chunkIndex: pk.chunkIndex,
          decorKind: d.kind,
          detail: `${pk.id}@(${pk.worldX},${pk.worldY}):behind_${d.kind}@(${d.worldX},${d.worldY})`,
        })
        break
      }
    }
  }

  return { inSolid, hiddenBehindProp }
}

/**
 * Check 3: Floating decor/props (and floating visible walls), decor on breakable ledges,
 * and decor intersecting platforms or walls.
 */
export function checkDecorGroundingAndClipping(assembled) {
  const { platforms, walls, ceilings, movers, hazards, authoredDecor } = assembled

  const solidNonBreak = [
    ...platforms
      .filter((p) => p.asset !== "reed" && !p.break)
      .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "platform", asset: p.asset })),
    ...walls.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h, kind: "wall", hidden: w.hidden })),
    ...ceilings.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, kind: "ceiling" })),
    ...movers
      .filter(isStationaryMover)
      .map((m) => ({ x: m.worldX, y: m.worldY, w: m.w, h: m.h, kind: "static_mover", asset: m.kind })),
  ]

  const breakablePlatforms = platforms
    .filter((p) => p.asset !== "reed" && Boolean(p.break))
    .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "platform", asset: p.asset }))

  const clipSolids = [
    ...platforms
      .filter((p) => p.asset !== "reed")
      .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "platform", asset: p.asset })),
    ...walls.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h, kind: "wall", hidden: w.hidden })),
  ]

  const dustHazards = hazards.filter((h) => h.kind === "dust")

  const horizOverlap = (ax, aw, bx, bw) => Math.min(ax + aw, bx + bw) - Math.max(ax, bx)

  const hasBottomSupport = (x, y, w, h, supports, minCov) => {
    const bot = y + h
    let covered = 0
    for (const s of supports) {
      if (s.y >= bot - 20 && s.y <= bot + 16) {
        const ov = horizOverlap(x, w, s.x, s.w)
        if (ov > 0) covered += ov
      }
    }
    return covered >= minCov
  }

  const hasCeilingSupport = (x, y, w, supports, topLo = -18, topHi = 16) => {
    if (y <= 16) return true
    for (const s of supports) {
      const sBot = s.y + s.h
      if (y >= sBot + topLo && y <= sBot + topHi && horizOverlap(x, w, s.x, s.w) >= Math.min(w * 0.4, 16)) {
        return true
      }
    }
    return false
  }

  const floating = []
  const clipping = []

  // First pass: determine which decor items are directly grounded on solidNonBreak
  // so perched props (like `toad` on `wellhead`) can recognize grounded prop support.
  const groundedDecor = []

  const checkDirectGrounded = (d) => {
    const bot = d.worldY + d.h
    const minCov = Math.min(d.w * 0.5, 24)
    if (hasBottomSupport(d.worldX, d.worldY, d.w, d.h, solidNonBreak, minCov)) return true
    if (d.kind === "mortar") {
      // Mortar visually wraps around its bowl platform
      const wrapsBowl = solidNonBreak.some(
        (s) =>
          s.asset === "bowl" &&
          horizOverlap(d.worldX, d.w, s.x, s.w) >= s.w * 0.6 &&
          d.worldY <= s.y + 4 &&
          d.worldY >= s.y - 16,
      )
      if (wrapsBowl) return true
    }
    if (d.kind === "dewPlate" && d.h >= 200) {
      // Tall bronze statue rising out of floor/water that supports a solid platform cap on its plate
      const holdsCap = solidNonBreak.some(
        (s) =>
          s.kind === "platform" &&
          horizOverlap(d.worldX, d.w, s.x, s.w) >= Math.min(s.w * 0.6, 40) &&
          s.y >= d.worldY - 6 &&
          s.y <= d.worldY + 16,
      )
      if (holdsCap && bot >= 896) return true
    }
    return false
  }

  for (const d of authoredDecor) {
    if (checkDirectGrounded(d)) groundedDecor.push(d)
  }

  for (const d of authoredDecor) {
    const bot = d.worldY + d.h
    const minCov = Math.min(d.w * 0.5, 24)

    // --- Grounding / Floating check ---
    if (!DECOR_BACKDROP_EXEMPT_KINDS.has(d.kind)) {
      let supported = false

      if (d.kind === "stalactite") {
        supported = hasCeilingSupport(d.worldX, d.worldY, d.w, solidNonBreak, -18, 16)
      } else if (d.kind === "rim") {
        supported =
          hasBottomSupport(d.worldX, d.worldY, d.w, d.h, solidNonBreak, minCov) ||
          hasCeilingSupport(d.worldX, d.worldY, d.w, solidNonBreak, -10, 16)
      } else if (d.kind === "column") {
        // Columns must reach solid ground or the world floor (y >= 1076) — never dangle into void/water
        supported = bot >= 1076 || hasBottomSupport(d.worldX, d.worldY, d.w, d.h, solidNonBreak, minCov)
      } else if (DECOR_DUST_SEA_KINDS.has(d.kind)) {
        const inDust = dustHazards.some(
          (h) =>
            horizOverlap(d.worldX, d.w, h.worldX, h.w) >= Math.min(d.w * 0.3, 24) &&
            bot >= h.worldY - 36 &&
            d.worldY <= h.worldY + h.h,
        )
        const atSeaFloor = d.kind === "crater" && bot >= 980
        const onSolidFloor = hasBottomSupport(d.worldX, d.worldY, d.w, d.h, solidNonBreak, minCov)
        supported = inDust || atSeaFloor || onSolidFloor
      } else {
        supported = checkDirectGrounded(d)
        if (!supported) {
          // Allow small prop perched cleanly on top of an already-grounded prop (e.g. toad on wellhead)
          supported = groundedDecor.some(
            (g) =>
              g !== d &&
              horizOverlap(d.worldX, d.w, g.worldX, g.w) >= Math.min(d.w * 0.5, 20) &&
              g.worldY >= bot - 12 &&
              g.worldY <= bot + 12,
          )
        }
      }

      if (!supported) {
        // Distinguish resting on a breakable ledge vs pure mid-air floating
        const onBreakable =
          d.kind !== "stalactite" &&
          hasBottomSupport(d.worldX, d.worldY, d.w, d.h, breakablePlatforms, Math.min(d.w * 0.4, 16))
        const reason = onBreakable ? "on_breakable" : "floating"
        floating.push({
          kind: d.kind,
          worldX: d.worldX,
          worldY: d.worldY,
          w: d.w,
          h: d.h,
          chunkIndex: d.chunkIndex,
          reason,
          detail: `${d.kind}@(${d.worldX},${d.worldY} ${d.w}x${d.h}):${reason}`,
        })
      }
    }

    // --- Clipping / intersection with platforms or walls ---
    if (!DECOR_CLIP_EXEMPT_KINDS.has(d.kind)) {
      for (const s of clipSolids) {
        const ov = rectOverlap(d.worldX, d.worldY, d.w, d.h, s.x, s.y, s.w, s.h)
        if (!ov || ov.ox < 6 || ov.oy < 6) continue

        // Shallow seating tuck at the bottom of a standing prop into its floor top
        const isBottomTuck = d.worldY < s.y && bot <= s.y + 20
        if (isBottomTuck) continue

        // Shallow top tuck for columns, rims, and stalactites under a platform/ceiling
        const isTopTuck =
          (d.kind === "column" || d.kind === "rim" || d.kind === "stalactite") &&
          d.worldY >= s.y + s.h - 22 &&
          bot > s.y + s.h
        if (isTopTuck) continue

        // Mortar casing wraps around its bowl platform (with small rim overhang against adjacent steps)
        if (d.kind === "mortar" && (s.asset === "bowl" || ov.ox <= 16)) continue

        // Tall bronze dewPlate statue holds a thin platform cap right at its top plate
        if (d.kind === "dewPlate" && d.h >= 200 && s.kind === "platform" && s.y >= d.worldY - 6 && s.y + s.h <= d.worldY + 24) {
          continue
        }

        // MoonDoor frames gate walls and top arch lintels (top 20%),
        // but a stepping platform slicing across its circular opening is a real clip.
        if (d.kind === "moonDoor") {
          if (s.kind === "wall") continue
          if (s.y + s.h <= d.worldY + Math.max(36, d.h * 0.2)) continue
        }

        clipping.push({
          kind: d.kind,
          worldX: d.worldX,
          worldY: d.worldY,
          chunkIndex: d.chunkIndex,
          solidKind: s.kind,
          detail: `${d.kind}@(${d.worldX},${d.worldY}):clips_${s.kind}@(${s.x},${s.y})`,
        })
        break
      }
    }
  }

  // Visible walls (ChunkAssembler renders every non-hidden wall as a standing `hedge` decor)
  const platAndCeil = [
    ...platforms
      .filter((p) => p.asset !== "reed" && !p.break)
      .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "platform" })),
    ...ceilings.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, kind: "ceiling" })),
  ]
  for (const w of walls) {
    if (w.hidden) continue
    const bot = w.y + w.h
    const grounded =
      bot >= 1076 ||
      hasBottomSupport(w.x, w.y, w.w, w.h, platAndCeil, Math.min(w.w * 0.5, 16)) ||
      hasCeilingSupport(w.x, w.y, w.w, platAndCeil, -16, 16)
    if (!grounded) {
      floating.push({
        kind: "wall",
        worldX: w.x,
        worldY: w.y,
        w: w.w,
        h: w.h,
        chunkIndex: w.chunkIndex,
        reason: "wall_floating",
        detail: `wall@(${w.x},${w.y} ${w.w}x${w.h}):wall_floating`,
      })
    }
  }

  return { floating, clipping }
}

/**
 * Check 4: Decor drawn over deadly hazards (water, dust, pits) that reads as footing,
 * outside kinds meant for that (e.g. Quiet Wells / Mirror Sky reflections where well_silver + dim exist).
 */
export function checkHazardFooting(assembled) {
  const { platforms, movers, hazards, items, authoredDecor } = assembled
  const hasIllusionMechanic =
    items.some((i) => i.id === "well_silver") && platforms.some((p) => Boolean(p.dim))
  const deadlyHazards = hazards.filter((h) => h.kind === "water" || h.kind === "dust")

  const solidPads = [
    ...platforms
      .filter((p) => p.asset !== "reed" && !p.break)
      .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
    ...movers
      .filter(isStationaryMover)
      .map((m) => ({ x: m.worldX, y: m.worldY, w: m.w, h: m.h })),
  ]

  const issues = []

  for (const d of authoredDecor) {
    const bot = d.worldY + d.h

    // Reflection slabs outside well_silver + dim illusion stations always read as fake footing
    if (d.kind === "reflection") {
      if (!hasIllusionMechanic) {
        issues.push({
          kind: d.kind,
          worldX: d.worldX,
          worldY: d.worldY,
          chunkIndex: d.chunkIndex,
          reason: "reflection_without_mechanic",
          detail: `reflection@(${d.worldX},${d.worldY}):no_well_silver_mechanic`,
        })
      }
      continue
    }

    for (const h of deadlyHazards) {
      const horizOv = Math.min(d.worldX + d.w, h.worldX + h.w) - Math.max(d.worldX, h.worldX)
      if (horizOv < 4) continue
      if (bot <= h.worldY - 24 || d.worldY >= h.worldY + h.h) continue

      // Dust Sea backdrop terrain/wrecks are meant for dust hazards
      if (h.kind === "dust" && DECOR_DUST_SEA_KINDS.has(d.kind)) continue

      // Floor-reaching vertical columns rising through water do not read as horizontal stepping stones
      if (d.kind === "column" && d.h >= d.w * 2 && bot >= 1076) continue

      // Tall bronze dewPlate statue rising from basin supporting a real solid cap platform
      if (d.kind === "dewPlate" && d.h >= 200) {
        const holdsCap = solidPads.some(
          (s) =>
            Math.min(d.worldX + d.w, s.x + s.w) - Math.max(d.worldX, s.x) >= Math.min(s.w * 0.6, 40) &&
            s.y >= d.worldY - 6 &&
            s.y <= d.worldY + 16,
        )
        if (holdsCap) continue
      }

      // Standing cleanly on a real solid platform/dock above the hazard surface is fine
      const onSolidAboveHazard =
        bot <= h.worldY - 2 &&
        solidPads.some(
          (s) =>
            Math.min(d.worldX + d.w, s.x + s.w) - Math.max(d.worldX, s.x) >= Math.min(d.w * 0.5, 16) &&
            s.y >= bot - 16 &&
            s.y <= bot + 16,
        )
      if (onSolidAboveHazard) continue

      issues.push({
        kind: d.kind,
        worldX: d.worldX,
        worldY: d.worldY,
        chunkIndex: d.chunkIndex,
        reason: `over_${h.kind}`,
        detail: `${d.kind}@(${d.worldX},${d.worldY}):over_${h.kind}`,
      })
      break
    }
  }

  return { issues }
}

/**
 * Check 5: Decor, platforms, or solids inside a mover's sweep or a ride path.
 */
export function checkMoverAndRideSweeps(assembled) {
  const { def, platforms, walls, ceilings, movers, authoredDecor, ridePoints } = assembled
  const fgDecor = authoredDecor.filter((d) => !BACKGROUND_DECOR_KINDS.has(d.kind))
  const allStaticGeometry = [
    ...platforms.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: p.asset === "reed" ? "reed" : "platform", asset: p.asset })),
    ...walls.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h, kind: "wall", asset: "hedge" })),
    ...ceilings.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h, kind: "ceiling", asset: "cave" })),
  ]

  const moverBlocked = []

  for (let mi = 0; mi < movers.length; mi += 1) {
    const m = movers[mi]
    if (isStationaryMover(m)) continue
    const sweep = moverSweepRect(m)
    const mKind = m.kind || "log"

    for (const s of allStaticGeometry) {
      const ov = rectOverlap(sweep.x, sweep.y, sweep.w, sweep.h, s.x, s.y, s.w, s.h)
      if (!ov || ov.ox < 4 || ov.oy < 4) continue

      // Intentional mechanical pairings from src/modes/story/shared/moversHazards.ts:
      // 1. Guest screens slide up behind their gate pier wall
      if (mKind === "screen" && s.kind === "wall" && s.y + s.h <= m.worldY + 8) continue
      // 2. Cassia bark slabs withdraw into the shelf/trunk wood
      if (mKind === "bark" && (s.asset === "wound" || s.kind === "wall")) continue
      // 3. Pestles rest on/in their bowl platform at the bottom of the stroke
      if (mKind === "pestle" && s.asset === "bowl" && s.y >= m.worldY + m.h - 12) continue

      moverBlocked.push({
        moverIndex: mi,
        moverKind: mKind,
        chunkIndex: m.chunkIndex,
        obstacleKind: s.kind,
        detail: `mover#${mi}(${mKind})@(${m.worldX},${m.worldY}):hits_${s.kind}@(${s.x},${s.y})`,
      })
    }

    for (const d of fgDecor) {
      const ov = rectOverlap(sweep.x, sweep.y, sweep.w, sweep.h, d.worldX, d.worldY, d.w, d.h)
      if (!ov || ov.ox < 4 || ov.oy < 4) continue

      // Intentional mechanical pairings: pestle rests in mortar bowl; roller rolls in trough
      if (mKind === "pestle" && d.kind === "mortar") continue
      if (mKind === "roller" && d.kind === "trough") continue

      moverBlocked.push({
        moverIndex: mi,
        moverKind: mKind,
        chunkIndex: m.chunkIndex,
        obstacleKind: `decor:${d.kind}`,
        detail: `mover#${mi}(${mKind})@(${m.worldX},${m.worldY}):hits_${d.kind}@(${d.worldX},${d.worldY})`,
      })
    }
  }

  const rideBlocked = []
  if (def.ride && ridePoints.length >= 2) {
    const rw = def.ride.w || 118
    const rh = def.ride.h || 44
    const moverSweeps = movers.map((m, idx) => ({
      ...moverSweepRect(m),
      kind: `mover:${m.kind || "log"}#${idx}`,
    }))

    for (let leg = 0; leg < ridePoints.length - 1; leg += 1) {
      const a = ridePoints[leg]
      const b = ridePoints[leg + 1]
      const dist = Math.hypot(b.x - a.x, b.y - a.y)
      const steps = Math.max(1, Math.ceil(dist / 8))
      const seenOnLeg = new Set()

      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps
        const tx = a.x + (b.x - a.x) * t
        const ty = a.y + (b.y - a.y) * t
        // Tiger body (inset 8px horizontally and 8px at bottom so docking near a floor doesn't false-positive)
        // plus Mei standing on the tiger's back above it
        const boxes = [
          { x: tx - rw / 2 + 8, y: ty - rh / 2, w: Math.max(8, rw - 16), h: Math.max(8, rh - 8) },
          { x: tx - 16, y: ty - rh / 2 - 26, w: 32, h: 26 },
        ]

        // Tiger ride renders at depth 4 and Mei at depth 5 (StoryScene.ts), in front of all
        // non-solid decor (depth <= 3 in spawnDecor.ts), so only solid geometry and movers can
        // block or knock Mei off a tiger ride.
        const testList = [
          ...allStaticGeometry.map((o, idx) => ({ ...o, key: `geom:${idx}`, label: `${o.kind}@(${o.x},${o.y})` })),
          ...moverSweeps.map((ms, idx) => ({ ...ms, key: `mover:${idx}`, label: `${ms.kind}@(${ms.x},${ms.y})` })),
        ]

        for (const obj of testList) {
          if (seenOnLeg.has(obj.key)) continue
          for (const box of boxes) {
            const ov = rectOverlap(box.x, box.y, box.w, box.h, obj.x, obj.y, obj.w, obj.h)
            if (ov && ov.ox >= 4 && ov.oy >= 4) {
              seenOnLeg.add(obj.key)
              rideBlocked.push({
                leg,
                obstacle: obj.label,
                detail: `ride_leg${leg}->${leg + 1}:hits_${obj.label}`,
              })
              break
            }
          }
        }
      }
    }
  }

  return { moverBlocked, rideBlocked }
}

/**
 * Check 6: Moon Pools resting on decor or not sitting cleanly on solid ground.
 * `story_pool` texture is 80x36 (POOL_CONTACT is 74x30), normally seated at dy = floorY - mp.y in [10, 44].
 */
export function checkMoonPools(assembled) {
  const { def, platforms, movers, authoredDecor, moonPools } = assembled
  const solidSupports = [
    ...platforms
      .filter((p) => p.asset !== "reed" && !p.break)
      .map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
    ...movers
      .filter(isStationaryMover)
      .map((m) => ({ x: m.worldX, y: m.worldY, w: m.w, h: m.h })),
  ]
  const fgDecor = authoredDecor.filter(
    (d) => !BACKGROUND_DECOR_KINDS.has(d.kind) && d.kind !== "falseMouth",
  )

  const issues = []
  for (let pi = 0; pi < moonPools.length; pi += 1) {
    const mp = moonPools[pi]
    const under = solidSupports
      .filter((s) => mp.x >= s.x - 8 && mp.x <= s.x + s.w + 8 && s.y >= mp.y - 16)
      .sort((a, b) => a.y - b.y)[0]

    if (!under) {
      issues.push({
        poolIndex: pi,
        reason: "no_solid_ground",
        detail: `pool${pi}@(${mp.x},${mp.y}):no_solid_ground`,
      })
    } else {
      const dy = under.y - mp.y
      if (dy < 10) {
        issues.push({
          poolIndex: pi,
          reason: "sunk",
          detail: `pool${pi}@(${mp.x},${mp.y}):sunk(dy=${Math.round(dy)})`,
        })
      } else if (dy > 44) {
        issues.push({
          poolIndex: pi,
          reason: "floating",
          detail: `pool${pi}@(${mp.x},${mp.y}):floating(dy=${Math.round(dy)})`,
        })
      }
    }

    // StoryScene.ts skips spawning `story_pool` checkpoint sprites when `noCheckpoint: true`
    // (e.g. Still Silver uses `moonPools[0]` only as a logical anchor for its floating depth-4
    // victory portal above a ceremonial `bowl`). Still enforce solid ground above, but only
    // check `story_pool` overlap against foreground decor when a checkpoint sprite spawns.
    if (def?.noCheckpoint) continue

    // Check overlap with foreground decor directly under/behind the pool sprite down to its floor support
    const poolTop = mp.y - 15
    const poolBottom = Math.max(mp.y + 19, under ? under.y : mp.y + 19)
    for (const d of fgDecor) {
      const ov = rectOverlap(mp.x - 37, poolTop, 74, poolBottom - poolTop, d.worldX, d.worldY, d.w, d.h)
      if (ov && ov.ox >= 8 && ov.oy >= 6) {
        issues.push({
          poolIndex: pi,
          reason: "on_decor",
          detail: `pool${pi}@(${mp.x},${mp.y}):on_${d.kind}@(${d.worldX},${d.worldY})`,
        })
        break
      }
    }
  }

  return { issues }
}

/**
 * Check 7: Props spread suspiciously evenly (very low CV or ruler-fixed spacing)
 * as a non-blocking metric-padding warning.
 */
export function checkPropPaddingWarning(assembled, propCV, nSlices) {
  const { authoredDecor } = assembled
  const n = authoredDecor.length
  const xs = authoredDecor.map((d) => d.worldX + (d.w || 0) / 2).sort((a, b) => a - b)
  const gaps = []
  for (let i = 1; i < xs.length; i += 1) gaps.push(xs[i] - xs[i - 1])

  const meanVal = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)
  const stdVal = (arr) => {
    if (arr.length < 2) return 0
    const m = meanVal(arr)
    return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length)
  }

  const gapMean = gaps.length ? meanVal(gaps) : null
  const propGapCV = gaps.length >= 2 && gapMean > 0 ? Math.round((stdVal(gaps) / gapMean) * 100) / 100 : null

  const reasons = []

  // Signal 1: Every 480px slice across a multi-screen station has nearly identical prop count (e.g. [2,2,2,2,2,2,2,2])
  if (nSlices >= 6 && n >= 8 && propCV !== null && propCV <= 0.1) {
    reasons.push(`uniformSlices(cv=${propCV},slices=${nSlices})`)
  }

  // Signal 2: Consecutive prop X-positions follow a nearly fixed spacing
  if (n >= 6 && propGapCV !== null && propGapCV <= 0.22 && gapMean >= 80) {
    reasons.push(`fixedSpacing(gapCV=${propGapCV},mean=${Math.round(gapMean)}px)`)
  }

  // Signal 3: 5+ props of the exact same kind stamped at a nearly constant X interval
  const byKind = new Map()
  for (const d of authoredDecor) {
    const cx = d.worldX + (d.w || 0) / 2
    if (!byKind.has(d.kind)) byKind.set(d.kind, [])
    byKind.get(d.kind).push(cx)
  }
  for (const [kind, kxs] of byKind.entries()) {
    if (kxs.length < 5) continue
    kxs.sort((a, b) => a - b)
    const kgaps = []
    for (let i = 1; i < kxs.length; i += 1) kgaps.push(kxs[i] - kxs[i - 1])
    const km = meanVal(kgaps)
    const kcv = km > 0 ? Math.round((stdVal(kgaps) / km) * 100) / 100 : null
    if (kcv !== null && kcv <= 0.12 && km >= 120) {
      reasons.push(`stamped_${kind}(n=${kxs.length},gapCV=${kcv},mean=${Math.round(km)}px)`)
    }
  }

  return {
    propGapCV,
    warning: reasons.length ? `propPadding:${reasons.join("+")}` : null,
    reasons,
  }
}
