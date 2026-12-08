/**
 * Pure Node reachability simulation for Story Mode collectibles.
 *
 * Mirrors src/modes/story/shared/reachGraph.ts, jumpModel.ts, and contactSizes.ts
 * so `node scripts/audit-story-maps.mjs` can run with zero build step while staying
 * faithful to the CI `check:reach` physics model. Parity with the TypeScript source
 * is guarded by unit tests in scripts/audit-story-maps.test.mjs.
 */

export const JUMP = {
  run: 260,
  dash: 520,
  dashTime: 0.16,
  jump: 720,
  air: 640,
  boostJump: 880,
  boostAir: 780,
  wallUp: 520,
  wallPush: 340,
  glideScale: 0.22,
  glideFall: 90,
  slowFallScale: 0.28,
  slowFallSpeed: 220,
  chime: 880,
  maxVx: 560,
  maxVy: 900,
}

export const HAN_MOON_TOP = 92
export const HAN_MOON_HALF = 70
export const WORLD_GRAVITY = 1400
export const LOW_GRAVITY = 0.42
export const MEI_BODY = { left: -18.75, right: 0.75, top: -21.78, bottom: 7.78 }

export const EXIT_CONTACT = { w: 50, h: 34, ox: -25, oy: -8 }
export const EXIT_HOLE = { rx: 32, ry: 26, cy: 8 }

const STAIR_SLICE = {
  w4_1_first_steps: [0, 0.34],
  w4_2_no_return: [0.34, 0.67],
  w4_3_closing_gale: [0.67, 1],
}

export function stairAltitude(levelId, y, worldTop, floor = 1080) {
  const slice = STAIR_SLICE[levelId]
  if (!slice) return null
  const span = Math.max(1, floor - worldTop)
  const climb = Math.max(0, Math.min(1, (floor - y) / span))
  return slice[0] + (slice[1] - slice[0]) * climb
}

export function stairGravityScale(t) {
  return 1 - t * 0.58
}

export function feltGravity(scale) {
  return WORLD_GRAVITY * scale * 2
}

// Pickup display sizes from src/render/stamps.ts + src/modes/story/shared/itemLooks.ts
export const PICKUP_SIZES = {
  carrot: { w: 24, h: 32 },
  mooncake: { w: 28, h: 28 },
  heart_cake: { w: 28, h: 28 },
  osmanthus_blossom: { w: 28, h: 28 },
  osmanthus_seed: { w: 20, h: 24 },
  dew: { w: 18, h: 24 },
  sparkler: { w: 16, h: 28 },
  lantern: { w: 24, h: 36 },
  star_grit: { w: 24, h: 24 },
  elixir_crumb: { w: 24, h: 24 },
  well_silver: { w: 24, h: 28 },
  glide: { w: 28, h: 28 },
}

export function pickupSize(id) {
  return PICKUP_SIZES[id] || { w: 24, h: 28 }
}

const DT = 1 / 60
const VENT_ON = 0.45
const FALL_LINE = 1120
const MAX_FRAMES = 260
const INSET = 2
const EDGE = 14

const AIR_JUMPS = [null, -300, 0, 260, 480, 640, 760, 860]
const DASHES = [null, "start", 0, 320]
const STEERS = ["at", "rise", "left", "right", "cling", "vent"]

function moverPads(mover, index) {
  const beat = mover.kind === "pestle" || mover.kind === "screen" || mover.kind === "bark"
  if (mover.kind === "screen") return []
  const steps = beat ? [0, 0.5, 1] : [-1, -0.5, 0, 0.5, 1]
  return steps.map((step) => {
    const shift = beat && mover.axis === "y" ? -step * mover.amplitude : step * mover.amplitude
    return {
      id: `mover${index}@${step}`,
      x: mover.worldX + (mover.axis === "x" ? shift : 0),
      y: mover.worldY + (mover.axis === "y" ? shift : 0),
      w: mover.w,
      h: mover.h,
      solid: false,
      floor: true,
      group: `mover${index}`,
    }
  })
}

