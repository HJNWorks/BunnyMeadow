import { readdirSync } from "node:fs"
import type { Page } from "@playwright/test"
import { expect, type GameWindow, startScene, test } from "./game"

const GROUPS = ["w0", "w1", "w2", "w3", "w4", "moon", "ch2", "ch3"] as const

const stationsByGroup: Record<string, string[]> = Object.fromEntries(
  GROUPS.map((dir) => [
    dir,
    readdirSync(`src/data/story/${dir}`)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => file.replace(".json", "")),
  ]),
)

const ALL_STATIONS = GROUPS.flatMap((dir) => stationsByGroup[dir]!)

type Violation = {
  station: string
  index: number
  id: string
  arch: string
  reason: string
}

type SimSummary = {
  station: string
  creatureCount: number
  violations: Violation[]
}

const SKIP_ARCHETYPES = new Set([
  "han_boss",
  "heron_boss",
  "crane_boss",
  "gale",
  "still_boss",
  "reach_poke",
])

/**
 * Runs every creature on a Story station through real Phaser Arcade Physics:
 * - 15 seconds (900 frames @ 60Hz) passive simulation from initial spawn
 * - Active player-proximity provocation around every reactive creature
 *   (chasers, blockers, divers, fishers, hoppers)
 *
 * Fails when any creature falls below its ground, gets pulled up above where it can
 * legitimately reach, embeds inside solid geometry, leaves its water band or world
 * bounds, or gets stuck vibrating at an edge.
 */
