/**
 * Can Mei get from a station's spawn to its exit? Plays hops with the game's own numbers
 * over the shipped pads and joins what connects.
 *
 * It knows pads, walls, ceilings, water, dust vents, wall bounce, chime stones, low and
 * stair gravity. It does not know enemies, bosses, the closing walls, or when a mover
 * passes: a mover counts as reachable anywhere along its travel. So "not connected" means
 * look at it, and "connected" means the hops exist, not that the station is fair.
 */
import { ChunkAssembler, type AssembledMover, type ChunkDef } from "../../../systems/ChunkAssembler"
import { poolsOf, type StoryLevelDef } from "../levels"
import { EXIT_CONTACT, EXIT_HOLE } from "./contactSizes"
import {
  feltGravity,
  HAN_MOON_HALF,
  HAN_MOON_TOP,
  JUMP,
  LOW_GRAVITY,
  MEI_BODY,
  stairAltitude,
  stairGravityScale,
} from "./jumpModel"

type Rect = { x: number; y: number; w: number; h: number }

/** Something Mei can stand on. `group` ties the places one mover or ride passes through. */
export type Pad = Rect & { id: string; solid: boolean; group?: string; chime?: boolean; floor: boolean }

/** Dust Sea tide. `on` is how long one breath lasts, in seconds. */
export type Tide = Rect & { current: number; lift: number; on: number }

export type ReachWorld = {
  width: number
  top: number
  pads: Pad[]
  water: Rect[]
  tides: Tide[]
  boosts: { x: number; y: number }[]
  /** Glide or blossom pickups. One anywhere allows gliding hops. */
  glides: { x: number }[]
  wallBounce: boolean
  gravityAt: (y: number) => number
  spawn: { x: number; y: number }
  exit: { x: number; y: number }
  /** Boss portal: contact box around the exit instead of the burrow hole. */
  portal?: { dx: number; dy: number }
}

export type ReachResult = { connected: boolean; reached: string[]; nearest: string | null; gap: number }

const DT = 1 / 60
const VENT_ON = 0.45
const FALL_LINE = 1120
const MAX_FRAMES = 260
const INSET = 2
/**
 * Take-offs stay this far from an edge. Replayed in the game, frame-perfect hops fall up
 * to 10 px short of the model, and no player jumps from the last pixel.
 */
const EDGE = 14

/** When to spend the air jump: once vertical speed (down is positive) passes this. */
const AIR_JUMPS = [null, -300, 0, 260, 480, 640, 760, 860] as const
/** When to dash: at take-off, or once falling this fast after the last jump. */
const DASHES = [null, "start", 0, 320] as const
const STEERS = ["at", "rise", "left", "right", "cling", "vent"] as const

type Steer = (typeof STEERS)[number]

