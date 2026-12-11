import Phaser from "phaser"
import { drawBunny, type BunnyMotion } from "../../../render/drawBunny"
import { listStoryStampIds, stampCanvas } from "../../../render/stamps"
import { getSave } from "../../../core/session"
import { listWorkshopTextures } from "../../../fx/workshop/overlayStore"
import { listEnemyKits } from "./enemyKit"
import { listItemLooks } from "./itemLooks"

export type PlayerPoseId =
  | "idle"
  | "breathe"
  | "blink"
  | "run0"
  | "run1"
  | "rise"
  | "fall"
  | "glide"
  | "dash"

const PLAYER_POSES: readonly (readonly [PlayerPoseId, BunnyMotion])[] = [
  ["idle", {}],
  ["breathe", { squashX: 0.986, squashY: 1.016, earBack: 0.06, windX: -0.15, flutter: 0.25, time: 0.7 }],
  ["blink", { blink: true, earBack: 0.04, windX: -0.1 }],
  ["run0", { squashX: 0.97, squashY: 1.035, earBack: 0.3, windX: -0.55, flutter: 0.7, time: 0.2 }],
  ["run1", { squashX: 1.03, squashY: 0.97, earBack: 0.18, earSpread: 0.08, windX: -0.55, flutter: 0.7, time: 0.5 }],
  ["rise", { squashX: 0.95, squashY: 1.06, earBack: 0.36, earSpread: 0.04, windX: -0.35, flutter: 0.45, time: 0.3 }],
  ["fall", { squashX: 1.03, squashY: 0.97, earBack: -0.12, earSpread: 0.26, windX: -0.35, flutter: 0.6, time: 0.9 }],
  ["glide", { squashX: 1.03, squashY: 0.97, earBack: -0.14, earSpread: 0.44, windX: -0.5, flutter: 0.9, time: 1.3 }],
  ["dash", { squashX: 1.09, squashY: 0.92, earBack: 0.74, earSpread: -0.06, windX: -1.05, flutter: 1.1, time: 1.7 }],
]

export function buildPlayerTexture(scene: Phaser.Scene): string {
  const save = getSave()
  const playerKey = "story_player"
  if (scene.textures.exists(playerKey)) {
    scene.textures.remove(playerKey)
  }
  const cellW = 64
  const cellH = 72
  const canvas = document.createElement("canvas")
  canvas.width = cellW * PLAYER_POSES.length
  canvas.height = cellH
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const cosmetics = {
      fur: save.player.fur,
      ears: save.player.ears,
      accessory: save.player.accessory,
    }
    PLAYER_POSES.forEach(([, motion], i) => {
      drawBunny(ctx, i * cellW + 32, 40, cosmetics, motion)
    })
    const tex = scene.textures.addCanvas(playerKey, canvas)
    if (tex) {
      tex.add(0, 0, 0, 0, cellW, cellH)
      PLAYER_POSES.forEach(([pose], i) => {
        tex.add(pose, 0, i * cellW, 0, cellW, cellH)
      })
      tex.firstFrame = "idle"
    }
    return playerKey
  }
  return "story_bunny"
}

export function pickPlayerPose(opts: {
  vx: number
  vy: number
  onFloor: boolean
  dashing: boolean
  gliding?: boolean
  timeSec: number
  reducedMotion: boolean
}): PlayerPoseId {
  if (opts.dashing) return "dash"
  if (!opts.onFloor) {
    if (opts.gliding) return "glide"
    return opts.vy > 40 ? "fall" : "rise"
  }
  if (opts.reducedMotion) return "idle"
  if (Math.abs(opts.vx) > 24) {
    return Math.floor(opts.timeSec * 9) % 2 === 0 ? "run0" : "run1"
  }
  const blinkMod = ((opts.timeSec % 5.1) + 5.1) % 5.1
  if (blinkMod > 4.92 && blinkMod < 5.08) return "blink"
  return Math.sin(opts.timeSec * 2.3) > 0.25 ? "breathe" : "idle"
}

export function syncPlayerPose(
  player: Phaser.Physics.Arcade.Sprite,
  opts: {
    vx: number
    vy: number
    onFloor: boolean
    dashing: boolean
    gliding?: boolean
    facing: number
    timeSec: number
    reducedMotion: boolean
  },
): void {
  player.setFlipX(opts.facing < 0)
  const pose = pickPlayerPose(opts)
  if (player.frame.name !== pose && player.texture.has(pose)) {
    player.setFrame(pose)
  }
}