async function simulateStation(page: Page, levelId: string): Promise<SimSummary> {
  await startScene(page, "Story", { levelId })
  await expect
    .poll(
      () =>
        page.evaluate((id) => {
          const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
            levelId?: string
            enemies?: unknown
            player?: { body?: unknown }
          }
          return Boolean(s && s.levelId === id && s.enemies && s.player?.body)
        }, levelId),
      { timeout: 15_000 },
    )
    .toBe(true)

  return page.evaluate(
    ([lvl, skipList]) => {
      const skip = new Set(skipList)
      const game = (window as unknown as GameWindow).__bmGame
      const story = game.scene.getScene("Story") as unknown as {
        invincible: boolean
        stairWorldTop: number
        worldWidth: number
        player: Phaser.Physics.Arcade.Sprite
        platforms: Phaser.Physics.Arcade.StaticGroup
        enemies: Phaser.Physics.Arcade.Group
        waterRects: Phaser.GameObjects.Rectangle[]
      }

      story.invincible = true
      const wasRunning = game.loop.running
      game.loop.sleep()

      // Bypass per-frame WebGL rendering during deterministic physics stepping so CI
      // software rendering runs all 46 stations quickly with identical physics.
      const renderer = game.renderer as unknown as { render?: (...args: unknown[]) => void }
      const origRender = renderer.render
      if (origRender) {
        renderer.render = () => {}
      }

      try {
        const plats = story.platforms.getChildren().map((p) => {
          const go = p as Phaser.GameObjects.GameObject & {
            body: Phaser.Physics.Arcade.StaticBody
          }
          return {
            kind: String(go.getData("rectKind") || "platform"),
            body: go.body,
          }
        })

        const worldTop = story.stairWorldTop
        const worldWidth = story.worldWidth
        const worldBottom = 1080

        type Tracked = {
          idx: number
          e: Phaser.Physics.Arcade.Sprite
          id: string
          arch: string
          fly: boolean
          perch: boolean
          startX: number
          startY: number
          waterLeft: number
          waterRight: number
          waterBottom: number
          minY: number
          maxY: number
          minX: number
          maxX: number
          maxOverlap: number
          overlapNote: string
          outOfWorldNote: string
          waterOutNote: string
          reversals: number
          lastX: number
          lastSign: number
          stationaryReversals: number
          anchorX: number
        }

        const tracked: Tracked[] = []
        story.enemies.getChildren().forEach((obj, idx) => {
          const e = obj as Phaser.Physics.Arcade.Sprite
          const arch = String(e.getData("archetype") || "")
          if (skip.has(arch)) {
            return
          }
          tracked.push({
            idx,
            e,
            id: String(e.getData("id") || arch),
            arch,
            fly: e.getData("fly") === true,
            perch: e.getData("perch") === true,
            startX: e.x,
            startY: e.y,
            waterLeft: Number(e.getData("waterLeft")),
            waterRight: Number(e.getData("waterRight")),
            waterBottom: Number(e.getData("waterBottom")),
            minY: e.y,
            maxY: e.y,
            minX: e.x,
            maxX: e.x,
            maxOverlap: 0,
            overlapNote: "",
            outOfWorldNote: "",
            waterOutNote: "",
            reversals: 0,
            lastX: e.x,
            lastSign: 0,
            stationaryReversals: 0,
            anchorX: e.x,
          })
        })

        const checkFrame = (frameNum: number) => {
          for (const t of tracked) {
            const e = t.e
            if (!e.active || !e.body) {
              continue
            }
            const b = e.body as Phaser.Physics.Arcade.Body
            if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) {
              t.outOfWorldNote = `non-finite position (${e.x}, ${e.y}) at frame ${frameNum}`
              continue
            }
            t.minX = Math.min(t.minX, e.x)
            t.maxX = Math.max(t.maxX, e.x)
            t.minY = Math.min(t.minY, e.y)
            t.maxY = Math.max(t.maxY, e.y)

            if (!t.outOfWorldNote) {
              if (e.x < -8 || e.x > worldWidth + 8 || e.y < worldTop - 8 || e.y > worldBottom + 12) {
                t.outOfWorldNote = `left world bounds at (${Math.round(e.x)}, ${Math.round(e.y)}) [x:0..${worldWidth}, y:${worldTop}..${worldBottom}] f=${frameNum}`
              }
            }

            // Solid geometry overlap check (> 4px penetration)
            for (const p of plats) {
              if (!p.body.enable) {
                continue
              }
              const ox = Math.min(b.right, p.body.right) - Math.max(b.left, p.body.left)
              const oy = Math.min(b.bottom, p.body.bottom) - Math.max(b.top, p.body.top)
              if (ox > 0 && oy > 0) {
                const pen = Math.min(ox, oy)
                if (pen > t.maxOverlap) {
                  t.maxOverlap = pen
                  t.overlapNote = `embedded ${Math.round(pen)}px in ${p.kind}[${Math.round(p.body.left)}..${Math.round(p.body.right)},${Math.round(p.body.top)}..${Math.round(p.body.bottom)}] at (${Math.round(e.x)},${Math.round(e.y)}) f=${frameNum}`
                }
              }
            }

            // Water creature band check
            if (t.arch === "water_patrol" && Number.isFinite(t.waterLeft) && Number.isFinite(t.waterRight)) {
              if (!t.waterOutNote) {
                if (b.left < t.waterLeft - 4 || b.right > t.waterRight + 4 || b.bottom > t.waterBottom + 8) {
                  t.waterOutNote = `left water band [${Math.round(t.waterLeft)}..${Math.round(t.waterRight)}, bottom=${Math.round(t.waterBottom)}] with body [${Math.round(b.left)}..${Math.round(b.right)}, bottom=${Math.round(b.bottom)}] f=${frameNum}`
                }
              }
            }

            // Edge-jitter detection: rapid horizontal reversals within a tiny (< 16px) band
            const dx = e.x - t.lastX
            const sign = Math.abs(dx) > 0.15 ? Math.sign(dx) : 0
            if (sign !== 0 && t.lastSign !== 0 && sign !== t.lastSign) {
              if (Math.abs(e.x - t.anchorX) < 16) {
                t.stationaryReversals += 1
              } else {
                t.stationaryReversals = 0
                t.anchorX = e.x
              }
              t.reversals = Math.max(t.reversals, t.stationaryReversals)
            }
            if (Math.abs(e.x - t.anchorX) >= 24) {
              t.stationaryReversals = 0
              t.anchorX = e.x
            }
            if (sign !== 0) {
              t.lastSign = sign
            }
            t.lastX = e.x
          }
        }

        const dt = 1000 / 60
        let now = performance.now()
        let frame = 0
        const stepN = (count: number) => {
          for (let i = 0; i < count; i += 1) {
            frame += 1
            now += dt
            game.step(now, dt)
            checkFrame(frame)
          }
        }

        // Phase 1: 15 seconds passive simulation with player at spawn
        checkFrame(0)
        stepN(900)

        // Phase 2: Move player (frozen, out of water) near each reactive creature to exercise chase/charge/dive/swoop
        const pb = story.player.body as Phaser.Physics.Arcade.Body
        pb.setAllowGravity(false)
        pb.setVelocity(0, 0)
        const safePlayerY = (y: number) => Math.max(worldTop + 40, Math.min(920, y))
        for (const t of tracked) {
          if (!t.e.active) {
            continue
          }
          if (!["chaser", "blocker", "diver", "fisher"].includes(t.arch) && t.id !== "frog" && t.id !== "frost_hare") {
            continue
          }
          const offsets: [number, number][] =
            t.arch === "fisher" || t.arch === "diver"
              ? [
                  [-120, 180],
                  [120, 180],
                ]
              : [
                  [-150, 0],
                  [150, 0],
                ]
          for (const [ox, oy] of offsets) {
            const px = Math.max(40, Math.min(worldWidth - 40, t.startX + ox))
            const py = safePlayerY(t.startY + oy)
            story.player.setPosition(px, py)
            pb.setVelocity(0, 0)
            pb.updateFromGameObject()
            stepN(120)
          }
        }

        const violations: Violation[] = []
        for (const t of tracked) {
          const reasons: string[] = []
          if (t.outOfWorldNote) {
            reasons.push(t.outOfWorldNote)
          }
          if (t.maxOverlap > 4) {
            reasons.push(t.overlapNote)
          }
          if (t.waterOutNote) {
            reasons.push(t.waterOutNote)
          }
          if (!t.fly && !t.perch && t.arch !== "foxhu") {
            const hopCeiling = t.id === "frog" || t.id === "frost_hare" ? 120 : 18
            if (t.startY - t.minY > hopCeiling) {
              reasons.push(
                `pulled up ${Math.round(t.startY - t.minY)}px above floor (startY=${Math.round(t.startY)}, minY=${Math.round(t.minY)}, endY=${Math.round(t.e.y)})`,
              )
            }
            if (t.maxY - t.startY > 22) {
              reasons.push(
                `fell ${Math.round(t.maxY - t.startY)}px below floor (startY=${Math.round(t.startY)}, maxY=${Math.round(t.maxY)}, endY=${Math.round(t.e.y)})`,
              )
            }
          }
          if (t.perch && (Math.abs(t.minY - t.startY) > 4 || Math.abs(t.maxY - t.startY) > 4)) {
            reasons.push(`perched creature drifted vertically (startY=${Math.round(t.startY)}, y=[${Math.round(t.minY)}..${Math.round(t.maxY)}])`)
          }
          if (t.reversals >= 20) {
            reasons.push(`stuck jittering in place (${t.reversals} rapid reversals near x=${Math.round(t.anchorX)})`)
          }
          if (reasons.length > 0) {
            violations.push({
              station: lvl,
              index: t.idx,
              id: t.id,
              arch: t.arch,
              reason: reasons.join("; "),
            })
          }
        }
        return { station: lvl, creatureCount: tracked.length, violations }
      } finally {
        if (origRender) {
          renderer.render = origRender
        }
        if (wasRunning) {
          game.loop.wake()
        }
      }
    },
    [levelId, [...SKIP_ARCHETYPES]] as const,
  )
}