export function buildAuditReachWorld(assembled) {
  const { def, width, top, platforms, walls, ceilings, movers, hazards, items, ridePoints, hanMoon } = assembled
  const pads = []
  let idx = 0
  for (const p of platforms) {
    pads.push({
      id: `platform${idx++}`,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      solid: p.asset !== "reed",
      floor: p.asset !== "reed",
      chime: p.asset === "chime",
    })
  }
  for (const w of walls) {
    pads.push({
      id: `wall${idx++}`,
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      solid: true,
      floor: true,
      chime: false,
    })
  }
  for (const c of ceilings) {
    pads.push({
      id: `ceiling${idx++}`,
      x: c.x,
      y: c.y,
      w: c.w,
      h: c.h,
      solid: true,
      floor: true,
      chime: false,
    })
  }
  movers.forEach((mover, mIdx) => {
    pads.push(...moverPads(mover, mIdx))
  })
  if (hanMoon) {
    pads.push({
      id: "hanMoon",
      x: hanMoon.x - HAN_MOON_HALF,
      y: hanMoon.y - HAN_MOON_TOP,
      w: HAN_MOON_HALF * 2,
      h: 24,
      solid: true,
      floor: true,
    })
  }
  if (def.ride && ridePoints.length > 0) {
    const rw = def.ride.w
    const rh = def.ride.h
    ridePoints.forEach((at, rIdx) => {
      pads.push({
        id: `ride@${rIdx}`,
        x: at.x - rw / 2,
        y: at.y - rh / 2,
        w: rw,
        h: rh,
        solid: false,
        floor: true,
        group: "ride",
      })
    })
  }

  const scale = def.lowGravity ? LOW_GRAVITY : 1
  const poolAt = def.boss?.kind === "still" ? assembled.moonPools[0] : null
  const exit = hanMoon
    ? { x: hanMoon.x, y: hanMoon.y - HAN_MOON_TOP - 8 }
    : poolAt
      ? { x: poolAt.x, y: poolAt.y - 20 }
      : assembled.exit
  const portal = hanMoon ? { dx: HAN_MOON_HALF, dy: 6 } : poolAt ? { dx: 56, dy: 72 } : undefined

  return {
    width,
    top,
    pads,
    water: hazards
      .filter((h) => h.kind === "water" || h.kind === "dust")
      .map((h) => ({ x: h.worldX, y: h.worldY, w: h.w, h: h.h })),
    tides: hazards
      .filter((h) => h.kind === "tide")
      .map((h) => ({
        x: h.worldX,
        y: h.worldY,
        w: h.w,
        h: h.h,
        current: h.current ?? 0,
        lift: h.lift ?? 0,
        on: h.period ? h.period * VENT_ON : Infinity,
      })),
    boosts: items.filter((i) => i.id === "star_grit").map((i) => ({ x: i.worldX, y: i.worldY })),
    glides: items.filter((i) => i.id === "glide" || i.id === "osmanthus_blossom").map((i) => ({ x: i.worldX })),
    wallBounce: Boolean(def.wallBounce),
    gravityAt: (y) => {
      const t = stairAltitude(def.id, y, top)
      return feltGravity(t === null ? scale : stairGravityScale(t))
    },
    spawn: assembled.spawn,
    exit,
    portal,
  }
}

export class AuditReachSim {
  constructor(world) {
    this.world = world
    this.cells = new Map()
    this.solidsCache = new Map()
    for (const pad of world.pads) {
      if (!pad.solid) continue
      const c0 = Math.floor(pad.x / 240)
      const c1 = Math.floor((pad.x + pad.w) / 240)
      for (let c = c0; c <= c1; c += 1) {
        let list = this.cells.get(c)
        if (!list) {
          list = []
          this.cells.set(c, list)
        }
        list.push(pad)
      }
    }
  }

  solidsNear(x) {
    const c = Math.floor(x / 240)
    let cached = this.solidsCache.get(c)
    if (cached) return cached
    const left = this.cells.get(c - 1) || []
    const here = this.cells.get(c) || []
    const right = this.cells.get(c + 1) || []
    cached = left.length || right.length ? [...new Set([...left, ...here, ...right])] : here
    this.solidsCache.set(c, cached)
    return cached
  }

