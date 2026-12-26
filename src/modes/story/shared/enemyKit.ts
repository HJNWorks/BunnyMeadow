import Phaser from "phaser"
import { prepareFieldCreature, tickFieldCreature } from "./fieldCreatures"
import enemiesData from "../../../data/enemies.json"
import type { AssembledDecor, AssembledHazard } from "../../../systems/ChunkAssembler"
import {
  canFrogHopInDir,
  clamp,
  computeWalkableSpan,
  computeWaterBounds,
  findFloorForSpawn,
  findNearestWalkablePad,
  findNearestWater,
  hasVerticalHeadroom,
  resolveSolidOverlap,
  type SolidRect,
  type WalkableSpan,
  type WorldLimits,
} from "./creatureBounds"

type EnemyKit = {
  texture: string
  source: string
  w: number
  h: number
  archetype: string
  speed: number
  fly?: boolean
  perch?: boolean
}

const RADIAL_SPAWN = 28

export function fireRadialShot(
  scene: Phaser.Scene,
  projectiles: Phaser.Physics.Arcade.Group,
  ox: number,
  oy: number,
  ang: number,
  speed: number,
  key: string,
  dw: number,
  dh: number,
  opts?: { tint?: number; rotOff?: number; lifeMs?: number; depth?: number },
): Phaser.Physics.Arcade.Image {
  const x = ox + Math.cos(ang) * RADIAL_SPAWN
  const y = oy + Math.sin(ang) * RADIAL_SPAWN
  const shot = scene.add.image(x, y, key)
  shot.setDisplaySize(dw, dh)
  shot.setRotation(ang + (opts?.rotOff ?? 0))
  shot.setDepth(opts?.depth ?? 5)
  if (opts?.tint !== undefined) {
    shot.setTint(opts.tint)
  }
  projectiles.add(shot)
  const body = shot.body as Phaser.Physics.Arcade.Body
  body.setAllowGravity(false)
  body.setGravity(0, 0)
  body.setVelocity(Math.cos(ang) * speed, Math.sin(ang) * speed)
  const lifeMs = opts?.lifeMs
  if (lifeMs && lifeMs > 0) {
    scene.time.delayedCall(lifeMs, () => {
      if (shot.active) {
        shot.destroy()
      }
    })
  }
  return shot as Phaser.Physics.Arcade.Image
}

const KITS: Record<string, EnemyKit> = {
  fox: { texture: "story_critter_fox", source: "story_fox", w: 48, h: 36, archetype: "chaser", speed: 90 },
  hedgehog: { texture: "story_critter_hedgehog", source: "story_hedgehog", w: 40, h: 32, archetype: "patrol", speed: 45 },
  crow: { texture: "story_critter_crow", source: "story_crow", w: 36, h: 28, archetype: "ranged_lob", speed: 40, fly: true },
  squirrel: { texture: "story_critter_squirrel", source: "story_squirrel", w: 36, h: 36, archetype: "ranged_lob", speed: 50 },
  frog: { texture: "story_critter_frog", source: "story_frog", w: 36, h: 28, archetype: "patrol", speed: 55 },
  heron: { texture: "story_critter_heron", source: "story_heron", w: 64, h: 44, archetype: "fisher", speed: 80, fly: true },
  cat: { texture: "story_critter_cat", source: "story_cat", w: 40, h: 32, archetype: "reach", speed: 20 },
  owl: { texture: "story_critter_owl", source: "story_owl", w: 38, h: 32, archetype: "diver", speed: 150, fly: true },
  goat: { texture: "story_critter_goat", source: "story_goat", w: 44, h: 40, archetype: "blocker", speed: 110 },
  boar: { texture: "story_critter_boar", source: "story_boar", w: 52, h: 32, archetype: "blocker", speed: 95 },
  tortoise: { texture: "story_critter_tortoise", source: "story_tortoise", w: 40, h: 28, archetype: "patrol", speed: 22 },
  bees: { texture: "story_critter_bees", source: "story_bees", w: 44, h: 32, archetype: "swarm", speed: 36, fly: true },
  frost_wisp: { texture: "story_critter_frost_wisp", source: "story_wisp", w: 64, h: 44, archetype: "swarm", speed: 28, fly: true },
  ice_spit: { texture: "story_critter_ice_spit", source: "story_ice", w: 32, h: 32, archetype: "ranged_lob", speed: 0, perch: true },
  dust_mite: { texture: "story_critter_dust_mite", source: "story_dust", w: 52, h: 36, archetype: "swarm", speed: 28, fly: true },
  star_wisp: { texture: "story_critter_star_wisp", source: "story_starwisp", w: 64, h: 44, archetype: "swarm", speed: 18, fly: true },
  pestle_sentry: { texture: "story_critter_pestle_sentry", source: "story_pestle", w: 32, h: 36, archetype: "ranged_lob", speed: 0 },
  silver_carp: { texture: "story_critter_silver_carp", source: "story_silvercarp", w: 52, h: 26, archetype: "water_patrol", speed: 55, fly: true },
  silver_bat: { texture: "story_critter_silver_bat", source: "story_bat", w: 48, h: 28, archetype: "diver", speed: 320, fly: true },
  mirror_mote: { texture: "story_critter_mirror_mote", source: "story_mirrormote", w: 44, h: 36, archetype: "swarm", speed: 18, fly: true },
  jade_mite: { texture: "story_critter_jade_mite", source: "story_jademite", w: 52, h: 36, archetype: "swarm", speed: 26, fly: true },
  azure_bird: { texture: "story_critter_azure_bird", source: "story_azure", w: 40, h: 28, archetype: "diver", speed: 150, fly: true },
  copper_sentry: { texture: "story_critter_copper_sentry", source: "story_copper", w: 32, h: 36, archetype: "ranged_lob", speed: 0, perch: true },
  ford_crab: { texture: "story_critter_ford_crab", source: "story_fordcrab", w: 44, h: 30, archetype: "patrol", speed: 38 },
  crater_crab: { texture: "story_critter_crater_crab", source: "story_crab", w: 44, h: 30, archetype: "patrol", speed: 42 },
  cassia_grub: { texture: "story_critter_cassia_grub", source: "story_grub", w: 40, h: 24, archetype: "patrol", speed: 30 },
  gale_magpie: { texture: "story_critter_gale_magpie", source: "story_magpie", w: 40, h: 28, archetype: "diver", speed: 160, fly: true },
  carp: { texture: "story_critter_carp", source: "story_carp", w: 48, h: 24, archetype: "water_patrol", speed: 40, fly: true },
  frost_hare: { texture: "story_critter_frost_hare", source: "story_frost_hare", w: 40, h: 32, archetype: "patrol", speed: 70 },
  lantern_moth: { texture: "story_critter_lantern_moth", source: "story_moth", w: 48, h: 32, archetype: "diver", speed: 90, fly: true },
}

function platformBody(
  obj: Phaser.GameObjects.GameObject,
): Phaser.Physics.Arcade.StaticBody | Phaser.Physics.Arcade.Body | null {
  return (
    (
      obj as Phaser.GameObjects.GameObject & {
        body?: Phaser.Physics.Arcade.StaticBody | Phaser.Physics.Arcade.Body | null
      }
    ).body ?? null
  )
}

function extractSolids(platforms: Phaser.Physics.Arcade.StaticGroup): SolidRect[] {
  const solids: SolidRect[] = []
  for (const obj of platforms.getChildren()) {
    const go = obj as Phaser.GameObjects.GameObject & {
      getData?: (key: string) => unknown
    }
    if (go.getData?.("broken") === true) {
      continue
    }
    const body = platformBody(obj)
    if (!body || body.enable === false) {
      continue
    }
    const rawKind = go.getData?.("rectKind")
    const kind: SolidRect["kind"] =
      rawKind === "wall" ? "wall" : rawKind === "ceiling" ? "ceiling" : "platform"
    const walkable = kind === "platform" && go.getData?.("asset") !== "reed"
    solids.push({
      left: body.left,
      right: body.right,
      top: body.top,
      bottom: body.bottom,
      kind,
      walkable,
    })
  }
  return solids
}