test("covers every story station", () => {
  expect(ALL_STATIONS).toHaveLength(46)
})

for (const group of GROUPS) {
  test(`creatures stay in walkable bounds across ${group}`, async ({ game }) => {
    const violations: Violation[] = []
    for (const levelId of stationsByGroup[group]!) {
      const summary = await simulateStation(game, levelId)
      violations.push(...summary.violations)
    }
    expect(
      violations.map((v) => `[${v.station}] #${v.index} ${v.id} (${v.arch}): ${v.reason}`),
    ).toEqual([])
  })
}

test("airborne hedgehog settles back to its floor instead of being pulled up", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w0_controls" })
  await expect
    .poll(() =>
      game.evaluate(() => {
        const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as {
          enemies?: Phaser.Physics.Arcade.Group
        }
        return Boolean(s?.enemies && s.enemies.getChildren().length > 0)
      }),
    )
    .toBe(true)

  const trace = await game.evaluate(() => {
    const game = (window as unknown as GameWindow).__bmGame
    const story = game.scene.getScene("Story") as unknown as {
      invincible: boolean
      enemies: Phaser.Physics.Arcade.Group
    }
    story.invincible = true
    const hog = story.enemies
      .getChildren()
      .find((obj) => (obj as Phaser.Physics.Arcade.Sprite).getData("id") === "hedgehog") as
      | Phaser.Physics.Arcade.Sprite
      | undefined
    if (!hog || !hog.body) {
      return null
    }
    const startY = hog.y
    const body = hog.body as Phaser.Physics.Arcade.Body
    // Lift hedgehog 28px above its floor to simulate losing ground contact
    hog.setY(startY - 28)
    body.setVelocityY(0)
    body.updateFromGameObject()

    const wasRunning = game.loop.running
    game.loop.sleep()
    const renderer = game.renderer as unknown as { render?: (...args: unknown[]) => void }
    const origRender = renderer.render
    if (origRender) {
      renderer.render = () => {}
    }
    let minY = hog.y
    let now = performance.now()
    const dt = 1000 / 60
    try {
      for (let f = 0; f < 180; f += 1) {
        now += dt
        game.step(now, dt)
        minY = Math.min(minY, hog.y)
      }
      return {
        startY: Math.round(startY),
        minY: Math.round(minY),
        endY: Math.round(hog.y),
        onFloor: Boolean(body.blocked.down || body.touching.down),
      }
    } finally {
      if (origRender) {
        renderer.render = origRender
      }
      if (wasRunning) {
        game.loop.wake()
      }
    }
  })

  expect(trace).not.toBeNull()
  expect(trace!.minY).toBeGreaterThanOrEqual(trace!.startY - 32)
  expect(Math.abs(trace!.endY - trace!.startY)).toBeLessThanOrEqual(2)
  expect(trace!.onFloor).toBe(true)
})