  atExit(x, y) {
    const { exit, portal } = this.world
    if (portal) {
      return Math.abs(x - exit.x) < portal.dx && Math.abs(y - exit.y) < portal.dy
    }
    const nx = (x - exit.x) / EXIT_HOLE.rx
    const ny = (y - (exit.y + EXIT_HOLE.cy)) / EXIT_HOLE.ry
    const boxLeft = exit.x + EXIT_CONTACT.ox - 40
    const boxTop = exit.y + EXIT_CONTACT.oy - 45
    const touches =
      x + MEI_BODY.right > boxLeft &&
      x + MEI_BODY.left < boxLeft + EXIT_CONTACT.w &&
      y + MEI_BODY.bottom > boxTop &&
      y + MEI_BODY.top < boxTop + EXIT_CONTACT.h
    return touches && nx * nx + ny * ny <= 1
  }

  touchesRect(x, y, rect) {
    return (
      x + MEI_BODY.right > rect.x &&
      x + MEI_BODY.left < rect.x + rect.w &&
      y + MEI_BODY.bottom > rect.y &&
      y + MEI_BODY.top < rect.y + rect.h
    )
  }

  ventNear(x, target) {
    const mid = (x + target.x + target.w / 2) / 2
    const lifts = this.world.tides.filter((t) => t.lift > 0)
    if (!lifts.length) return null
    let best = lifts[0]
    let bestD = Math.abs(best.x + best.w / 2 - mid)
    for (let i = 1; i < lifts.length; i += 1) {
      const d = Math.abs(lifts[i].x + lifts[i].w / 2 - mid)
      if (d < bestD) {
        bestD = d
        best = lifts[i]
      }
    }
    return best
  }

  starts(from, target) {
    const edge = Math.min(EDGE, from.w / 2)
    const left = from.x - MEI_BODY.right + edge
    const right = from.x + from.w - MEI_BODY.left - edge
    const clampX = (v) => Math.max(left, Math.min(right, v))
    const mid = target.x + target.w / 2
    const raw = [
      left,
      right,
      clampX(mid),
      clampX(target.x - 40),
      clampX(target.x + target.w + 40),
      clampX(target.x - 120),
      clampX(target.x + target.w + 120),
      clampX(target.x - 220),
      clampX(target.x + target.w + 220),
    ]
    return [...new Set(raw.map((v) => Math.round(v)))]
  }

  hops(from) {
    const near = this.world.boosts.some(
      (b) => Math.abs(b.x - (from.x + from.w / 2)) < from.w / 2 + 400 && Math.abs(b.y - from.y) < 320,
    )
    const glides = this.world.glides.length > 0 ? [false, true] : [false]
    const hasLift = this.world.tides.some((t) => t.lift > 0)
    const list = []
    for (const boost of near ? [false, true] : [false]) {
      for (const glide of glides) {
        for (const airJump of AIR_JUMPS) {
          for (const dash of DASHES) {
            for (const steer of STEERS) {
              if ((steer === "cling" && !this.world.wallBounce) || (steer === "vent" && !hasLift)) {
                continue
              }
              list.push({ steer, airJump, dash, jump: true, boost, glide })
            }
          }
        }
        list.push({ steer: "at", airJump: null, dash: null, jump: false, boost, glide })
        list.push({ steer: "at", airJump: 0, dash: 0, jump: false, boost, glide })
      }
    }
    return list
  }