function worldLimits(scene: Phaser.Scene): WorldLimits {
  const wb = scene.physics.world.bounds
  return {
    left: wb.x,
    right: wb.x + wb.width,
    top: wb.y,
    bottom: Math.min(1080, wb.y + wb.height),
  }
}

function setSpriteXPreservingBodyY(
  enemy: Phaser.Physics.Arcade.Sprite,
  x: number,
): void {
  enemy.x = x
  const body = enemy.body as Phaser.Physics.Arcade.Body | null
  if (body) {
    body.position.x = x - body.width * 0.5
    body.prev.x = body.position.x
  }
}

function setSpriteYPreservingBodyX(
  enemy: Phaser.Physics.Arcade.Sprite,
  y: number,
): void {
  enemy.y = y
  const body = enemy.body as Phaser.Physics.Arcade.Body | null
  if (body) {
    body.position.y = y - body.height * 0.5
    body.prev.y = body.position.y
  }
}

/**
 * Crater crabs walk a lip, then dig into the dust for a moment. Dug in, they are
 * harmless and cannot be stomped. Returns true while dug in.
 */
function tickCrabDig(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite, dt: number): boolean {
  let timer = Number(enemy.getData("digT") ?? 2 + Math.random())
  let dug = enemy.getData("dug") === true
  timer -= dt
  if (timer <= 0) {
    dug = !dug
    timer = dug ? 1.3 : 2.4 + Math.random() * 0.8
    enemy.setData("dug", dug)
    scene.tweens.add({ targets: enemy, alpha: dug ? 0.22 : 1, duration: 220 })
    for (let i = 0; i < 3; i += 1) {
      const puff = scene.add.circle(enemy.x + (i - 1) * 10, enemy.y + 10, 5, 0xd8d0c0, 0.7).setDepth(4.5)
      scene.tweens.add({
        targets: puff,
        y: puff.y - 16,
        alpha: 0,
        scale: 1.6,
        duration: 360,
        onComplete: () => puff.destroy(),
      })
    }
  }
  enemy.setData("digT", timer)
  if (dug) {
    enemy.setVelocityX(0)
  }
  return dug
}

export function critterTextureKey(id: string): string {
  return `story_critter_${id}`
}

export function getEnemyKit(id: string): EnemyKit {
  return KITS[id] ?? KITS.hedgehog!
}

function enemyRow(
  id: string,
): { safeFromAbove?: boolean; contactDamage?: number; senseRange?: number } | undefined {
  return (
    enemiesData.enemies as {
      id: string
      safeFromAbove?: boolean
      contactDamage?: number
      senseRange?: number
    }[]
  ).find((entry) => entry.id === id)
}

function enemySafeFromAbove(id: string): boolean {
  return enemyRow(id)?.safeFromAbove === true
}

function enemyContactDamage(id: string): number {
  const value = enemyRow(id)?.contactDamage
  return typeof value === "number" ? value : 1
}

function enemySenseRange(id: string, fallback = 240): number {
  const value = enemyRow(id)?.senseRange
  return typeof value === "number" && value > 0 ? value : fallback
}

export function bindCarpToWater(
  sprite: Phaser.Physics.Arcade.Sprite,
  hazards: AssembledHazard[],
  platforms?: Phaser.Physics.Arcade.StaticGroup,
): void {
  const waters = hazards
    .filter((h) => h.kind === "water")
    .map((h) => ({
      left: h.worldX,
      right: h.worldX + h.w,
      top: h.worldY,
      bottom: h.worldY + h.h,
    }))
  const best = findNearestWater(sprite.x, sprite.y, waters)
  if (!best) {
    return
  }
  const solids = platforms ? extractSolids(platforms) : []
  const body = sprite.body as Phaser.Physics.Arcade.Body | null
  const bw = body?.width || sprite.displayWidth
  const bh = body?.height || sprite.displayHeight
  const safe = computeWaterBounds(best, bw, bh, solids)

  sprite.setData("waterLeft", best.left)
  sprite.setData("waterRight", best.right)
  sprite.setData("waterTop", best.top)
  sprite.setData("waterBottom", best.bottom)
  sprite.setData("swimMinX", safe.minX)
  sprite.setData("swimMaxX", safe.maxX)
  sprite.setData("homeY", safe.homeY)
  sprite.setPosition(clamp(sprite.x, safe.minX, safe.maxX), safe.homeY)
  body?.updateFromGameObject()
}

export function bindSquirrelToTrunk(
  sprite: Phaser.Physics.Arcade.Sprite,
  platforms: Phaser.Physics.Arcade.StaticGroup,
  decor: { kind: string; x: number; y: number; w: number; h: number }[],
): void {
  const halfW = Math.max(12, sprite.displayWidth * 0.5)
  const halfH = Math.max(12, sprite.displayHeight * 0.5)
  type Trunk = { cx: number; top: number; bottom: number; side: number }
  const trunks: Trunk[] = []
  for (const obj of platforms.getChildren()) {
    const go = obj as Phaser.GameObjects.GameObject & {
      getData?: (key: string) => unknown
      body?: Phaser.Physics.Arcade.StaticBody | null
    }
    if (go.getData?.("rectKind") !== "wall") {
      continue
    }
    const body = go.body
    if (!body) {
      continue
    }
    const cx = (body.left + body.right) * 0.5
    const side = sprite.x >= cx ? body.right + halfW + 2 : body.left - halfW - 2
    trunks.push({ cx, top: body.top, bottom: body.bottom, side })
  }
  for (const piece of decor) {
    if (piece.kind !== "vine" && piece.kind !== "hedge" && piece.kind !== "column") {
      continue
    }
    const cx = piece.x + piece.w * 0.5
    const side = sprite.x >= cx ? piece.x + piece.w + halfW + 2 : piece.x - halfW - 2
    trunks.push({ cx, top: piece.y, bottom: piece.y + piece.h, side })
  }
  if (!trunks.length) {
    return
  }
  let best = trunks[0]!
  let bestDist = Number.POSITIVE_INFINITY
  for (const trunk of trunks) {
    const dist = Math.hypot(sprite.x - trunk.cx, sprite.y - (trunk.top + trunk.bottom) * 0.5)
    if (dist < bestDist) {
      best = trunk
      bestDist = dist
    }
  }
  const solids = extractSolids(platforms)
  let top = best.top + halfH + 2
  let bottom = Math.max(top + 24, best.bottom - halfH - 2)
  // Clip climb range against any solid platforms intersecting the climb column
  const colLeft = best.side - halfW
  const colRight = best.side + halfW
  for (const s of solids) {
    if (s.right <= colLeft + 1 || s.left >= colRight - 1) {
      continue
    }
    const mid = (top + bottom) * 0.5
    if (s.bottom <= mid && s.bottom + halfH + 2 > top) {
      top = Math.min(bottom - 16, s.bottom + halfH + 2)
    } else if (s.top >= mid && s.top - halfH - 2 < bottom) {
      bottom = Math.max(top + 16, s.top - halfH - 2)
    }
  }

  const startY = clamp(sprite.y, top, bottom)
  const cleared = resolveSolidOverlap(best.side, startY, halfW * 2, halfH * 2, solids, {
    bounds: worldLimits(sprite.scene),
  })
  const body = sprite.body as Phaser.Physics.Arcade.Body
  body.setAllowGravity(false)
  body.setGravity(0, 0)
  sprite.setData("fly", true)
  sprite.setData("climbX", cleared.x)
  sprite.setData("climbTop", Math.min(top, cleared.y))
  sprite.setData("climbBottom", Math.max(bottom, cleared.y))
  sprite.setData("climbDir", -1)
  sprite.setPosition(cleared.x, cleared.y)
  body.updateFromGameObject()
}