function moverPads(mover: AssembledMover, index: number): Pad[] {
  const beat = mover.kind === "pestle" || mover.kind === "screen" || mover.kind === "bark"
  // A guest screen is a door. Its top is not a path.
  if (mover.kind === "screen") {
    return []
  }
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

export function buildReachWorld(def: StoryLevelDef): ReachWorld {
  const assembler = new ChunkAssembler()
  const level = assembler.assemble(def.chunks)
  const height = typeof def.height === "number" && def.height >= 1080 ? def.height : level.height
  const top = 1080 - height
  const pads: Pad[] = level.platforms.map((rect, index) => ({
    id: `${rect.kind}${index}`,
    x: rect.x,
    y: rect.y,
    w: rect.w,
    h: rect.h,
    solid: rect.asset !== "reed",
    // A reed mat gives way at once, so it never counts as a place to stand.
    floor: rect.asset !== "reed",
    chime: rect.asset === "chime",
  }))
  level.movers.forEach((mover, index) => pads.push(...moverPads(mover, index)))
  // Guanghan ends on Han's grown moon, not at the burrow (finale after he settles).
  const moonPad = def.boss?.kind === "han" && def.boss.moonPad ? assembler.worldPoint(level, def.boss.moonPad) : null
  if (moonPad) {
    pads.push({ id: "hanMoon", x: moonPad.x - HAN_MOON_HALF, y: moonPad.y - HAN_MOON_TOP, w: HAN_MOON_HALF * 2, h: 24, solid: true, floor: true })
  }
  def.ride?.waypoints.forEach((point, index) => {
    const at = assembler.worldPoint(level, point)
    const ride = def.ride!
    pads.push({ id: `ride@${index}`, x: at.x - ride.w / 2, y: at.y - ride.h / 2, w: ride.w, h: ride.h, solid: false, floor: true, group: "ride" })
  })
  const scale = def.lowGravity ? LOW_GRAVITY : 1
  // The One Pool opens a portal over its first Moon Pool (stillBoss.ts).
  const pool = def.boss?.kind === "still" ? poolsOf(def)[0] : undefined
  const portalAt = pool ? assembler.worldPoint(level, pool) : null
  return {
    width: level.width,
    top,
    pads,
    water: level.hazards
      .filter((h) => h.kind === "water" || h.kind === "dust")
      .map((h) => ({ x: h.worldX, y: h.worldY, w: h.w, h: h.h })),
    tides: level.hazards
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
    boosts: level.items.filter((i) => i.id === "star_grit").map((i) => ({ x: i.worldX, y: i.worldY })),
    glides: level.items.filter((i) => i.id === "glide" || i.id === "osmanthus_blossom").map((i) => ({ x: i.worldX })),
    wallBounce: !!def.wallBounce,
    gravityAt: (y) => {
      const t = stairAltitude(def.id, y, top)
      return feltGravity(t === null ? scale : stairGravityScale(t))
    },
    spawn: def.playerSpawn,
    exit: moonPad
      ? { x: moonPad.x, y: moonPad.y - HAN_MOON_TOP - 8 }
      : portalAt
        ? { x: portalAt.x, y: portalAt.y - 20 }
        : assembler.worldPoint(level, def.exit),
    portal: moonPad ? { dx: HAN_MOON_HALF, dy: 6 } : portalAt ? { dx: 56, dy: 72 } : undefined,
  }
}

type Hop = {
  steer: Steer
  airJump: (typeof AIR_JUMPS)[number]
  dash: (typeof DASHES)[number]
  jump: boolean
  boost: boolean
  glide: boolean
}

type Outcome = { pad: Pad | null; exit: boolean }

export class ReachSim {
  private cells = new Map<number, Pad[]>()

  constructor(readonly world: ReachWorld) {
    for (const pad of world.pads) {
      if (!pad.solid) {
        continue
      }
      for (let c = Math.floor(pad.x / 240); c <= Math.floor((pad.x + pad.w) / 240); c += 1) {
        const list = this.cells.get(c) ?? []
        list.push(pad)
        this.cells.set(c, list)
      }
    }
  }

  private solidsNear(x: number): Pad[] {
    const c = Math.floor(x / 240)
    const left = this.cells.get(c - 1) ?? []
    const here = this.cells.get(c) ?? []
    const right = this.cells.get(c + 1) ?? []
    return left.length || right.length ? [...new Set([...left, ...here, ...right])] : here
  }

  atExit(x: number, y: number): boolean {
    const { exit, portal } = this.world
    if (portal) {
      return Math.abs(x - exit.x) < portal.dx && Math.abs(y - exit.y) < portal.dy
    }
    const nx = (x - exit.x) / EXIT_HOLE.rx
    const ny = (y - (exit.y + EXIT_HOLE.cy)) / EXIT_HOLE.ry
    // The hole has to overlap Mei's contact box as well, see contactBodies.ts.
    const boxLeft = exit.x + EXIT_CONTACT.ox - 40
    const boxTop = exit.y + EXIT_CONTACT.oy - 45
    const touches =
      x + MEI_BODY.right > boxLeft &&
      x + MEI_BODY.left < boxLeft + EXIT_CONTACT.w &&
      y + MEI_BODY.bottom > boxTop &&
      y + MEI_BODY.top < boxTop + EXIT_CONTACT.h
    return touches && nx * nx + ny * ny <= 1
  }

  /** One hop from a standing start. Steps like Arcade: velocity first, then position. */
  hop(from: Pad, startX: number, target: Rect, targetPad: Pad | null, how: Hop): Outcome {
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
    const breath = new Map<Tide, number>()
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
      if (this.atExit(x, y)) {
        return { pad: null, exit: true }
      }
      boost = Math.max(0, boost - DT)
      dashLeft = Math.max(0, dashLeft - DT)
      const feet = y + MEI_BODY.bottom
      const above = feet <= target.y - 1
      let move = 0
      const toward = x < lo ? 1 : x > hi ? -1 : Math.abs(aim - x) > 6 && !grounded ? Math.sign(aim - x) : 0
      if (how.steer === "at" || above) {
        move = toward || (grounded ? Math.sign(aim - x) : 0)
      } else if (how.steer === "left" || how.steer === "right") {
        const side = how.steer === "left" ? target.x - MEI_BODY.right - 3 : target.x + target.w - MEI_BODY.left + 3
        move = Math.abs(side - x) < 5 ? 0 : Math.sign(side - x)
      } else if (vent) {
        const mid = vent.x + vent.w / 2
        move = Math.abs(mid - x) < 5 ? 0 : Math.sign(mid - x)
      } else if (how.steer === "cling") {
        move = Math.sign(aim - x) || 1
      }
      if (grounded && move === 0) {
        move = facing
      }
      if (move !== 0) {
        facing = move
      }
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
      for (const tide of w.tides) {
        const inside =
          x + MEI_BODY.right > tide.x &&
          x + MEI_BODY.left < tide.x + tide.w &&
          y + MEI_BODY.bottom > tide.y &&
          y + MEI_BODY.top < tide.y + tide.h
        const spent = breath.get(tide) ?? 0
        if (spent > 0 || inside) {
          breath.set(tide, spent + DT)
        }
        if (inside && spent < tide.on) {
          x += tide.current * DT
          vy = tide.lift > 0 ? Math.min(vy, -tide.lift) : vy
        }
      }
      x += vx * DT
      y += vy * DT
      blocked = 0
      let landed: Pad | null = null
      const touch = (pad: Pad, oneWay: boolean): void => {
        const l = x + MEI_BODY.left
        const r = x + MEI_BODY.right
        const t = y + MEI_BODY.top
        const b = y + MEI_BODY.bottom
        if (r <= pad.x || l >= pad.x + pad.w || b <= pad.y || t >= pad.y + pad.h) {
          return
        }
        const wasAbove = py + MEI_BODY.bottom <= pad.y + 0.5
        if (wasAbove && vy >= 0) {
          y = pad.y - MEI_BODY.bottom
          vy = 0
          landed = pad
          return
        }
        if (oneWay) {
          return
        }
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
      for (const pad of this.solidsNear(x)) {
        touch(pad, false)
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
      const on = landed as Pad | null
      if (on) {
        if (on !== from || (!grounded && n > 8)) {
          return { pad: on, exit: this.atExit(x, y) }
        }
        grounded = true
      } else {
        grounded = false
      }
      if (y > FALL_LINE) {
        return { pad: null, exit: false }
      }
      const pool = w.water.find(
        (p) => x > p.x && x < p.x + p.w && y > p.y + p.h / 2 + 10 && y < p.y + p.h,
      )
      wet = pool ? wet + 1 : 0
      if (wet > 20) {
        return { pad: null, exit: false }
      }
    }
    return { pad: null, exit: false }
  }

  private ventNear(x: number, target: Rect): Tide | null {
    const mid = (x + target.x + target.w / 2) / 2
    const lifts = this.world.tides.filter((t) => t.lift > 0)
    return lifts.sort((a, b) => Math.abs(a.x + a.w / 2 - mid) - Math.abs(b.x + b.w / 2 - mid))[0] ?? null
  }

  private starts(from: Pad, target: Rect): number[] {
    const edge = Math.min(EDGE, from.w / 2)
    const left = from.x - MEI_BODY.right + edge
    const right = from.x + from.w - MEI_BODY.left - edge
    const clampX = (v: number): number => Math.max(left, Math.min(right, v))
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

  private hops(from: Pad): Hop[] {
    const near = this.world.boosts.some((b) => Math.abs(b.x - (from.x + from.w / 2)) < from.w / 2 + 400 && Math.abs(b.y - from.y) < 320)
    const glides = this.world.glides.length > 0 ? [false, true] : [false]
    const list: Hop[] = []
    for (const boost of near ? [false, true] : [false]) {
      for (const glide of glides) {
        for (const airJump of AIR_JUMPS) {
          for (const dash of DASHES) {
            for (const steer of STEERS) {
              if ((steer === "cling" && !this.world.wallBounce) || (steer === "vent" && !this.world.tides.some((t) => t.lift > 0))) {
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

  /** Where this pad leads. Stops early once a hop lands where it aimed. */
  private reachFrom(from: Pad, seen: Set<string>): { pads: Pad[]; exit: boolean } {
    const found = new Map<string, Pad>()
    const hops = this.hops(from)
    const exitRect = { x: this.world.exit.x - 24, y: this.world.exit.y + 20, w: 48, h: 10 }
    const tryTarget = (target: Rect, targetPad: Pad | null): boolean => {
      for (const startX of this.starts(from, target)) {
        for (const how of hops) {
          const out = this.hop(from, startX, target, targetPad, how)
          if (out.exit) {
            return true
          }
          if (out.pad && out.pad.floor && !seen.has(out.pad.id)) {
            found.set(out.pad.id, out.pad)
          }
          if (targetPad && out.pad === targetPad) {
            return false
          }
        }
      }
      return false
    }
    const dxExit = this.world.exit.x - from.x
    if (dxExit > -900 && dxExit < from.w + 900 && Math.abs(this.world.exit.y - from.y) < 900) {
      if (tryTarget(exitRect, null)) {
        return { pads: [...found.values()], exit: true }
      }
    }
    const span = from.chime ? 900 : 760
    for (const pad of this.world.pads) {
      if (!pad.floor || seen.has(pad.id) || found.has(pad.id) || pad === from) {
        continue
      }
      const gapX = Math.max(pad.x - (from.x + from.w), from.x - (pad.x + pad.w), 0)
      const rise = from.y - pad.y
      if (gapX > span || rise > (this.world.wallBounce ? 1600 : 640) || rise < -1400) {
        continue
      }
      if (tryTarget(pad, pad)) {
        return { pads: [...found.values()], exit: true }
      }
    }
    return { pads: [...found.values()], exit: false }
  }

  run(): ReachResult {
    const { spawn, pads } = this.world
    const under = pads
      .filter((p) => p.floor && spawn.x > p.x - 1 && spawn.x - 18 < p.x + p.w && p.y >= spawn.y - 8)
      .sort((a, b) => a.y - b.y)[0]
    if (!under) {
      return { connected: false, reached: [], nearest: null, gap: Infinity }
    }
    const seen = new Set([under.id])
    const queue = [under]
    const add = (pad: Pad): void => {
      for (const next of pad.group ? pads.filter((p) => p.group === pad.group) : [pad]) {
        if (!seen.has(next.id)) {
          seen.add(next.id)
          queue.push(next)
        }
      }
    }
    while (queue.length > 0) {
      // Nearest to the exit first: most stations finish without visiting every pad.
      queue.sort((a, b) => this.toExit(a) - this.toExit(b))
      const from = queue.shift()!
      const step = this.reachFrom(from, seen)
      step.pads.forEach(add)
      if (step.exit) {
        return { connected: true, reached: [...seen], nearest: from.id, gap: 0 }
      }
    }
    const best = pads.filter((p) => seen.has(p.id)).sort((a, b) => this.toExit(a) - this.toExit(b))[0]!
    return { connected: false, reached: [...seen], nearest: best.id, gap: Math.round(this.toExit(best)) }
  }

  private toExit(pad: Pad): number {
    const { exit } = this.world
    const dx = Math.max(pad.x - exit.x, exit.x - (pad.x + pad.w), 0)
    return Math.hypot(dx, exit.y + 20 - pad.y)
  }
}

export function stationReach(def: StoryLevelDef): ReachResult {
  return new ReachSim(buildReachWorld(def)).run()
}

export function endlessReach(chunk: ChunkDef): ReachResult {
  return new ReachSim(buildEndlessWorld(chunk)).run()
}

/** Endless wants a way across the chunk, from its entry floor to its exit floor. */
export function buildEndlessWorld(chunk: ChunkDef): ReachWorld {
  const meta = chunk.endless!
  const pads: Pad[] = [...chunk.platforms, ...chunk.walls].map((rect, index) => ({
    id: `pad${index}`,
    x: rect.x,
    y: rect.y,
    w: rect.w,
    h: rect.h,
    solid: true,
    floor: true,
  }))
  chunk.movers?.forEach((mover, index) => pads.push(...moverPads({ ...mover, worldX: mover.x, worldY: mover.y }, index)))
  const entry = pads.filter((p) => p.x < 60).sort((a, b) => Math.abs(a.y - meta.entryY) - Math.abs(b.y - meta.entryY))[0]
  return {
    width: chunk.width + 400,
    top: -600,
    pads,
    water: (chunk.hazards ?? []).filter((h) => h.kind === "water"),
    tides: [],
    boosts: [],
    // Lantern air always glides (EndlessScene).
    glides: meta.env === "lantern" || meta.bridgeTo === "lantern" ? [{ x: 0 }] : [],
    wallBounce: true,
    gravityAt: () => feltGravity(1),
    spawn: { x: (entry?.x ?? 0) + 30, y: (entry?.y ?? meta.entryY) - 8 },
    exit: { x: chunk.width - 20, y: meta.exitY - 10 },
    portal: { dx: 80, dy: 60 },
  }
}