  /**
   * Simulate one hop. If `watchRects` is provided (array of `{ idx, x, y, w, h }`),
   * records any watched rect touched before falling/drowning into `hitIndices` set.
   * If `stopOnTargetRect` is provided, stops immediately with `touchedTarget: true`
   * once Mei overlaps that rect.
   */
  hop(from, startX, target, targetPad, how, watchRects = null, hitIndices = null, stopOnTargetRect = null) {
    const w = this.world
    let x = startX
    let y = from.y - MEI_BODY.bottom
    let vx = 0
    let vy = 0
    let airJumps = 1
    let dashLeft = 0
    let dashed = false
    let facing = target.x + target.w / 2 >= x ? 1 : -1
    let blocked = 0
    let boost = how.boost ? 2.5 : 0
    let wet = 0
    let grounded = true
    const breath = w.tides.length > 0 ? new Map() : null
    const vent = how.steer === "vent" ? this.ventNear(x, target) : null
    const jumpV = how.boost ? JUMP.boostJump : JUMP.jump
    const lo = target.x - MEI_BODY.right + INSET
    const hi = target.x + target.w - MEI_BODY.left - INSET
    const aim = (lo + hi) / 2
    if (how.jump) {
      vy = from.chime ? -JUMP.chime : -jumpV
      grounded = false
    }

    for (let n = 0; n < MAX_FRAMES; n += 1) {
      if (watchRects && hitIndices) {
        for (let wi = 0; wi < watchRects.length; wi += 1) {
          const wr = watchRects[wi]
          if (!hitIndices.has(wr.idx) && this.touchesRect(x, y, wr)) {
            hitIndices.add(wr.idx)
          }
        }
      }
      if (stopOnTargetRect && this.touchesRect(x, y, stopOnTargetRect)) {
        return { pad: null, exit: false, touchedTarget: true }
      }
      boost = Math.max(0, boost - DT)
      dashLeft = Math.max(0, dashLeft - DT)
      const feet = y + MEI_BODY.bottom
      const above = feet <= target.y - 1
      let move = 0
      const toward =
        x < lo ? 1 : x > hi ? -1 : Math.abs(aim - x) > 6 && !grounded ? Math.sign(aim - x) : 0
      if (how.steer === "at" || above) {
        move = toward || (grounded ? Math.sign(aim - x) : 0)
      } else if (how.steer === "left" || how.steer === "right") {
        const side =
          how.steer === "left"
            ? target.x - MEI_BODY.right - 3
            : target.x + target.w - MEI_BODY.left + 3
        move = Math.abs(side - x) < 5 ? 0 : Math.sign(side - x)
      } else if (vent) {
        const mid = vent.x + vent.w / 2
        move = Math.abs(mid - x) < 5 ? 0 : Math.sign(mid - x)
      } else if (how.steer === "cling") {
        move = Math.sign(aim - x) || 1
      }
      if (grounded && move === 0) move = facing
      if (move !== 0) facing = move

      if (w.wallBounce && how.steer === "cling" && blocked !== 0 && !grounded) {
        vy = -(boost > 0 ? 640 : JUMP.wallUp)
        vx = -blocked * JUMP.wallPush
        airJumps = 1
      } else if (!grounded && airJumps > 0 && how.airJump !== null && vy >= how.airJump) {
        vy = -(boost > 0 ? JUMP.boostAir : JUMP.air)
        airJumps = 0
      }
      const ready = how.airJump === null || airJumps === 0
      if (!dashed && how.dash !== null && (how.dash === "start" || (ready && vy >= how.dash))) {
        dashed = true
        dashLeft = JUMP.dashTime
      }
      vx = dashLeft > 0 ? facing * JUMP.dash : move * JUMP.run
      const g = w.gravityAt(y)
      let pull = g
      if (how.glide && vy > 0) {
        pull = (g / 2) * (1 + JUMP.glideScale)
        vy = Math.min(vy, JUMP.glideFall)
      }
      vy = Math.min(JUMP.maxVy, vy + pull * DT)
      const px = x
      const py = y
      if (breath) {
        for (const tide of w.tides) {
          const inside =
            x + MEI_BODY.right > tide.x &&
            x + MEI_BODY.left < tide.x + tide.w &&
            y + MEI_BODY.bottom > tide.y &&
            y + MEI_BODY.top < tide.y + tide.h
          const spent = breath.get(tide) ?? 0
          if (spent > 0 || inside) breath.set(tide, spent + DT)
          if (inside && spent < tide.on) {
            x += tide.current * DT
            vy = tide.lift > 0 ? Math.min(vy, -tide.lift) : vy
          }
        }
      }
      x += vx * DT
      y += vy * DT
      blocked = 0
      let landed = null

      const touch = (pad, oneWay) => {
        const l = x + MEI_BODY.left
        const r = x + MEI_BODY.right
        const t = y + MEI_BODY.top
        const b = y + MEI_BODY.bottom
        if (r <= pad.x || l >= pad.x + pad.w || b <= pad.y || t >= pad.y + pad.h) return
        const wasAbove = py + MEI_BODY.bottom <= pad.y + 0.5
        if (wasAbove && vy >= 0) {
          y = pad.y - MEI_BODY.bottom
          vy = 0
          landed = pad
          return
        }
        if (oneWay) return
        const wasBelow = py + MEI_BODY.top >= pad.y + pad.h - 0.5
        if (wasBelow) {
          y = pad.y + pad.h - MEI_BODY.top
          vy = Math.max(0, vy)
          return
        }
        if (px + MEI_BODY.right <= pad.x + 0.5) {
          x = pad.x - MEI_BODY.right
          blocked = 1
        } else if (px + MEI_BODY.left >= pad.x + pad.w - 0.5) {
          x = pad.x + pad.w - MEI_BODY.left
          blocked = -1
        }
      }

      const nearSolids = this.solidsNear(x)
      for (let si = 0; si < nearSolids.length; si += 1) {
        touch(nearSolids[si], false)
      }
      if (targetPad && !targetPad.solid) {
        touch(targetPad, true)
      }
      if (x + MEI_BODY.left < 0) {
        x = -MEI_BODY.left
        blocked = -1
      } else if (x + MEI_BODY.right > w.width) {
        x = w.width - MEI_BODY.right
        blocked = 1
      }
      if (y + MEI_BODY.top < w.top) {
        y = w.top - MEI_BODY.top
        vy = Math.max(0, vy)
      }

      if (landed) {
        if (watchRects && hitIndices) {
          for (let wi = 0; wi < watchRects.length; wi += 1) {
            const wr = watchRects[wi]
            if (!hitIndices.has(wr.idx) && this.touchesRect(x, y, wr)) {
              hitIndices.add(wr.idx)
            }
          }
        }
        if (stopOnTargetRect && this.touchesRect(x, y, stopOnTargetRect)) {
          return { pad: landed, exit: false, touchedTarget: true }
        }
        if (landed !== from || (!grounded && n > 8)) {
          return { pad: landed, exit: this.atExit(x, y), touchedTarget: false }
        }
        grounded = true
      } else {
        grounded = false
      }
      if (y > FALL_LINE) {
        return { pad: null, exit: false, touchedTarget: false }
      }
      let inPool = false
      for (let pi = 0; pi < w.water.length; pi += 1) {
        const p = w.water[pi]
        if (x > p.x && x < p.x + p.w && y > p.y + p.h / 2 + 10 && y < p.y + p.h) {
          inPool = true
          break
        }
      }
      wet = inPool ? wet + 1 : 0
      if (wet > 20) {
        return { pad: null, exit: false, touchedTarget: false }
      }
    }
    return { pad: null, exit: false, touchedTarget: false }
  }

