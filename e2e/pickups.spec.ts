import type { Page } from "@playwright/test"
import { expect, type GameWindow, startScene, test } from "./game"

type StoryInspect = {
  levelId: string
  health: number
  maxHearts: number
  glowTimer: number
  glowKind: string | null
  lanternGlowAlways: boolean
  lanternGlow: { visible: boolean; alpha: number; scaleX: number; tintTopLeft: number } | null
  dewVeil: { visible: boolean } | null
  heartCakeRespawns: { id: string; x: number; y: number }[]
  playerState: {
    dewSlow: number
    jumpBoost: number
    slowFall: number
    glide: boolean
    glideCharges: number
    usedGlideCharge: boolean
  }
  physics: { world: { timeScale: number } }
  player: {
    x: number
    y: number
    tintTopLeft: number
    setTint: (t: number) => void
    clearTint: () => void
  }
  pickups: { getChildren: () => { active: boolean; getData: (k: string) => unknown }[] }
  stillFight: { warmth: number; update: (dt: number) => void; destroy: () => void } | null
  han: { warmth: number; destroy: () => void } | null
  collectPickup: (sprite: unknown) => void
  respawn: () => void
  add: { image: (x: number, y: number, key: string) => { setDepth: (d: number) => { setData: (k: string, v: unknown) => void } } }
}

async function spawnAndCollect(page: Page, id: string, offsetX = 0): Promise<void> {
  await page.evaluate(
    ([itemId, dx]) => {
      const story = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect & {
        textures: { exists: (k: string) => boolean }
        physics: { add: { existing: (o: unknown, s: boolean) => void } }
        pickups: { add: (o: unknown) => void }
      }
      const tex = story.textures.exists(`story_item_${itemId}`) ? `story_item_${itemId}` : "story_item_carrot"
      const sp = story.add.image(story.player.x + dx, story.player.y, tex).setDepth(2)
      story.physics.add.existing(sp, true)
      story.pickups.add(sp)
      sp.setData("itemId", itemId)
      story.collectPickup(sp)
    },
    [id, offsetX] as const,
  )
}

test("dew slows physics timeScale to 0.45 and restores 1.0 on expiry and respawn", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(400)

  await spawnAndCollect(game, "dew")
  await game.waitForTimeout(80)

  const during = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return {
      timeScale: s.physics.world.timeScale,
      dewSlow: s.playerState.dewSlow,
      veil: s.dewVeil?.visible ?? false,
      chipText: document.querySelector("[data-item=dew]")?.textContent?.trim() ?? "",
    }
  })
  expect(during.dewSlow).toBeGreaterThan(0)
  expect(during.veil).toBe(true)
  expect(during.timeScale).toBeCloseTo(1 / 0.45, 2)
  expect(during.chipText).toMatch(/slow/i)

  await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    s.respawn()
  })
  const afterRespawn = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return {
      timeScale: s.physics.world.timeScale,
      dewSlow: s.playerState.dewSlow,
      veil: s.dewVeil?.visible ?? false,
    }
  })
  expect(afterRespawn.dewSlow).toBe(0)
  expect(afterRespawn.veil).toBe(false)
  expect(afterRespawn.timeScale).toBeCloseTo(1, 2)
})

test("respawn clears timed buffs, preserves glide and unused blossom charges, and flushes pending pickup respawns", async ({ game }) => {
  await startScene(game, "Story", { levelId: "ch2_dust_1_rims" })
  await game.waitForTimeout(400)

  // Place respawning buffs away from playerSpawn so flushing them on respawn does not overlap Mei.
  await spawnAndCollect(game, "star_grit", 240)
  await spawnAndCollect(game, "elixir_crumb", 280)
  await spawnAndCollect(game, "osmanthus_blossom")
  await spawnAndCollect(game, "glide")

  await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    s.playerState.usedGlideCharge = true
    s.respawn()
  })
  await game.waitForTimeout(160)

  const state = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return {
      jumpBoost: s.playerState.jumpBoost,
      slowFall: s.playerState.slowFall,
      usedGlideCharge: s.playerState.usedGlideCharge,
      glideCharges: s.playerState.glideCharges,
      glide: s.playerState.glide,
      pendingRespawns: s.heartCakeRespawns.length,
    }
  })
  expect(state.jumpBoost).toBe(0)
  expect(state.slowFall).toBe(0)
  expect(state.usedGlideCharge).toBe(false)
  expect(state.glideCharges).toBe(1)
  expect(state.glide).toBe(true)
  expect(state.pendingRespawns).toBe(0)
})

test("pending buff respawns do not leak into another station", async ({ game }) => {
  await startScene(game, "Story", { levelId: "ch2_dust_1_rims" })
  await game.waitForTimeout(400)
  await spawnAndCollect(game, "star_grit")

  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(400)

  const leaked = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return s.heartCakeRespawns.length
  })
  expect(leaked).toBe(0)
})