export function ensureStoryTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists("story_bunny")) {
    const g = scene.make.graphics({ x: 0, y: 0 })
    g.fillStyle(0xfffaf0, 1)
    g.fillEllipse(20, 28, 36, 40)
    g.fillStyle(0xf0c3b4, 1)
    g.fillEllipse(8, 12, 12, 18)
    g.fillEllipse(32, 12, 12, 18)
    g.fillStyle(0xfffaf0, 1)
    g.fillEllipse(8, 14, 8, 12)
    g.fillEllipse(32, 14, 8, 12)
    g.fillStyle(0xe8b3a6, 1)
    g.fillEllipse(20, 34, 10, 8)
    g.fillStyle(0x304c39, 1)
    g.fillCircle(13, 24, 2.5)
    g.fillCircle(27, 24, 2.5)
    g.generateTexture("story_bunny", 40, 48)
    g.destroy()
  }

  buildPlayerTexture(scene)

  if (!scene.textures.exists("story_ground")) {
    const dirt = scene.make.graphics({ x: 0, y: 0 })
    dirt.fillStyle(0x6a7540, 1)
    dirt.fillRect(0, 0, 64, 64)
    dirt.fillStyle(0x80924f, 1)
    dirt.fillRect(0, 0, 64, 14)
    dirt.fillStyle(0x556234, 1)
    dirt.fillCircle(18, 30, 5)
    dirt.fillCircle(44, 46, 4)
    dirt.fillCircle(30, 52, 3)
    dirt.generateTexture("story_ground", 64, 64)
    dirt.destroy()
  }

  if (!scene.textures.exists("story_ground_ice")) {
    const ice = scene.make.graphics({ x: 0, y: 0 })
    ice.fillStyle(0x8fb8d4, 1)
    ice.fillRect(0, 0, 64, 64)
    ice.fillStyle(0xd8eefc, 1)
    ice.fillRect(0, 0, 64, 14)
    ice.fillStyle(0xb8d8ee, 1)
    ice.fillTriangle(8, 14, 22, 14, 15, 28)
    ice.fillTriangle(36, 14, 52, 14, 44, 30)
    ice.fillStyle(0xf4fbff, 0.7)
    ice.fillRect(0, 0, 64, 5)
    ice.generateTexture("story_ground_ice", 64, 64)
    ice.destroy()
  }

  if (!scene.textures.exists("story_hedge")) {
    const hedge = scene.make.graphics({ x: 0, y: 0 })
    hedge.fillStyle(0x35532c, 1)
    hedge.fillRect(8, 18, 24, 46)
    hedge.fillStyle(0x4d6f3d, 1)
    hedge.fillEllipse(20, 14, 36, 26)
    hedge.fillEllipse(8, 30, 22, 20)
    hedge.fillEllipse(32, 34, 24, 22)
    hedge.fillStyle(0x6f8f52, 1)
    hedge.fillEllipse(18, 10, 16, 12)
    hedge.generateTexture("story_hedge", 40, 64)
    hedge.destroy()
  }

  if (!scene.textures.exists("story_exit")) {
    const hole = scene.make.graphics({ x: 0, y: 0 })
    hole.fillStyle(0x5a4330, 1)
    hole.fillEllipse(40, 52, 74, 50)
    hole.fillStyle(0x241810, 1)
    hole.fillEllipse(40, 54, 50, 34)
    hole.fillStyle(0x7a6248, 1)
    hole.fillEllipse(40, 40, 60, 18)
    hole.generateTexture("story_exit", 80, 90)
    hole.destroy()
  }

  if (!scene.textures.exists("story_flag")) {
    const flag = scene.make.graphics({ x: 0, y: 0 })
    flag.fillStyle(0x6a4a32, 1)
    flag.fillRect(8, 2, 5, 78)
    flag.fillStyle(0x4a3224, 1)
    flag.fillCircle(10, 78, 6)
    flag.fillStyle(0xd45c4c, 1)
    flag.fillTriangle(13, 6, 46, 22, 13, 36)
    flag.fillStyle(0xf0dcc4, 1)
    flag.fillTriangle(13, 10, 36, 22, 13, 28)
    flag.generateTexture("story_flag", 48, 84)
    flag.destroy()
  }

  if (!scene.textures.exists("story_pool")) {
    const poolGfx = scene.make.graphics({ x: 0, y: 0 })
    poolGfx.fillStyle(0x5fb4d6, 1)
    poolGfx.fillEllipse(40, 20, 74, 30)
    poolGfx.fillStyle(0x9fdcf0, 0.8)
    poolGfx.fillEllipse(40, 16, 54, 16)
    poolGfx.fillStyle(0xe8f8ff, 0.7)
    poolGfx.fillEllipse(28, 14, 18, 8)
    poolGfx.generateTexture("story_pool", 80, 36)
    poolGfx.destroy()
  }

  if (!scene.textures.exists("story_bridge")) {
    const bridge = scene.make.graphics({ x: 0, y: 0 })
    bridge.fillStyle(0xb8c8d4, 1)
    bridge.fillRoundedRect(0, 6, 64, 14, 3)
    bridge.fillStyle(0xd8e4ee, 1)
    bridge.fillRect(4, 8, 12, 8)
    bridge.fillRect(24, 8, 12, 8)
    bridge.fillRect(44, 8, 12, 8)
    bridge.lineStyle(2, 0x8aa0b0, 0.9)
    bridge.lineBetween(4, 0, 8, 8)
    bridge.lineBetween(60, 0, 56, 8)
    bridge.generateTexture("story_bridge", 64, 22)
    bridge.destroy()
  }

  if (!scene.textures.exists("story_gale")) {
    const gale = scene.make.graphics({ x: 0, y: 0 })
    gale.fillStyle(0xd7e7f4, 0.28)
    gale.fillRect(8, 0, 64, 240)
    gale.fillStyle(0xf4fbff, 0.42)
    gale.fillEllipse(40, 30, 70, 36)
    gale.fillEllipse(28, 78, 62, 32)
    gale.fillEllipse(48, 128, 74, 34)
    gale.fillEllipse(32, 178, 66, 30)
    gale.fillEllipse(44, 220, 70, 32)
    gale.generateTexture("story_gale", 80, 240)
    gale.destroy()
  }

  if (!scene.textures.exists("story_gale_cloud")) {
    const cloud = scene.make.graphics({ x: 0, y: 0 })
    cloud.fillStyle(0xf7fbff, 0.9)
    cloud.fillEllipse(28, 18, 40, 18)
    cloud.fillEllipse(16, 20, 22, 14)
    cloud.fillEllipse(40, 20, 24, 14)
    cloud.generateTexture("story_gale_cloud", 56, 36)
    cloud.destroy()
  }

  if (!scene.textures.exists("story_gale_ice")) {
    const ice = scene.make.graphics({ x: 0, y: 0 })
    ice.fillStyle(0xd7f2ff, 1)
    ice.fillTriangle(12, 2, 2, 22, 22, 22)
    ice.fillStyle(0xffffff, 0.85)
    ice.fillTriangle(12, 6, 7, 18, 16, 18)
    ice.generateTexture("story_gale_ice", 24, 24)
    ice.destroy()
  }

  if (!scene.textures.exists("story_gale_snow")) {
    const snow = scene.make.graphics({ x: 0, y: 0 })
    snow.fillStyle(0xffffff, 0.95)
    snow.fillCircle(6, 6, 5)
    snow.fillStyle(0xe7f6ff, 0.8)
    snow.fillCircle(6, 6, 2)
    snow.generateTexture("story_gale_snow", 12, 12)
    snow.destroy()
  }

  if (!scene.textures.exists("story_log")) {
    const log = scene.make.graphics({ x: 0, y: 0 })
    log.fillStyle(0x8b5a2b, 1)
    log.fillRoundedRect(0, 4, 64, 24, 10)
    log.fillStyle(0xa8733a, 1)
    log.fillRoundedRect(4, 8, 56, 10, 6)
    log.generateTexture("story_log", 64, 32)
    log.destroy()
  }

  if (!scene.textures.exists("story_tiger")) {
    const tiger = scene.make.graphics({ x: 0, y: 0 })
    tiger.fillStyle(0xe2953a, 1)
    tiger.fillRoundedRect(18, 14, 70, 26, 10)
    tiger.fillStyle(0x2a2010, 1)
    tiger.fillRect(34, 16, 5, 22)
    tiger.fillRect(50, 16, 5, 22)
    tiger.fillRect(66, 16, 5, 22)
    tiger.fillStyle(0xe8a84a, 1)
    tiger.fillCircle(22, 18, 14)
    tiger.fillStyle(0xd48430, 1)
    tiger.fillEllipse(14, 6, 7, 10)
    tiger.fillEllipse(28, 6, 7, 10)
    tiger.fillStyle(0xf0b868, 1)
    tiger.fillEllipse(14, 7, 3, 5)
    tiger.fillEllipse(28, 7, 3, 5)
    tiger.fillStyle(0x2a2010, 1)
    tiger.fillCircle(16, 16, 2)
    tiger.fillStyle(0xc45a2a, 1)
    tiger.fillTriangle(6, 20, 0, 22, 8, 24)
    tiger.fillStyle(0xd48430, 1)
    tiger.fillRect(28, 38, 8, 8)
    tiger.fillRect(58, 38, 8, 8)
    tiger.fillRect(74, 38, 8, 8)
    tiger.generateTexture("story_tiger", 100, 48)
    tiger.destroy()
  }

  if (!scene.textures.exists("story_cart")) {
    const cart = scene.make.graphics({ x: 0, y: 0 })
    cart.fillStyle(0x8b5a2b, 1)
    cart.fillRoundedRect(4, 16, 90, 28, 6)
    cart.fillStyle(0xdf8b4c, 1)
    cart.fillEllipse(70, 14, 28, 22)
    cart.fillStyle(0xf2a35a, 1)
    cart.fillCircle(18, 48, 10)
    cart.fillCircle(78, 48, 10)
    cart.fillStyle(0xe07030, 1)
    cart.fillCircle(62, 10, 4)
    cart.generateTexture("story_cart", 100, 60)
    cart.destroy()
  }

  if (!scene.textures.exists("story_crane")) {
    const crane = scene.make.graphics({ x: 0, y: 0 })
    crane.fillStyle(0xf4f6f8, 1)
    crane.fillEllipse(36, 28, 48, 26)
    crane.fillStyle(0xe8ecf0, 1)
    crane.fillTriangle(10, 28, 0, 18, 16, 22)
    crane.fillTriangle(62, 28, 72, 18, 56, 22)
    crane.fillStyle(0xc04040, 1)
    crane.fillCircle(48, 24, 3)
    crane.fillStyle(0x304050, 1)
    crane.fillCircle(42, 22, 2)
    crane.generateTexture("story_crane", 72, 48)
    crane.destroy()
  }

  if (!scene.textures.exists("story_frost")) {
    const frost = scene.make.graphics({ x: 0, y: 0 })
    frost.fillStyle(0xc8e8ff, 1)
    frost.fillTriangle(2, 8, 44, 4, 44, 12)
    frost.fillStyle(0xf4fbff, 1)
    frost.fillTriangle(10, 8, 40, 6, 40, 10)
    frost.generateTexture("story_frost", 48, 16)
    frost.destroy()
  }

  if (!scene.textures.exists("story_star")) {
    const star = scene.make.graphics({ x: 0, y: 0 })
    star.fillStyle(0xf2e6a4, 1)
    star.fillTriangle(8, 2, 2, 28, 14, 28)
    star.fillStyle(0xfff8d0, 1)
    star.fillTriangle(8, 6, 5, 22, 11, 22)
    star.generateTexture("story_star", 16, 32)
    star.destroy()
  }

  if (scene.textures.exists("chase_fox")) {
    scene.textures.remove("chase_fox")
  }
  const canvas = document.createElement("canvas")
  canvas.width = 160
  canvas.height = 96
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.clearRect(0, 0, 160, 96)
    const flame = (x: number, y: number, rx: number, ry: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, -0.4, 0, Math.PI * 2)
      ctx.fill()
    }
    flame(28, 52, 26, 16, "#c42810")
    flame(40, 48, 22, 14, "#ff5a12")
    flame(54, 44, 16, 11, "#ff9a1a")
    flame(66, 40, 11, 8, "#ffe066")
    ctx.fillStyle = "#c45a2a"
    ctx.beginPath()
    ctx.ellipse(96, 58, 28, 18, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#e8883c"
    ctx.beginPath()
    ctx.ellipse(100, 54, 24, 14, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#fff4dc"
    ctx.beginPath()
    ctx.ellipse(108, 64, 10, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#df8b4c"
    ctx.beginPath()
    ctx.arc(128, 42, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#c45a2a"
    ctx.beginPath()
    ctx.moveTo(118, 28)
    ctx.lineTo(114, 8)
    ctx.lineTo(130, 26)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(132, 26)
    ctx.lineTo(142, 6)
    ctx.lineTo(146, 28)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = "#f2a35a"
    ctx.beginPath()
    ctx.moveTo(120, 26)
    ctx.lineTo(118, 14)
    ctx.lineTo(128, 26)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(134, 25)
    ctx.lineTo(141, 12)
    ctx.lineTo(144, 26)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = "#f0c8a0"
    ctx.beginPath()
    ctx.ellipse(140, 46, 9, 6, 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#2a2010"
    ctx.beginPath()
    ctx.arc(134, 40, 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#3a2010"
    ctx.beginPath()
    ctx.moveTo(148, 46)
    ctx.lineTo(159, 48)
    ctx.lineTo(148, 51)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = "#a84820"
    ctx.fillRect(84, 70, 8, 16)
    ctx.fillRect(104, 70, 8, 16)
    ctx.fillRect(118, 68, 7, 16)
    scene.textures.addCanvas("chase_fox", canvas)
  }

  if (!scene.textures.exists("chase_ember")) {
    const ember = scene.make.graphics({ x: 0, y: 0 })
    ember.fillStyle(0xfff2a0, 1)
    ember.fillCircle(10, 10, 5)
    ember.fillStyle(0xff7a1a, 0.9)
    ember.fillCircle(10, 10, 8)
    ember.fillStyle(0xd04010, 0.55)
    ember.fillCircle(10, 10, 10)
    ember.generateTexture("chase_ember", 20, 20)
    ember.destroy()
  }

  const addStampTexture = (id: string): void => {
    const stamp = stampCanvas(id)
    if (!stamp) {
      return
    }
    if (scene.textures.exists(id)) {
      scene.textures.remove(id)
    }
    scene.textures.addCanvas(id, stamp)
  }

  for (const id of listStoryStampIds()) {
    addStampTexture(id)
  }

  const bakeCopy = (sourceKey: string, destKey: string): void => {
    if (!scene.textures.exists(sourceKey)) {
      return
    }
    const img = scene.textures.get(sourceKey).getSourceImage() as HTMLCanvasElement | HTMLImageElement
    const canvas = document.createElement("canvas")
    canvas.width = img.width || 40
    canvas.height = img.height || 48
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      return
    }
    ctx.drawImage(img, 0, 0)
    if (scene.textures.exists(destKey)) {
      scene.textures.remove(destKey)
    }
    scene.textures.addCanvas(destKey, canvas)
  }

  for (const row of listEnemyKits()) {
    bakeCopy(row.kit.source, row.kit.texture)
  }
  for (const look of listItemLooks()) {
    bakeCopy(look.source, look.texture)
  }

  const workshop = listWorkshopTextures()
  for (const [id, dataUrl] of Object.entries(workshop)) {
    if (!dataUrl.startsWith("data:image")) {
      continue
    }
    if (scene.textures.exists(id)) {
      scene.textures.remove(id)
    }
    scene.textures.addBase64(id, dataUrl)
  }

  bakeHanRage(scene, bakeCopy)
}

function bakeHanRage(
  scene: Phaser.Scene,
  bakeCopy: (sourceKey: string, destKey: string) => void,
): void {
  if (!scene.textures.exists("story_han")) {
    return
  }
  bakeCopy("story_han", "story_han_0")
  const tints = [0x9eb4c8, 0x7a98b8, 0x5a6a98, 0x2a2848]
  const src = scene.textures.get("story_han").getSourceImage() as HTMLCanvasElement | HTMLImageElement
  tints.forEach((tint, i) => {
    const destKey = `story_han_${i + 1}`
    const canvas = document.createElement("canvas")
    canvas.width = src.width || 80
    canvas.height = src.height || 120
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      return
    }
    ctx.drawImage(src, 0, 0)
    ctx.globalCompositeOperation = "multiply"
    ctx.fillStyle = `#${tint.toString(16).padStart(6, "0")}`
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = "destination-in"
    ctx.drawImage(src, 0, 0)
    if (scene.textures.exists(destKey)) {
      scene.textures.remove(destKey)
    }
    scene.textures.addCanvas(destKey, canvas)
  })
}