  /** Explore all pads reachable from spawn and mark collectibles touched along the way. */
  exploreAll(collectibleRects = []) {
    const { spawn, pads } = this.world
    const under = pads
      .filter((p) => p.floor && spawn.x > p.x - 1 && spawn.x - 18 < p.x + p.w && p.y >= spawn.y - 8)
      .sort((a, b) => a.y - b.y)[0]
    const reachedMap = new Map()
    const hitCollectibles = new Set()
    if (!under) {
      return { reachedPads: [], reachedIds: new Set(), hitCollectibles }
    }

    const queue = []
    const addPad = (pad) => {
      const groupPads = pad.group ? pads.filter((p) => p.group === pad.group) : [pad]
      for (const next of groupPads) {
        if (!reachedMap.has(next.id)) {
          reachedMap.set(next.id, next)
          queue.push(next)
          // Check collectibles touched simply by standing/walking anywhere across this pad
          this.markStandingCollectibles(next, collectibleRects, hitCollectibles)
        }
      }
    }
    addPad(under)

    while (queue.length > 0) {
      const from = queue.shift()
      const hops = this.hops(from)
      const span = from.chime ? 900 : 760
      const maxRise = this.world.wallBounce ? 1600 : 640
      const nearbyWatches = collectibleRects.filter(
        (cr) =>
          !hitCollectibles.has(cr.idx) &&
          cr.x + cr.w >= from.x - span &&
          cr.x <= from.x + from.w + span &&
          from.y - (cr.y + cr.h) <= maxRise &&
          cr.y - from.y <= 1400,
      )
      for (const pad of pads) {
        if (!pad.floor || reachedMap.has(pad.id) || pad === from) continue
        const gapX = Math.max(pad.x - (from.x + from.w), from.x - (pad.x + pad.w), 0)
        const rise = from.y - pad.y
        if (gapX > span || rise > maxRise || rise < -1400) continue
        let reachedTarget = false
        for (const startX of this.starts(from, pad)) {
          for (const how of hops) {
            const out = this.hop(from, startX, pad, pad, how, nearbyWatches, hitCollectibles)
            if (out.pad && out.pad.floor && !reachedMap.has(out.pad.id)) {
              addPad(out.pad)
            }
            if (out.pad === pad) {
              reachedTarget = true
              break
            }
          }
          if (reachedTarget) break
        }
      }
    }

    return {
      reachedPads: [...reachedMap.values()],
      reachedIds: new Set(reachedMap.keys()),
      hitCollectibles,
    }
  }