function tickFrog(
  scene: Phaser.Scene,
  enemy: Phaser.Physics.Arcade.Sprite,
  projectiles: Phaser.Physics.Arcade.Group,
  solids: readonly SolidRect[],
  target: { x: number; y: number },
  dt: number,
): void {
  const body = enemy.body as Phaser.Physics.Arcade.Body
  const onFloor = body.blocked.down || body.touching.down
  const span = refreshGroundedSpan(enemy, solids)
  let phase = String(enemy.getData("phase") || "sit")
  let timer = Number(enemy.getData("timer") || 0) - dt
  const dx = target.x - enemy.x
  const dy = target.y - enemy.y
  const dist = Math.hypot(dx, dy)

  if (phase === "sit") {
    enemy.setVelocityX(0)
    if (onFloor && dist > 42 && dist < 168 && Math.abs(dy) < 90) {
      phase = "lick"
      timer = 0.2
      enemy.setFlipX(dx < 0)
    } else if (onFloor && timer <= 0) {
      const gravity = Math.max(200, scene.physics.world.gravity.y || 1200)
      const hopVx = 150
      const hopVy = 260
      const hopDist = (hopVx * 2 * hopVy) / gravity
      const maxRise = (hopVy * hopVy) / (2 * gravity)
      const curDir = Number(enemy.getData("dir") || 1) >= 0 ? 1 : -1
      const canCur = canFrogHopInDir(enemy.x, body.bottom, curDir, hopDist, maxRise, body.width, body.height, solids)
      const canOpp = canFrogHopInDir(enemy.x, body.bottom, -curDir, hopDist, maxRise, body.width, body.height, solids)
      const chosenDir = canCur ? curDir : canOpp ? -curDir : 0
      if (chosenDir !== 0) {
        enemy.setData("dir", chosenDir)
        enemy.setVelocity(chosenDir * hopVx, -hopVy)
        enemy.setFlipX(chosenDir < 0)
        phase = "hop"
        timer = 0.55
      } else {
        timer = 0.5
      }
    }
  } else if (phase === "hop") {
    if (body.blocked.left || body.blocked.right) {
      enemy.setVelocityX(0)
    }
    if (onFloor && timer < 0.35) {
      phase = "sit"
      timer = 0.35 + Math.random() * 0.45
      enemy.setVelocityX(0)
    }
  } else {
    enemy.setVelocityX(0)
    if (timer <= 0) {
      if (dist > 42 && dist < 168) {
        const ang = Math.atan2(dy * 0.15, dx)
        fireRadialShot(scene, projectiles, enemy.x, enemy.y - 4, ang, 460, "story_frost", 34, 8, {
          tint: 0xe85878,
          lifeMs: 220,
        })
      }
      phase = "sit"
      timer = 1.15
    }
  }
  enforceGroundedSafetyNet(enemy, solids, span)
  enemy.setData("phase", phase)
  enemy.setData("timer", timer)
}

function tickSquirrelClimb(enemy: Phaser.Physics.Arcade.Sprite, speed: number): void {
  const body = enemy.body as Phaser.Physics.Arcade.Body
  body.setAllowGravity(false)
  body.setGravity(0, 0)
  let dir = Number(enemy.getData("climbDir") || -1)
  const top = Number(enemy.getData("climbTop"))
  const bottom = Number(enemy.getData("climbBottom"))
  const x = Number(enemy.getData("climbX"))
  if (Math.abs(enemy.x - x) > 0.5) {
    setSpriteXPreservingBodyY(enemy, x)
  }
  if (enemy.y <= top || body.blocked.up) {
    dir = 1
    if (enemy.y < top) {
      setSpriteYPreservingBodyX(enemy, top)
    }
  } else if (enemy.y >= bottom || body.blocked.down) {
    dir = -1
    if (enemy.y > bottom) {
      setSpriteYPreservingBodyX(enemy, bottom)
    }
  }
  enemy.setVelocity(0, dir * Math.max(36, speed))
  enemy.setData("climbDir", dir)
}

export function bindHeronToWater(
  sprite: Phaser.Physics.Arcade.Sprite,
  hazards: AssembledHazard[],
): void {
  const waters = hazards
    .filter((h) => h.kind === "water")
    .map((h) => ({
      left: h.worldX,
      right: h.worldX + h.w,
      top: h.worldY,
      bottom: h.worldY + h.h,
    }))
  const best = findNearestWater(sprite.x, sprite.y, waters)
  if (!best) {
    sprite.setData("loopX", sprite.x)
    sprite.setData("loopY", sprite.y - 40)
    sprite.setData("loopRx", 90)
    return
  }
  sprite.setData("loopX", (best.left + best.right) * 0.5)
  sprite.setData("loopY", best.top - 78)
  sprite.setData("loopRx", Math.max(90, (best.right - best.left) * 0.28))
  sprite.setData("waterTop", best.top)
  sprite.setData("waterLeft", best.left)
  sprite.setData("waterRight", best.right)
}

export function bindMothToLantern(
  sprite: Phaser.Physics.Arcade.Sprite,
  decor: AssembledDecor[],
): void {
  let best: AssembledDecor | null = null
  let bestDist = Number.POSITIVE_INFINITY
  for (const piece of decor) {
    if (piece.kind !== "lantern") {
      continue
    }
    const cx = piece.x + piece.w * 0.5
    const cy = piece.y + piece.h * 0.5
    const dist = Math.hypot(sprite.x - cx, sprite.y - cy)
    if (dist < bestDist) {
      best = piece
      bestDist = dist
    }
  }
  if (!best) {
    return
  }
  sprite.setData("lightX", best.x + best.w * 0.5)
  sprite.setData("lightY", best.y + best.h * 0.5)
}

export function listEnemyKits(): { id: string; kit: EnemyKit }[] {
  return Object.entries(KITS).map(([id, kit]) => ({ id, kit }))
}

export function freezeEnemyForEditor(sprite: Phaser.Physics.Arcade.Sprite): void {
  const body = sprite.body as Phaser.Physics.Arcade.Body | null
  if (!body) {
    return
  }
  body.setAllowGravity(false)
  body.setGravity(0, 0)
  body.setVelocity(0, 0)
  body.setImmovable(true)
}

export function constrainCreatureToWorld(
  scene: Phaser.Scene,
  sprite: Phaser.Physics.Arcade.Sprite,
  platforms: Phaser.Physics.Arcade.StaticGroup,
): void {
  const body = sprite.body as Phaser.Physics.Arcade.Body | null
  if (!body) {
    return
  }
  body.updateFromGameObject()
  sprite.setCollideWorldBounds(true)
  body.setMaxVelocity(560, 720)
  if (!sprite.getData("worldConstraint")) {
    scene.physics.add.collider(sprite, platforms)
    sprite.setData("worldConstraint", true)
  }

  const solids = extractSolids(platforms)
  const bounds = worldLimits(scene)
  const bw = body.width || sprite.displayWidth
  const bh = body.height || sprite.displayHeight
  const fly = sprite.getData("fly") === true
  const perch = sprite.getData("perch") === true

  if (fly) {
    body.setAllowGravity(false)
    body.setGravity(0, 0)
    body.setVelocity(0, 0)
    const arch = String(sprite.getData("archetype") || "")
    // Water patrol sprites are seated cleanly by bindCarpToWater.
    if (arch !== "water_patrol") {
      const clear = resolveSolidOverlap(sprite.x, sprite.y, bw, bh, solids, { bounds })
      if (clear.moved) {
        sprite.setPosition(clear.x, clear.y)
        body.updateFromGameObject()
        if (Number.isFinite(Number(sprite.getData("homeX")))) {
          sprite.setData("homeX", clear.x)
          sprite.setData("homeY", clear.y)
        }
        if (Number.isFinite(Number(sprite.getData("hoverX")))) {
          sprite.setData("hoverX", clear.x)
          sprite.setData("hoverY", clear.y)
        }
      }
    }
    return
  }

  if (perch) {
    body.setAllowGravity(false)
    body.setGravity(0, 0)
    body.setImmovable(true)
    body.setVelocity(0, 0)
    const pad = findNearestWalkablePad(sprite.x, sprite.y, solids)
    if (pad) {
      const halfH = Math.max(8, bh * 0.5)
      sprite.setY(pad.top - halfH)
      const inset = Math.min(8, (pad.right - pad.left) * 0.5)
      sprite.setX(clamp(sprite.x, pad.left + inset, pad.right - inset))
      // Clear any adjacent wall/solid horizontally without unseating from the pad top
      const clear = resolveSolidOverlap(sprite.x, sprite.y, bw, bh, solids, {
        axis: "x",
        bounds,
      })
      if (clear.moved) {
        sprite.setX(clear.x)
      }
      body.updateFromGameObject()
    }
    return
  }

  body.setAllowGravity(true)
  const floor = findFloorForSpawn(sprite.x, sprite.y, bh, solids)
  if (floor) {
    const halfH = Math.max(8, bh * 0.5)
    const halfW = Math.max(8, bw * 0.5)
    sprite.setY(floor.top - halfH)
    const span = computeWalkableSpan(sprite.x, floor.top, bw, bh, solids)
    if (span) {
      sprite.setX(clamp(sprite.x, span.left, span.right))
      sprite.setData("spanLeft", span.left)
      sprite.setData("spanRight", span.right)
      sprite.setData("safeFloorY", span.floorY)
    } else {
      sprite.setX(clamp(sprite.x, floor.left + halfW, floor.right - halfW))
      sprite.setData("safeFloorY", floor.top)
    }
    const clearX = resolveSolidOverlap(sprite.x, sprite.y, bw, bh, solids, {
      axis: "x",
      bounds,
    })
    if (clearX.moved) {
      sprite.setX(clearX.x)
    }
    sprite.setData("safeX", sprite.x)
    sprite.setData("safeY", sprite.y)
    sprite.setData("homeX", sprite.x)
    sprite.setData("homeY", sprite.y)
    body.updateFromGameObject()
  }
  body.setVelocity(0, 0)
}

