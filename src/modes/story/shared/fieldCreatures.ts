import type Phaser from "phaser"
import { clamp, type SolidRect, type WalkableSpan, type WorldLimits } from "./creatureBounds"

const rules = {
  mirror_mote: { reach: 286, warning: 0.65, active: 0.24, rest: 1.4 },
  ford_crab: { reach: 222, warning: 0.42, active: 0.38, rest: 1.1 },
  copper_sentry: { reach: 430, warning: 0.68, active: 0.18, rest: 1.65 },
  azure_bird: { reach: 395, warning: 0.5, active: 0.72, rest: 1.2 },
  jade_mite: { reach: 242, warning: 0.52, active: 0.66, rest: 1.25 },
}

type Kind = keyof typeof rules
type Sprite = Phaser.Physics.Arcade.Sprite
type Point = { x: number; y: number }
type Field = {
  kind: Kind
  stomped?: boolean
  phase: "idle" | "warning" | "active" | "return" | "rest"
  left: number
  home: number
  aim: Point
  cue: Phaser.GameObjects.Graphics
}

export function prepareFieldCreature(enemy: Sprite): void {
  const id = enemy.getData("id") as Kind
  if (enemy.scene.sys.settings.key !== "Story" || !Object.hasOwn(rules, id)) return
  // Story handles swarm contact unconditionally. These creatures have safe phases.
  enemy.setData("archetype", id)
  enemy.setData("contactDamage", 0)
  enemy.setData("safeFromAbove", false)
  const cue = enemy.scene.add.graphics().setDepth(7)
  enemy.once("destroy", () => cue.destroy())
  enemy.setData("field", {
    kind: id, phase: "idle", left: 0, home: enemy.x, aim: { x: 0, y: 0 }, cue,
  } satisfies Field)
}

// Clip the entire advertised flight to the open horizontal corridor, including
// the bird's wings. Its harmless return retraces the same line.
export function flightEnd(x: number, y: number, dir: number, solids: readonly SolidRect[], bounds: WorldLimits): number {
  let end = clamp(x + dir * 300, bounds.left + 21, bounds.right - 21)
  for (const rect of solids) {
    if (rect.bottom <= y - 14 || rect.top >= y + 14) continue
    if (dir > 0 && rect.left >= x) end = Math.min(end, rect.left - 21)
    if (dir < 0 && rect.right <= x) end = Math.max(end, rect.right + 21)
  }
  return (end - x) * dir > 0 ? end : x
}

function warn(enemy: Sprite, field: Field): void {
  const { cue, aim, kind } = field
  const x = enemy.x
  const y = enemy.y
  const dir = Math.sign(aim.x - x) || 1
  // A dark keyline keeps the static silhouettes legible on both sky and cave.
  cue.clear()
  for (const [width, color] of [[11, 0x412039], [5, 0xffe379]]) {
    cue.lineStyle(width, color, 1)
    if (kind === "mirror_mote") {
      cue.lineBetween(x, y, aim.x, aim.y)
      cue.strokeCircle(aim.x, aim.y, 42)
      cue.strokeCircle(x, y, 28)
    } else if (kind === "jade_mite") {
      cue.strokeCircle(x, y, 98)
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        cue.lineBetween(x + Math.cos(a) * 70, y + Math.sin(a) * 70, x + Math.cos(a) * 95, y + Math.sin(a) * 95)
      }
    } else if (kind === "copper_sentry") {
      cue.lineBetween(x, y, aim.x, aim.y)
      for (const side of [-1, 1]) cue.lineBetween(x + side * 10, y - 64, x + side * 10, y - 34)
    } else {
      cue.lineBetween(x, y, aim.x, y)
      for (const side of [-1, 1]) {
        cue.lineBetween(aim.x, y, aim.x - dir * 26, y + side * 20)
        if (kind === "ford_crab") cue.lineBetween(x + side * 12, y - 24, x + side * 28, y - 48)
      }
    }
  }
}