  markStandingCollectibles(pad, collectibleRects, hitCollectibles) {
    // Mei standing anywhere along pad top: x in [pad.x - MEI_BODY.right + 2, pad.x + pad.w - MEI_BODY.left - 2]
    const standLeft = pad.x + MEI_BODY.left - MEI_BODY.right + 2
    const standRight = pad.x + pad.w + MEI_BODY.right - MEI_BODY.left - 2
    const meiTop = pad.y - MEI_BODY.bottom + MEI_BODY.top
    const meiBot = pad.y
    for (let i = 0; i < collectibleRects.length; i += 1) {
      const cr = collectibleRects[i]
      if (hitCollectibles.has(cr.idx)) continue
      if (cr.x + cr.w > standLeft && cr.x < standRight && cr.y + cr.h > meiTop && cr.y < meiBot) {
        hitCollectibles.add(cr.idx)
      }
    }
  }

  canTouchTarget(reachedPads, rect) {
    // Sort nearby reached pads closest to target first
    const maxRise = this.world.wallBounce ? 1600 : 640
    const candidates = []
    for (const from of reachedPads) {
      const span = from.chime ? 900 : 760
      const gapX = Math.max(rect.x - (from.x + from.w), from.x - (rect.x + rect.w), 0)
      const rise = from.y - (rect.y + rect.h)
      if (gapX > span || rise > maxRise || rise < -1400) continue
      const dist = Math.hypot(gapX, from.y - (rect.y + rect.h / 2))
      candidates.push({ from, dist })
    }
    candidates.sort((a, b) => a.dist - b.dist)

    for (const { from } of candidates) {
      const hops = this.hops(from)
      // Aim both directly at the collectible and slightly above it so jump arcs sweep through it
      const aims = [rect, { x: rect.x, y: rect.y - 32, w: rect.w, h: rect.h }]
      for (const aim of aims) {
        for (const startX of this.starts(from, aim)) {
          for (const how of hops) {
            const out = this.hop(from, startX, aim, null, how, null, null, rect)
            if (out.touchedTarget) return true
          }
        }
      }
    }
    return false
  }
}

/**
 * Check reachability of every collectible (carrots + items) in an assembled station.
 */
export function checkCollectibleReach(assembled) {
  const allCollectibles = [...assembled.carrots, ...assembled.items]
  if (allCollectibles.length === 0) {
    return { reachedPadCount: 0, totalFloorPads: 0, unreachable: [] }
  }
  const world = buildAuditReachWorld(assembled)
  const sim = new AuditReachSim(world)
  const collectibleRects = allCollectibles.map((c, idx) => {
    const sz = pickupSize(c.id)
    return {
      idx,
      item: c,
      x: c.worldX - sz.w / 2,
      y: c.worldY - sz.h / 2,
      w: sz.w,
      h: sz.h,
    }
  })

  const { reachedPads, hitCollectibles } = sim.exploreAll(collectibleRects)
  const unreachable = []

  for (const cr of collectibleRects) {
    if (hitCollectibles.has(cr.idx)) continue
    if (reachedPads.length > 0 && sim.canTouchTarget(reachedPads, cr)) {
      hitCollectibles.add(cr.idx)
      continue
    }
    // Compute nearest reached pad for diagnostics
    let nearest = null
    let bestGap = Infinity
    for (const p of reachedPads) {
      const dx = Math.max(p.x - cr.item.worldX, cr.item.worldX - (p.x + p.w), 0)
      const dy = p.y - cr.item.worldY
      const d = Math.hypot(dx, dy)
      if (d < bestGap) {
        bestGap = d
        nearest = p.id
      }
    }
    unreachable.push({
      id: cr.item.id,
      worldX: cr.item.worldX,
      worldY: cr.item.worldY,
      chunkIndex: cr.item.chunkIndex,
      nearest,
      gap: Number.isFinite(bestGap) ? Math.round(bestGap) : null,
    })
  }

  return {
    reachedPadCount: reachedPads.length,
    totalFloorPads: world.pads.filter((p) => p.floor).length,
    unreachable,
  }
}