export function spawnEnemy(
  scene: Phaser.Scene,
  id: string,
  x: number,
  y: number,
  platforms: Phaser.Physics.Arcade.StaticGroup,
  enemies: Phaser.Physics.Arcade.Group,
  opts?: { pin?: boolean },
): Phaser.Physics.Arcade.Sprite {
  const kit = getEnemyKit(id)
  const sprite = scene.physics.add.sprite(x, y, kit.texture)
  sprite.setData("id", id)
  sprite.setDisplaySize(kit.w, kit.h)
  sprite.setData("archetype", kit.archetype)
  sprite.setData("speed", kit.speed)
  sprite.setData("fly", kit.fly === true)
  sprite.setData("perch", kit.perch === true)
  sprite.setData("safeFromAbove", enemySafeFromAbove(id))
  sprite.setData("contactDamage", enemyContactDamage(id))
  if (kit.archetype === "fisher") {
    sprite.setData("phase", "hover")
    sprite.setData("hoverX", x)
    sprite.setData("hoverY", 480)
    sprite.setData("homeX", x)
    sprite.setData("homeY", y)
    sprite.setData("contactDamage", 0)
    sprite.setPosition(x, 480)
  }
  if (kit.archetype === "patrol") {
    sprite.setData("dir", 1)
  }
  if (kit.archetype === "chaser") {
    sprite.setData("dir", 1)
    sprite.setData("homeX", x)
    sprite.setData("homeY", y)
  }
  if (kit.archetype === "reach") {
    sprite.setData("phase", "idle")
    sprite.setData("timer", 0.5 + Math.random() * 0.6)
    sprite.setData("facing", 1)
  }
  if (kit.archetype === "water_patrol") {
    sprite.setData("dir", 1)
    sprite.setData("phase", "hover")
    sprite.setData("timer", 0.8 + Math.random() * 0.6)
    sprite.setData("homeX", x)
    sprite.setData("homeY", y)
  }
  if (kit.archetype === "ranged_lob") {
    sprite.setData("cooldown", id === "ice_spit" || id === "pestle_sentry" ? 0.4 : 0)
  }
  if (id === "frost_wisp") {
    sprite.setData("cooldown", 0.5 + Math.random() * 0.8)
  }
  if (id === "star_wisp") {
    sprite.setData("pulseCd", 0.35 + Math.random() * 0.5)
  }
  if (kit.archetype === "blocker") {
    sprite.setData("stun", 0)
    sprite.setData("charging", 0)
  }
  if (id === "boar") {
    sprite.setData("phase", "idle")
    sprite.setData("contactDamage", 0)
    sprite.setData("homeX", x)
    sprite.setData("homeY", y)
  }
  if (kit.archetype === "swarm" || kit.archetype === "diver") {
    sprite.setData("homeX", x)
    sprite.setData("homeY", y)
    sprite.setData("hoverT", Math.random() * Math.PI * 2)
  }
  if (kit.archetype === "diver") {
    sprite.setData("phase", "hover")
    sprite.setData("timer", 0.8 + Math.random() * 0.8)
  }
  if (id === "lantern_moth") {
    sprite.setData("dashThrough", true)
  }
  if (id === "frost_hare") {
    sprite.setData("hop", 0.2 + Math.random() * 0.3)
  }
  if (id === "frog") {
    sprite.setData("phase", "sit")
    sprite.setData("timer", 0.3 + Math.random() * 0.4)
    sprite.setData("dir", 1)
  }
  enemies.add(sprite)
  if (opts?.pin) {
    freezeEnemyForEditor(sprite)
  } else {
    constrainCreatureToWorld(scene, sprite, platforms)
    prepareFieldCreature(sprite)
  }
  return sprite
}

export function patrolHasFloorAhead(
  enemy: Phaser.Physics.Arcade.Sprite,
  dir: number,
  platforms: Phaser.Physics.Arcade.StaticGroup,
): boolean {
  const body = enemy.body as Phaser.Physics.Arcade.Body
  const solids = extractSolids(platforms)
  const span = computeWalkableSpan(enemy.x, body.bottom, body.width, body.height, solids)
  if (!span) {
    return false
  }
  return dir < 0 ? enemy.x > span.left + 2 : enemy.x < span.right - 2
}

function refreshGroundedSpan(
  enemy: Phaser.Physics.Arcade.Sprite,
  solids: readonly SolidRect[],
): WalkableSpan | null {
  const body = enemy.body as Phaser.Physics.Arcade.Body
  const onFloor = body.blocked.down || body.touching.down
  if (onFloor) {
    const span = computeWalkableSpan(enemy.x, body.bottom, body.width, body.height, solids)
    if (span) {
      enemy.setData("spanLeft", span.left)
      enemy.setData("spanRight", span.right)
      enemy.setData("safeFloorY", span.floorY)
      enemy.setData("safeX", clamp(enemy.x, span.left, span.right))
      enemy.setData("safeY", enemy.y)
      return span
    }
  }
  const left = Number(enemy.getData("spanLeft"))
  const right = Number(enemy.getData("spanRight"))
  const floorY = Number(enemy.getData("safeFloorY"))
  if (Number.isFinite(left) && Number.isFinite(right) && Number.isFinite(floorY)) {
    return { left, right, floorY }
  }
  return null
}

function enforceGroundedSafetyNet(
  enemy: Phaser.Physics.Arcade.Sprite,
  solids: readonly SolidRect[],
  span: WalkableSpan | null,
): void {
  const body = enemy.body as Phaser.Physics.Arcade.Body
  const onFloor = body.blocked.down || body.touching.down
  if (onFloor) {
    return
  }
  const safeX = Number(enemy.getData("safeX"))
  const safeY = Number(enemy.getData("safeY"))
  const safeFloorY = Number(enemy.getData("safeFloorY"))
  if (!Number.isFinite(safeX) || !Number.isFinite(safeY) || !Number.isFinite(safeFloorY)) {
    return
  }
  // Keep airborne roamers inside their takeoff span horizontally so hops/hitches never drift into pits.
  if (span) {
    if (enemy.x < span.left) {
      setSpriteXPreservingBodyY(enemy, span.left)
      if (body.velocity.x < 0) {
        enemy.setVelocityX(0)
      }
    } else if (enemy.x > span.right) {
      setSpriteXPreservingBodyY(enemy, span.right)
      if (body.velocity.x > 0) {
        enemy.setVelocityX(0)
      }
    }
  }
  // If a grounded creature somehow drops below its floor (e.g. a breakable pad shattered under it),
  // restore it cleanly to its last grounded spot instead of falling out of the world or pulling up.
  if (enemy.y > safeY + 48 || enemy.y > 1060) {
    const floorBelow = findFloorForSpawn(enemy.x, enemy.y, body.height, solids)
    if (!floorBelow || enemy.y > 1060) {
      enemy.setPosition(safeX, safeY)
      enemy.setVelocity(0, 0)
      body.updateFromGameObject()
    }
  }
}