function strike(enemy: Sprite, field: Field, shots: Phaser.Physics.Arcade.Group): void {
  const { kind, aim } = field
  if (kind === "azure_bird" || kind === "ford_crab") {
    enemy.setData("contactDamage", 1)
    enemy.setData("safeFromAbove", kind === "ford_crab")
    return
  }
  const bolt = kind === "copper_sentry"
  const radius = bolt ? 12 : kind === "jade_mite" ? 98 : 42
  const { x, y } = bolt ? enemy : aim
  const hit = enemy.scene.add.circle(x, y, radius, 0xff6942, bolt ? 1 : 0.48)
  hit.setDepth(7).setStrokeStyle(6, 0x601f37)
  // Keep the ridge shot clear of its own tiny perch, as in the original lob.
  hit.setData("passPlatforms", true)
  shots.add(hit)
  const body = hit.body as Phaser.Physics.Arcade.Body
  body.setAllowGravity(false).setCircle(radius)
  if (bolt) {
    const angle = Math.atan2(aim.y - y, aim.x - x)
    body.setVelocity(360 * Math.cos(angle), 360 * Math.sin(angle))
  }
  enemy.scene.time.delayedCall(bolt ? 1300 : rules[kind].active * 1000, () => {
    if (hit.active) hit.destroy()
  })
}

export function tickFieldCreature(
  enemy: Sprite, field: Field, target: Sprite, shots: Phaser.Physics.Arcade.Group,
  solids: readonly SolidRect[], bounds: WorldLimits, span: WalkableSpan | null, dt: number,
): void {
  const { kind, home, cue } = field
  const rule = rules[kind]
  const dx = target.x - enemy.x
  const dy = target.y - enemy.y
  const dir = dx < 0 ? -1 : 1
  const player = target.body as Phaser.Physics.Arcade.Body
  const moving = Math.abs(player.velocity.x) > 24
  const near = Math.hypot(dx, dy) < rule.reach
  const body = enemy.body as Phaser.Physics.Arcade.Body
  // Only the crab Mei bounced off is exempt, until their bodies part.
  if (field.stomped && !enemy.scene.physics.world.intersects(body, player)) {
    field.stomped = false
  }
  field.left -= dt
  enemy.setVelocityX(0)
  if (field.phase === "idle") {
    if (!near || !moving) return
    // Copy a footprint, never a point in mid-jump.
    if (kind === "mirror_mote" && !player.blocked.down && !player.touching.down) return
    if (kind === "ford_crab" && (!span || Math.abs(dy) > 96)) return
    if (kind === "azure_bird" && Math.abs(dy) > 210) return
    field.aim = { x: target.x, y: target.y }
    if (kind === "jade_mite") field.aim = { x: enemy.x, y: enemy.y }
    if (kind === "azure_bird") field.aim.x = flightEnd(home, enemy.y, dir, solids, bounds)
    if (kind === "ford_crab" && span) {
      // Leave both lips free for landings.
      field.aim.x = clamp(home + dir * 90, span.left + 30, span.right - 30)
    }
    enemy.setFlipX(dir < 0)
    field.phase = "warning"
    field.left = rule.warning
    warn(enemy, field)
  } else if (field.phase === "warning") {
    if (kind === "copper_sentry") {
      if (!moving || !near) {
        cue.clear()
        field.phase = "idle"
        return
      }
      field.aim = { x: target.x, y: target.y }
      warn(enemy, field)
    }
    if (field.left <= 0) {
      cue.clear()
      field.phase = "active"
      field.left = rule.active
      strike(enemy, field, shots)
    }
  } else if (field.phase === "active" || field.phase === "return") {
    const returning = field.phase === "return"
    const travels = kind === "ford_crab" || kind === "azure_bird"
    const distance = (returning ? home : field.aim.x) - body.center.x
    const blocked = distance < 0 ? body.blocked.left : body.blocked.right
    if (travels && !blocked && Math.abs(distance) > 3 && field.left > 0) {
      const speed = returning ? 220 : kind === "ford_crab" ? 240 : 425
      enemy.setVelocityX(clamp(distance / Math.max(dt, 1 / 60), -speed, speed))
      enemy.setFlipX(distance < 0)
    } else if (travels || field.left <= 0) {
      enemy.setData("contactDamage", 0)
      enemy.setData("safeFromAbove", false)
      field.phase = travels && !returning ? "return" : "rest"
      field.left = field.phase === "return" ? 1.6 : rule.rest
      enemy.setAlpha(0.55)
    }
  } else if (field.left <= 0) {
    enemy.setAlpha(1)
    field.phase = "idle"
  }
}