test("lantern and sparkler visibly boost glow on lantern stations, and well_silver tints glow silver", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w3_1_paper_lights" })
  await game.waitForTimeout(400)

  const baseline = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return { always: s.lanternGlowAlways, alpha: s.lanternGlow?.alpha ?? 0, scale: s.lanternGlow?.scaleX ?? 0 }
  })
  expect(baseline.always).toBe(true)
  expect(baseline.alpha).toBeLessThan(0.8)

  await spawnAndCollect(game, "sparkler")
  await game.waitForTimeout(80)
  const boosted = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return {
      alpha: s.lanternGlow?.alpha ?? 0,
      scale: s.lanternGlow?.scaleX ?? 0,
      chipText: document.querySelector("[data-item=sparkler]")?.textContent?.trim() ?? "",
    }
  })
  expect(boosted.alpha).toBeGreaterThan(baseline.alpha)
  expect(boosted.scale).toBeGreaterThan(baseline.scale)
  expect(boosted.chipText).toMatch(/sparkler/i)

  await startScene(game, "Story", { levelId: "ch2_wells_1_mouths" })
  await game.waitForTimeout(400)
  await spawnAndCollect(game, "well_silver")
  await game.waitForTimeout(80)
  const silver = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return {
      visible: s.lanternGlow?.visible ?? false,
      tint: s.lanternGlow?.tintTopLeft ?? 0xffffff,
      chipText: document.querySelector("[data-item=well_silver]")?.textContent?.trim() ?? "",
    }
  })
  expect(silver.visible).toBe(true)
  expect(silver.tint).not.toBe(0xffffff)
  expect(silver.chipText).toMatch(/silver|well/i)
})

test("carrots update Story HUD counter and pantryCarrots, and osmanthus_seed cannot be re-collected", async ({ game }) => {
  await game.evaluate(() => localStorage.clear())
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(400)

  const before = await game.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("bunnymeadow.save.0") ?? "{}")
    return raw.progress?.pantryCarrots ?? 0
  })

  await spawnAndCollect(game, "carrot")
  await game.waitForTimeout(80)

  const hudCarrots = game.locator("[data-ui=carrots]")
  await expect(hudCarrots).toBeVisible()
  await expect(hudCarrots).toContainText("1")

  const after = await game.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("bunnymeadow.save.0") ?? "{}")
    return raw.progress?.pantryCarrots ?? 0
  })
  expect(after).toBe(before + 1)

  // Collect osmanthus_seed, verify ticker shows /16 and reloading station does not respawn it
  await spawnAndCollect(game, "osmanthus_seed")
  await expect(game.locator("[data-ui=ticker]")).toBeVisible()
  await expect(game.locator("[data-ui=tickerText]")).toContainText("/16")

  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(400)
  const seedCount = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return s.pickups.getChildren().filter((p) => p.active && p.getData("itemId") === "osmanthus_seed").length
  })
  expect(seedCount).toBe(0)
})

test("Still Silver does not clear Mei's hurt tint when warmth is 0", async ({ game }) => {
  await startScene(game, "Story", { levelId: "ch2_silver_3_one_pool" })
  await game.waitForTimeout(500)

  const preservedTint = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    if (!s.stillFight) return -1
    s.stillFight.warmth = 0
    s.player.setTint(0xffcccc)
    s.stillFight.update(0.016)
    return s.player.tintTopLeft
  })
  expect(preservedTint).toBe(0xffcccc)
})

test("mooncake heals up to maxHearts, blossom shows count label, and ItemTray reuses chip nodes", async ({ game }) => {
  await startScene(game, "Story", { levelId: "w1_1_soft_paths" })
  await game.waitForTimeout(400)

  await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect & {
      syncHearts: () => void
    }
    s.health = 1
    s.syncHearts()
  })
  await spawnAndCollect(game, "mooncake")
  await game.waitForTimeout(80)
  const healed = await game.evaluate(() => {
    const s = (window as unknown as GameWindow).__bmGame.scene.getScene("Story") as unknown as StoryInspect
    return { health: s.health, heartsText: document.querySelector("[data-ui=hearts]")?.textContent ?? "" }
  })
  expect(healed.health).toBe(2)
  expect((healed.heartsText.match(/♥/g) ?? []).length).toBe(2)

  // Two osmanthus blossoms show "Glide ×2" instead of bare "2"
  await spawnAndCollect(game, "osmanthus_blossom")
  await spawnAndCollect(game, "osmanthus_blossom")
  await expect(game.locator("[data-item=osmanthus_blossom]")).toContainText("Glide ×2")

  // ItemTray chip DOM node is reused across frames rather than recreated every tick
  await spawnAndCollect(game, "star_grit")
  await game.waitForTimeout(60)
  const reused = await game.evaluate(async () => {
    const chip = document.querySelector("[data-item=star_grit]")
    if (!chip) return false
    ;(chip as HTMLElement).dataset.probe = "same"
    await new Promise((r) => setTimeout(r, 150))
    return (document.querySelector("[data-item=star_grit]") as HTMLElement | null)?.dataset.probe === "same"
  })
  expect(reused).toBe(true)
})