export function updateEnemies(
  scene: Phaser.Scene,
  enemies: Phaser.Physics.Arcade.Group,
  projectiles: Phaser.Physics.Arcade.Group,
  platforms: Phaser.Physics.Arcade.StaticGroup,
  target: Phaser.Physics.Arcade.Sprite,
  dt: number,
): void {
  const solids = extractSolids(platforms)
  const bounds = worldLimits(scene)

  enemies.getChildren().forEach((obj) => {
    const enemy = obj as Phaser.Physics.Arcade.Sprite
    if (!enemy.active || !enemy.body) {
      return
    }
    const arch = enemy.getData("archetype") as string
    if (
      arch === "han_boss" ||
      arch === "heron_boss" ||
      arch === "crane_boss" ||
      arch === "heron_done" ||
      arch === "gale" ||
      arch === "reach_poke"
    ) {
      return
    }
    const field = enemy.getData("field")
    if (field) {
      const span = field.kind === "ford_crab" ? refreshGroundedSpan(enemy, solids) : null
      tickFieldCreature(enemy, field, target, projectiles, solids, bounds, span, dt)
      if (span) enforceGroundedSafetyNet(enemy, solids, span)
      return
    }
    const speed = Number(enemy.getData("speed") || 40)
    if (arch === "patrol") {
      let dir = Number(enemy.getData("dir") || 1) >= 0 ? 1 : -1
      const body = enemy.body as Phaser.Physics.Arcade.Body
      const onFloor = body.blocked.down || body.touching.down
      const id = String(enemy.getData("id") || "")
      if (id === "frog") {
        tickFrog(scene, enemy, projectiles, solids, target, dt)
        return
      }
      if (id === "crater_crab" && tickCrabDig(scene, enemy, dt)) {
        return
      }
      const span = refreshGroundedSpan(enemy, solids)
      const chaseTarget =
        id === "frost_hare" && Math.hypot(target.x - enemy.x, target.y - enemy.y) < 220
      if (chaseTarget) {
        const dx = target.x - enemy.x
        if (Math.abs(dx) <= 8) {
          enemy.setVelocityX(0)
        } else {
          dir = dx >= 0 ? 1 : -1
          enemy.setData("dir", dir)
          const atEdge =
            span !== null &&
            ((dir < 0 && (enemy.x <= span.left + 1 || enemy.x + dir * speed * dt <= span.left || body.blocked.left)) ||
              (dir > 0 && (enemy.x >= span.right - 1 || enemy.x + dir * speed * dt >= span.right || body.blocked.right)))
          if (atEdge && span) {
            setSpriteXPreservingBodyY(enemy, clamp(enemy.x, span.left, span.right))
            enemy.setVelocityX(0)
          } else {
            enemy.setVelocityX(dir * speed)
          }
        }
      } else if (span && span.right - span.left < 2) {
        setSpriteXPreservingBodyY(enemy, span.left)
        enemy.setVelocityX(0)
      } else {
        const nextX = enemy.x + dir * speed * dt
        if (dir < 0 && (body.blocked.left || (span && nextX <= span.left))) {
          if (span && enemy.x < span.left) {
            setSpriteXPreservingBodyY(enemy, span.left)
          }
          dir = 1
        } else if (dir > 0 && (body.blocked.right || (span && nextX >= span.right))) {
          if (span && enemy.x > span.right) {
            setSpriteXPreservingBodyY(enemy, span.right)
          }
          dir = -1
        }
        enemy.setData("dir", dir)
        enemy.setVelocityX(dir * speed)
      }
      if (id === "frost_hare") {
        let hop = Number(enemy.getData("hop") || 0) - dt
        if (onFloor && hop <= 0) {
          if (hasVerticalHeadroom(enemy.x, body.top, body.width, 64, solids)) {
            enemy.setVelocityY(-220)
          }
          hop = 0.55 + Math.random() * 0.25
        }
        enemy.setData("hop", hop)
      }
      enforceGroundedSafetyNet(enemy, solids, span)
    } else if (arch === "chaser" || arch === "foxhu") {
      if (arch === "foxhu") {
        enemy.setVelocityX(speed)
        return
      }
      const body = enemy.body as Phaser.Physics.Arcade.Body
      const id = String(enemy.getData("id") || "fox")
      const span = refreshGroundedSpan(enemy, solids)
      const dx = target.x - enemy.x
      const dy = target.y - enemy.y
      const sense = enemySenseRange(id, 240)
      const chasing = Math.abs(dx) <= sense && Math.abs(dy) <= 220

      if (chasing) {
        if (Math.abs(dx) <= 8) {
          enemy.setVelocityX(0)
        } else {
          const dir = dx >= 0 ? 1 : -1
          enemy.setFlipX(dir < 0)
          const nextX = enemy.x + dir * speed * dt
          const blockedAtEdge =
            (dir < 0 && (body.blocked.left || (span !== null && (enemy.x <= span.left + 1 || nextX <= span.left)))) ||
            (dir > 0 && (body.blocked.right || (span !== null && (enemy.x >= span.right - 1 || nextX >= span.right))))
          if (blockedAtEdge) {
            if (span) {
              setSpriteXPreservingBodyY(enemy, clamp(enemy.x, span.left, span.right))
            }
            enemy.setVelocityX(0)
          } else {
            enemy.setVelocityX(dir * speed)
          }
        }
      } else {
        // Patrol calmly near home when Mei is out of sense range instead of running across the map into a pit edge.
        let dir = Number(enemy.getData("dir") || 1) >= 0 ? 1 : -1
        const patrolSpeed = speed * 0.5
        const homeX = Number(enemy.getData("homeX") ?? enemy.x)
        const minX = span ? Math.max(span.left, homeX - 180) : homeX - 180
        const maxX = span ? Math.min(span.right, homeX + 180) : homeX + 180
        if (maxX - minX < 4) {
          if (span) {
            setSpriteXPreservingBodyY(enemy, clamp(enemy.x, span.left, span.right))
          }
          enemy.setVelocityX(0)
        } else {
          const nextX = enemy.x + dir * patrolSpeed * dt
          if (dir < 0 && (body.blocked.left || nextX <= minX)) {
            if (enemy.x < minX) {
              setSpriteXPreservingBodyY(enemy, minX)
            }
            dir = 1
          } else if (dir > 0 && (body.blocked.right || nextX >= maxX)) {
            if (enemy.x > maxX) {
              setSpriteXPreservingBodyY(enemy, maxX)
            }
            dir = -1
          }
          enemy.setData("dir", dir)
          enemy.setFlipX(dir < 0)
          enemy.setVelocityX(dir * patrolSpeed)
        }
      }
      enforceGroundedSafetyNet(enemy, solids, span)
    } else if (arch === "ranged_lob") {
      let cd = Number(enemy.getData("cooldown") || 0) - dt
      const id = String(enemy.getData("id") || "")
      const dx = target.x - enemy.x
      const dy = target.y - enemy.y
      if (id === "copper_sentry") {
        const dist = Math.hypot(dx, dy)
        if (cd <= 0 && dist < 520 && dist > 12) {
          const nx = dx / dist
          const ny = dy / dist
          const shot = scene.add.image(enemy.x + nx * 22, enemy.y + ny * 16 - 8, "story_bunny")
          shot.setDisplaySize(14, 14)
          shot.setTint(0x6a4a32)
          shot.setData("passPlatforms", true)
          projectiles.add(shot)
          const body = shot.body as Phaser.Physics.Arcade.Body
          body.setAllowGravity(true)
          const vx = nx * 210
          const vy = ny > 0.2 ? -50 + ny * 110 : ny * 170 - 100
          body.setVelocity(vx, vy)
          scene.time.delayedCall(2400, () => {
            if (shot.active) {
              shot.destroy()
            }
          })
          cd = 1.55
        }
        enemy.setData("cooldown", cd)
        enemy.setVelocityX(0)
        if (enemy.getData("perch") === true) {
          const perchBody = enemy.body as Phaser.Physics.Arcade.Body
          perchBody.setAllowGravity(false)
          enemy.setVelocityY(0)
        }
        return
      }
      const radial = id === "ice_spit" || id === "pestle_sentry"
      const reach = radial ? Math.hypot(dx, dy) : Math.abs(dx)
      if (cd <= 0 && reach < 420) {
        if (radial) {
          const ang = Math.atan2(dy, dx)
          fireRadialShot(scene, projectiles, enemy.x, enemy.y, ang, 220, "story_frost", 28, 12, {
            tint: id === "pestle_sentry" ? 0x8a8e92 : undefined,
            lifeMs: 2000,
          })
        } else {
          const shot = scene.add.image(enemy.x, enemy.y, "story_bunny")
          shot.setDisplaySize(14, 14)
          shot.setTint(0x4a3a2a)
          projectiles.add(shot)
          const n = Math.hypot(dx, dy) || 1
          const body = shot.body as Phaser.Physics.Arcade.Body
          body.setAllowGravity(true)
          body.setVelocity((dx / n) * 220, (dy / n) * 180 - 80)
          scene.time.delayedCall(2000, () => {
            if (shot.active) {
              shot.destroy()
            }
          })
        }
        cd = radial ? 1.7 : 1.8
      }
      enemy.setData("cooldown", cd)
      if (id === "squirrel" && Number.isFinite(Number(enemy.getData("climbTop")))) {
        tickSquirrelClimb(enemy, speed)
        return
      }
      enemy.setVelocityX(0)
      if (enemy.getData("perch") === true) {
        const body = enemy.body as Phaser.Physics.Arcade.Body
        body.setAllowGravity(false)
        enemy.setVelocityY(0)
      }
    } else if (arch === "reach") {
      enemy.setVelocityX(0)
      let phase = String(enemy.getData("phase") || "idle")
      let timer = Number(enemy.getData("timer") || 0) - dt
      if (phase === "idle") {
        if (timer <= 0 && Math.abs(target.x - enemy.x) < 280) {
          const facing = target.x >= enemy.x ? 1 : -1
          phase = "coil"
          timer = 0.45
          enemy.setFlipX(facing < 0)
          enemy.setData("facing", facing)
          enemy.setTint(0xc8b090)
        }
      } else if (phase === "coil") {
        if (timer <= 0) {
          phase = "strike"
          timer = 0.35
          enemy.clearTint()
          const id = String(enemy.getData("id") || "")
          const cat = id === "cat"
          const dir = Number(enemy.getData("facing") || 1)
          const poke = scene.physics.add.image(
            enemy.x + dir * (cat ? 28 : 40),
            enemy.y + (cat ? 4 : -6),
            "story_frost",
          )
          poke.setDisplaySize(cat ? 28 : 42, cat ? 14 : 10)
          poke.setTint(cat ? 0xe8c4a0 : 0xf4e8d0)
          poke.setData("archetype", "reach_poke")
          poke.setData("safeFromAbove", false)
          const pokeBody = poke.body as Phaser.Physics.Arcade.Body
          pokeBody.setAllowGravity(false)
          pokeBody.setGravity(0, 0)
          enemies.add(poke)
          enemy.setData("poke", poke)
        }
      } else if (phase === "strike") {
        const poke = enemy.getData("poke") as Phaser.Physics.Arcade.Image | undefined
        const dir = Number(enemy.getData("facing") || 1)
        const cat = String(enemy.getData("id") || "") === "cat"
        poke?.setPosition(enemy.x + dir * (cat ? 28 : 40), enemy.y + (cat ? 4 : -6))
        if (timer <= 0) {
          phase = "recover"
          timer = 1.6
          poke?.destroy()
          enemy.setData("poke", null)
        }
      } else if (timer <= 0) {
        phase = "idle"
        timer = 1.2 + Math.random() * 0.8
      }
      enemy.setData("phase", phase)
      enemy.setData("timer", timer)
    } else if (arch === "water_patrol") {
      const body = enemy.body as Phaser.Physics.Arcade.Body
      const halfW = Math.ceil(body.width * 0.5)
      const halfH = Math.ceil(body.height * 0.5)
      const rawLeft = Number(enemy.getData("waterLeft") ?? enemy.x - 80)
      const rawRight = Number(enemy.getData("waterRight") ?? enemy.x + 80)
      const minX = Number(enemy.getData("swimMinX") ?? rawLeft + halfW + 4)
      const maxX = Number(enemy.getData("swimMaxX") ?? rawRight - halfW - 4)
      const top = Number(enemy.getData("waterTop") ?? enemy.y)
      const bottom = Number(enemy.getData("waterBottom") ?? top + 120)
      const homeY = Number(enemy.getData("homeY") ?? top + 20)
      const maxY = Math.max(homeY, bottom - halfH - 2)
      let phase = String(enemy.getData("phase") || "hover")
      let timer = Number(enemy.getData("timer") || 0) - dt
      let dir = Number(enemy.getData("dir") || 1) >= 0 ? 1 : -1

      const nextX = enemy.x + dir * speed * dt
      if (dir < 0 && (enemy.x <= minX + 2 || nextX <= minX || body.blocked.left)) {
        dir = 1
      } else if (dir > 0 && (enemy.x >= maxX - 2 || nextX >= maxX || body.blocked.right)) {
        dir = -1
      }
      enemy.setData("dir", dir)

      if (phase === "hover") {
        enemy.setVelocityX(minX >= maxX ? 0 : dir * speed)
        enemy.setVelocityY(clamp((homeY - enemy.y) * 4, -260, 260))
        if (timer <= 0) {
          const leaper = String(enemy.getData("id") || "") === "silver_carp"
          const needClearance = leaper ? 270 : 110
          if (hasVerticalHeadroom(enemy.x, body.top, body.width + 12, needClearance, solids)) {
            phase = "breach"
            // Silver carp leap high out of still silver (鯉魚跳龍門), river carp barely break the surface.
            timer = leaper ? 0.6 : 0.42
            enemy.setVelocity(0, leaper ? -420 : -220)
          } else {
            timer = 0.35
          }
        }
      } else if (phase === "breach") {
        enemy.setVelocityX(0)
        if (
          timer <= 0 ||
          body.blocked.up ||
          body.blocked.left ||
          body.blocked.right ||
          enemy.y <= bounds.top + halfH + 8
        ) {
          phase = "return"
          timer = 1.2
        }
      } else {
        const vy = clamp((homeY - enemy.y) * 5, -420, 420)
        enemy.setVelocityY(vy)
        enemy.setVelocityX(body.blocked.down ? dir * speed : 0)
        if (Math.abs(enemy.y - homeY) < 8 || (timer <= 0 && !body.blocked.down)) {
          phase = "hover"
          timer = 1.1 + Math.random() * 0.7
          setSpriteYPreservingBodyX(enemy, homeY)
          enemy.setVelocityY(0)
        }
      }
      if (enemy.x < minX) {
        setSpriteXPreservingBodyY(enemy, minX)
      } else if (enemy.x > maxX) {
        setSpriteXPreservingBodyY(enemy, maxX)
      }
      if (enemy.y > maxY) {
        setSpriteYPreservingBodyX(enemy, maxY)
        if (body.velocity.y > 0) {
          enemy.setVelocityY(0)
        }
      }
      enemy.setData("phase", phase)
      enemy.setData("timer", timer)
    } else if (arch === "blocker") {
      const id = String(enemy.getData("id") || "")
      const span = refreshGroundedSpan(enemy, solids)
      if (id === "boar") {
        tickBoarCharge(enemy, target, solids, span, dt)
        return
      }
      let stun = Number(enemy.getData("stun") || 0) - dt
      let charging = Number(enemy.getData("charging") || 0)
      const body = enemy.body as Phaser.Physics.Arcade.Body
      if (stun > 0) {
        enemy.setVelocityX(0)
        enemy.setData("stun", stun)
        enforceGroundedSafetyNet(enemy, solids, span)
        return
      }
      const dx = target.x - enemy.x
      const dy = Math.abs(target.y - enemy.y)
      if (charging === 0 && Math.abs(dx) < (id === "goat" ? 560 : 220) && dy < 180) {
        const want = Math.sign(dx) || 1
        const blockedAlready =
          span !== null &&
          ((want < 0 && enemy.x <= span.left + 2) || (want > 0 && enemy.x >= span.right - 2))
        if (!blockedAlready) {
          charging = want
          enemy.setData("charging", charging)
        } else {
          enemy.setFlipX(want < 0)
        }
      }
      if (charging !== 0) {
        if (id === "goat" && Math.abs(dx) > 10) {
          charging = Math.sign(dx) || charging
          enemy.setData("charging", charging)
        }
        const rush = id === "goat" ? speed + 90 : speed
        const nextX = enemy.x + charging * rush * dt
        const atEdge =
          (charging < 0 && (body.blocked.left || (span !== null && nextX <= span.left))) ||
          (charging > 0 && (body.blocked.right || (span !== null && nextX >= span.right)))
        if (atEdge) {
          if (span) {
            setSpriteXPreservingBodyY(enemy, clamp(enemy.x, span.left, span.right))
          }
          enemy.setData("charging", 0)
          enemy.setData("stun", 0.55)
          enemy.setVelocityX(0)
        } else {
          enemy.setVelocityX(charging * rush)
          enemy.setFlipX(charging < 0)
        }
      } else {
        enemy.setVelocityX(0)
      }
      enforceGroundedSafetyNet(enemy, solids, span)
    } else if (arch === "swarm") {
      const body = enemy.body as Phaser.Physics.Arcade.Body
      const hoverT = Number(enemy.getData("hoverT") || 0) + dt
      enemy.setData("hoverT", hoverT)
      const homeX = Number(enemy.getData("homeX") ?? enemy.x)
      const homeY = Number(enemy.getData("homeY") ?? enemy.y)
      let vx = Math.sin(hoverT) * speed + (homeX - enemy.x) * 0.25
      let vy = Math.cos(hoverT * 0.8) * (speed * 0.6) + (homeY - enemy.y) * 0.5
      if (Math.abs(enemy.x - homeX) > 90) {
        vx = Math.sign(homeX - enemy.x) * speed
      }
      if (body.blocked.left && vx < 0) {
        vx = 0
      } else if (body.blocked.right && vx > 0) {
        vx = 0
      }
      if (body.blocked.up && vy < 0) {
        vy = 0
      } else if (body.blocked.down && vy > 0) {
        vy = 0
      }
      enemy.setVelocity(vx, vy)
      const id = String(enemy.getData("id") || "")
      if (id === "frost_wisp") {
        tickFrostWispShot(scene, enemy, projectiles, target, dt)
      } else if (id === "star_wisp") {
        tickStarWispPulse(scene, enemy, projectiles, target, dt)
      }
    } else if (arch === "fisher") {
      tickHeronCircuit(enemy, target, bounds, dt)
    } else if (arch === "diver") {
      const body = enemy.body as Phaser.Physics.Arcade.Body
      let phase = String(enemy.getData("phase") || "hover")
      let timer = Number(enemy.getData("timer") || 0) - dt
      const homeX = Number(enemy.getData("homeX") ?? enemy.x)
      const homeY = Number(enemy.getData("homeY") ?? enemy.y)
      const hoverT = Number(enemy.getData("hoverT") || 0) + dt
      enemy.setData("hoverT", hoverT)
      if (phase === "hover") {
        const vx = Math.sin(hoverT) * 45 + (homeX - enemy.x) * 1.1
        const vy = Math.cos(hoverT) * 24 + (homeY - enemy.y) * 1.1
        enemy.setVelocity(vx, vy)
        if (timer <= 0 && Math.abs(target.x - enemy.x) < 420) {
          phase = "dive"
          const diverId = String(enemy.getData("id") || "")
          // Silver bats drop from the cave roof, so their swoop runs longer.
          timer = diverId === "lantern_moth" ? 0.55 : diverId === "silver_bat" ? 1.0 : 0.7
          const lightX = Number(enemy.getData("lightX"))
          const lightY = Number(enemy.getData("lightY"))
          const aimX = Number.isFinite(lightX) ? lightX : target.x
          const aimY = Number.isFinite(lightY) ? lightY : target.y
          const dx = aimX - enemy.x
          const dy = aimY - enemy.y
          const n = Math.hypot(dx, dy) || 1
          enemy.setVelocity((dx / n) * speed, (dy / n) * speed)
        }
      } else if (phase === "dive") {
        if (
          timer <= 0 ||
          body.blocked.up ||
          body.blocked.down ||
          body.blocked.left ||
          body.blocked.right
        ) {
          phase = "return"
          timer = 1.6
        }
      } else {
        const dx = homeX - enemy.x
        const dy = homeY - enemy.y
        const n = Math.hypot(dx, dy) || 1
        let vx = (dx / n) * 120
        let vy = (dy / n) * 120
        if ((body.blocked.left && vx < 0) || (body.blocked.right && vx > 0)) {
          vx = 0
          vy = dy >= 0 ? 120 : -120
        }
        if ((body.blocked.up && vy < 0) || (body.blocked.down && vy > 0)) {
          vy = 0
          vx = dx >= 0 ? 120 : -120
        }
        enemy.setVelocity(vx, vy)
        if (n < 24) {
          phase = "hover"
          timer = 0.9 + Math.random() * 0.7
          enemy.setPosition(homeX, homeY)
          body.updateFromGameObject()
        }
      }
      enemy.setData("phase", phase)
      enemy.setData("timer", timer)
    }
  })
}

function tickFrostWispShot(
  scene: Phaser.Scene,
  enemy: Phaser.Physics.Arcade.Sprite,
  projectiles: Phaser.Physics.Arcade.Group,
  target: { x: number; y: number },
  dt: number,
): void {
  let cd = Number(enemy.getData("cooldown") || 0) - dt
  const dx = target.x - enemy.x
  const dy = target.y - enemy.y
  const dist = Math.hypot(dx, dy)
  if (cd <= 0 && dist < 480) {
    const base = Math.atan2(dy, dx)
    const count = 3
    const spread = 0.5
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1) - 0.5
      fireRadialShot(scene, projectiles, enemy.x, enemy.y, base + t * spread, 280, "story_frost", 40, 10, {
        lifeMs: 2200,
      })
    }
    cd = 1.85 + Math.random() * 0.45
  }
  enemy.setData("cooldown", cd)
}

function tickStarWispPulse(
  scene: Phaser.Scene,
  enemy: Phaser.Physics.Arcade.Sprite,
  projectiles: Phaser.Physics.Arcade.Group,
  target: { x: number; y: number },
  dt: number,
): void {
  let cd = Number(enemy.getData("pulseCd") || 0) - dt
  const dist = Math.hypot(target.x - enemy.x, target.y - enemy.y)
  if (cd <= 0 && dist < 150) {
    emitStarPulse(scene, projectiles, enemy.x, enemy.y)
    enemy.setTint(0xffe8a0)
    scene.time.delayedCall(160, () => {
      if (enemy.active) {
        enemy.clearTint()
      }
    })
    cd = 1.55
  }
  enemy.setData("pulseCd", cd)
}

function emitStarPulse(
  scene: Phaser.Scene,
  projectiles: Phaser.Physics.Arcade.Group,
  ox: number,
  oy: number,
): void {
  const hitR = 124
  const hit = scene.add.circle(ox, oy, hitR, 0xfff4c8, 0.14)
  hit.setStrokeStyle(3, 0xffe08a, 0.92)
  hit.setDepth(7)
  scene.physics.add.existing(hit)
  const body = hit.body as Phaser.Physics.Arcade.Body
  body.setAllowGravity(false)
  body.setGravity(0, 0)
  body.setCircle(hitR)
  projectiles.add(hit)
  hit.setData("passPlatforms", true)
  scene.time.delayedCall(280, () => {
    if (hit.active) {
      hit.destroy()
    }
  })
  for (let i = 1; i <= 2; i += 1) {
    scene.time.delayedCall(i * 90, () => {
      if (!scene.sys.isActive()) {
        return
      }
      const ring = scene.add.circle(ox, oy, 42 + i * 34, 0xfff4c8, 0.08)
      ring.setStrokeStyle(2, 0xffe08a, 0.7)
      ring.setDepth(7)
      scene.tweens.add({
        targets: ring,
        scale: 1.4,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          ring.destroy()
        },
      })
    })
  }
}

function setBoarPose(enemy: Phaser.Physics.Arcade.Sprite, pose: "idle" | "rage" | "run"): void {
  const step = Math.floor(enemy.scene.time.now / 120) % 2 === 0
  const key =
    pose === "rage"
      ? "story_boar_rage"
      : pose === "run"
        ? step
          ? "story_boar_run"
          : "story_boar_step"
        : step
          ? "story_boar_step"
          : "story_boar"
  if (enemy.texture.key !== key && enemy.scene.textures.exists(key)) {
    enemy.setTexture(key)
  }
  // Keep display height constant (32px) so pose transitions never lift feet off the floor.
  if (pose === "rage") {
    enemy.setDisplaySize(56, 32)
  } else if (pose === "run") {
    enemy.setDisplaySize(64, 32)
  } else {
    enemy.setDisplaySize(52, 32)
  }
}

function tickBoarCharge(
  enemy: Phaser.Physics.Arcade.Sprite,
  target: { x: number; y: number },
  solids: readonly SolidRect[],
  span: WalkableSpan | null,
  dt: number,
): void {
  let phase = String(enemy.getData("phase") || "idle")
  const body = enemy.body as Phaser.Physics.Arcade.Body
  if (phase === "idle") {
    enemy.setVelocityX(0)
    enemy.setData("contactDamage", 0)
    setBoarPose(enemy, "idle")
    const dx = target.x - enemy.x
    const dy = Math.abs(target.y - enemy.y)
    if (Math.abs(dx) < 420) {
      enemy.setFlipX(dx < 0)
    }
    if (Math.abs(dx) < 260 && dy < 96) {
      const want = Math.sign(dx) || 1
      const blockedAlready =
        span !== null &&
        ((want < 0 && enemy.x <= span.left + 2) || (want > 0 && enemy.x >= span.right - 2))
      if (!blockedAlready) {
        phase = "rage"
        enemy.setData("lockT", 0.45)
        enemy.setData("charging", want)
        enemy.setVelocityX(0)
      }
    }
  } else if (phase === "rage") {
    const left = Number(enemy.getData("lockT") || 0) - dt
    const dir = Math.sign(target.x - enemy.x) || Number(enemy.getData("charging")) || 1
    enemy.setData("charging", dir)
    enemy.setVelocityX(0)
    enemy.setFlipX(dir < 0)
    enemy.setData("contactDamage", 0)
    setBoarPose(enemy, "rage")
    if (left <= 0) {
      phase = "charge"
      enemy.setData("sweepT", 0.85)
      enemy.setData("contactDamage", 2)
    }
    enemy.setData("lockT", left)
  } else if (phase === "charge") {
    const left = Number(enemy.getData("sweepT") || 0) - dt
    const dir = Number(enemy.getData("charging")) || 1
    const nextX = enemy.x + dir * 460 * dt
    const atEdge =
      (dir < 0 && (body.blocked.left || (span !== null && nextX <= span.left))) ||
      (dir > 0 && (body.blocked.right || (span !== null && nextX >= span.right)))
    if (atEdge || left <= 0) {
      if (span) {
        setSpriteXPreservingBodyY(enemy, clamp(enemy.x, span.left, span.right))
      }
      phase = "stun"
      enemy.setData("stun", 0.7)
      enemy.setData("contactDamage", 0)
      enemy.setVelocityX(0)
      setBoarPose(enemy, "idle")
    } else {
      enemy.setVelocityX(dir * 460)
      enemy.setFlipX(dir < 0)
      enemy.setData("contactDamage", 2)
      setBoarPose(enemy, "run")
    }
    enemy.setData("sweepT", left)
  } else {
    const stun = Number(enemy.getData("stun") || 0) - dt
    enemy.setVelocityX(0)
    enemy.setData("contactDamage", 0)
    setBoarPose(enemy, "idle")
    enemy.setData("stun", stun)
    if (stun <= 0) {
      phase = "idle"
    }
  }
  enforceGroundedSafetyNet(enemy, solids, span)
  enemy.setData("phase", phase)
}

function setHeronPose(enemy: Phaser.Physics.Arcade.Sprite, pose: "hover" | "lock" | "sweep"): void {
  const flap = Math.floor(enemy.scene.time.now / 180) % 2 === 0 ? "story_heron_up" : "story_heron"
  const key = pose === "lock" ? "story_heron_lock" : pose === "sweep" ? "story_heron_sweep" : flap
  if (enemy.texture.key !== key && enemy.scene.textures.exists(key)) {
    enemy.setTexture(key)
  }
  if (pose === "lock") {
    enemy.setDisplaySize(88, 40)
  } else if (pose === "sweep") {
    enemy.setDisplaySize(72, 36)
  } else {
    enemy.setDisplaySize(64, 44)
  }
}

function tickHeronCircuit(
  enemy: Phaser.Physics.Arcade.Sprite,
  target: { x: number; y: number },
  bounds: WorldLimits,
  dt: number,
): void {
  const body = enemy.body as Phaser.Physics.Arcade.Body
  let phase = String(enemy.getData("phase") || "hover")
  const hoverX = Number(enemy.getData("hoverX") ?? enemy.getData("homeX") ?? enemy.x)
  const hoverY = Number(enemy.getData("hoverY") ?? 480)
  const drift = Math.sin(enemy.scene.time.now / 900) * 70
  if (phase === "hover") {
    const aimX = hoverX + drift
    enemy.setVelocity((aimX - enemy.x) * 1.4, (hoverY - enemy.y) * 2.2)
    enemy.setRotation(0)
    enemy.setFlipX(target.x < enemy.x)
    enemy.setData("contactDamage", 0)
    setHeronPose(enemy, "hover")
    const dx = target.x - enemy.x
    const dy = target.y - enemy.y
    if (Math.abs(dx) < 300 && dy > 40 && dy < 720) {
      phase = "lock"
      enemy.setData("lockT", 0.42)
      enemy.setVelocity(0, 0)
    }
  } else if (phase === "lock") {
    const left = Number(enemy.getData("lockT") || 0) - dt
    enemy.setVelocity(0, 0)
    enemy.setRotation(0)
    enemy.setFlipX(target.x < enemy.x)
    enemy.setData("contactDamage", 0)
    setHeronPose(enemy, "lock")
    const dx = target.x - enemy.x
    const dy = target.y - enemy.y
    const n = Math.hypot(dx, dy) || 1
    const speed = 620
    enemy.setData("sweepVx", (dx / n) * speed)
    enemy.setData("sweepVy", (dy / n) * speed)
    if (left <= 0) {
      phase = "sweep"
      const travel = n + 120
      enemy.setData("sweepT", travel / speed)
      enemy.setVelocity(Number(enemy.getData("sweepVx")), Number(enemy.getData("sweepVy")))
    }
    enemy.setData("lockT", left)
  } else if (phase === "sweep") {
    const left = Number(enemy.getData("sweepT") || 0) - dt
    const vx = Number(enemy.getData("sweepVx") || 0)
    const vy = Number(enemy.getData("sweepVy") || 200)
    enemy.setVelocity(vx, vy)
    enemy.setRotation(Math.atan2(vy, vx))
    enemy.setFlipX(false)
    enemy.setData("contactDamage", 2)
    setHeronPose(enemy, "sweep")
    if (
      left <= 0 ||
      enemy.y > 980 ||
      body.blocked.up ||
      body.blocked.down ||
      body.blocked.left ||
      body.blocked.right
    ) {
      phase = "climb"
      enemy.setData("contactDamage", 0)
      enemy.setRotation(0)
    }
    enemy.setData("sweepT", left)
  } else {
    const dx = hoverX - enemy.x
    const dy = hoverY - enemy.y
    const n = Math.hypot(dx, dy) || 1
    let vx = (dx / n) * 220
    let vy = (dy / n) * 220
    if ((body.blocked.up && vy < 0) || (body.blocked.down && vy > 0)) {
      vy = 0
      vx = dx >= 0 ? 220 : -220
    }
    if ((body.blocked.left && vx < 0) || (body.blocked.right && vx > 0)) {
      vx = 0
      vy = dy >= 0 ? 220 : -220
    }
    if (enemy.y <= bounds.top + 32 && vy < 0) {
      vy = 0
    }
    enemy.setVelocity(vx, vy)
    enemy.setRotation(0)
    enemy.setFlipX(dx < 0)
    enemy.setData("contactDamage", 0)
    setHeronPose(enemy, "hover")
    if (n < 28) {
      phase = "hover"
      enemy.setVelocity(0, 0)
    }
  }
  enemy.setData("phase", phase)
}
