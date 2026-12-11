import type { AccessoryOption, EarsOption, FurOption } from "../core/save"

export type BunnyCosmetics = {
  fur: FurOption
  ears: EarsOption
  accessory: AccessoryOption
}

export type BunnyMotion = {
  /** Horizontal mochi squash/stretch around 1. */
  squashX?: number
  /** Vertical mochi squash/stretch around 1 (anchored at base). */
  squashY?: number
  /** Positive sweeps ears backward; negative flares them up. */
  earBack?: number
  /** Positive spreads ears outward (airborne/glide or idle twitch). */
  earSpread?: number
  /** Horizontal relative airflow (negative when moving right or facing right into wind). */
  windX?: number
  /** High-frequency fur/scarf/ear-tip flutter intensity (0..1.4). */
  flutter?: number
  /** Clock in seconds for subtle secondary oscillation. */
  time?: number
  /** Closed-eye happy blink frame. */
  blink?: boolean
  /** 1 facing right (default), -1 facing left (for Canvas 2D callers; Phaser flips the sprite). */
  facing?: number
}

export type SampleBunnyMotionInput = {
  vx?: number
  vy?: number
  onFloor?: boolean
  dashing?: boolean
  gliding?: boolean
  windX?: number
  time: number
  reducedMotion?: boolean
  facing?: number
}

type CoatPalette = {
  top: string
  base: string
  shade: string
  ruff: string
  inner: string
  innerDeep: string
  edge: string
  blush: string
  nose: string
}

const COATS: Record<FurOption, CoatPalette> = {
  cream: {
    top: "#fffefb",
    base: "#fbf2e4",
    shade: "#ead7be",
    ruff: "#ffffff",
    inner: "#f4b8ae",
    innerDeep: "#df9389",
    edge: "rgba(138, 108, 82, 0.30)",
    blush: "rgba(247, 152, 146, 0.56)",
    nose: "#e88d8e",
  },
  brown: {
    top: "#e5c8ab",
    base: "#cfa987",
    shade: "#b08764",
    ruff: "#f7eadb",
    inner: "#e09f90",
    innerDeep: "#bf7a6b",
    edge: "rgba(86, 58, 38, 0.36)",
    blush: "rgba(235, 132, 122, 0.50)",
    nose: "#c96f6c",
  },
  gray: {
    top: "#e8ecf2",
    base: "#cbd1db",
    shade: "#a7b0be",
    ruff: "#f8faff",
    inner: "#e6b0bc",
    innerDeep: "#c78b98",
    edge: "rgba(74, 84, 100, 0.34)",
    blush: "rgba(238, 152, 168, 0.48)",
    nose: "#d68494",
  },
  "moon-white": {
    top: "#ffffff",
    base: "#f2f8ff",
    shade: "#d5e5f7",
    ruff: "#ffffff",
    inner: "#d8ccf2",
    innerDeep: "#b6a4de",
    edge: "rgba(96, 122, 158, 0.28)",
    blush: "rgba(236, 166, 204, 0.52)",
    nose: "#df96b4",
  },
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/** Derives smooth mochi squash, ear bend, and wind trail from velocity and state. */
export function sampleBunnyMotion(input: SampleBunnyMotionInput): BunnyMotion {
  const facing = (input.facing ?? 1) < 0 ? -1 : 1
  if (input.reducedMotion) {
    return {
      squashX: 1,
      squashY: 1,
      earBack: 0,
      earSpread: 0,
      windX: 0,
      flutter: 0,
      time: 0,
      blink: false,
      facing,
    }
  }

  const t = input.time
  const vx = input.vx ?? 0
  const vy = input.vy ?? 0
  const onFloor = input.onFloor ?? true
  const speedX = Math.abs(vx)
  // Relative airflow in local facing-right space (negative streams backward toward tail).
  const relAir = clamp(-(vx * facing) / 340 + ((input.windX ?? 0) * facing) / 260, -1.2, 0.8)

  if (input.dashing) {
    return {
      squashX: 1.1,
      squashY: 0.91,
      earBack: 0.74,
      earSpread: -0.06,
      windX: -1.05,
      flutter: 1.1,
      time: t,
      blink: false,
      facing,
    }
  }

  if (!onFloor) {
    if (input.gliding || vy > 40) {
      const fallFactor = clamp(vy / 420, 0.15, 1)
      return {
        squashX: 1 + 0.03 * fallFactor,
        squashY: 1 - 0.03 * fallFactor,
        earBack: -0.14 * fallFactor + clamp(-relAir * 0.28, -0.15, 0.4),
        earSpread: (input.gliding ? 0.44 : 0.26) * fallFactor,
        windX: clamp(relAir - 0.18, -1.1, 0.5),
        flutter: input.gliding ? 0.85 : 0.55,
        time: t,
        blink: false,
        facing,
      }
    }
    const riseFactor = clamp(-vy / 460, 0.1, 1)
    return {
      squashX: 1 - 0.05 * riseFactor,
      squashY: 1 + 0.06 * riseFactor,
      earBack: 0.32 * riseFactor + clamp(-relAir * 0.25, 0, 0.35),
      earSpread: 0.05,
      windX: clamp(relAir - 0.12, -1, 0.4),
      flutter: 0.45,
      time: t,
      blink: false,
      facing,
    }
  }

  if (speedX > 24) {
    const stride = Math.sin(t * 14)
    const runRatio = clamp(speedX / 280, 0.15, 1)
    return {
      squashX: 1 - stride * 0.035 * runRatio,
      squashY: 1 + stride * 0.04 * runRatio,
      earBack: 0.26 * runRatio + stride * 0.08 * runRatio,
      earSpread: 0.06 - stride * 0.05,
      windX: clamp(relAir, -1, 0.4),
      flutter: 0.45 + 0.35 * runRatio,
      time: t,
      blink: false,
      facing,
    }
  }

  // Calm idle breathing, soft breeze, occasional ear twitch and blink
  const breath = Math.sin(t * 2.3)
  const breeze = 0.12 + 0.1 * Math.sin(t * 1.6) + clamp(-relAir, -0.4, 0.8)
  const twitchMod = ((t % 4.6) + 4.6) % 4.6
  const blinkMod = ((t % 5.1) + 5.1) % 5.1
  return {
    squashX: 1 - breath * 0.014,
    squashY: 1 + breath * 0.016,
    earBack: breeze * 0.24,
    earSpread: twitchMod > 4.36 && twitchMod < 4.52 ? 0.18 : 0,
    windX: -breeze,
    flutter: 0.25 + Math.abs(breeze) * 0.35,
    time: t,
    blink: blinkMod > 4.92 && blinkMod < 5.07,
    facing,
  }
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  rot = 0,
): void {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
  ctx.fill()
}

function drawSoftPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fill: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, -wid)
  ctx.bezierCurveTo(len * 0.55, -wid * 0.95, len, -wid * 0.45, len, 0)
  ctx.bezierCurveTo(len, wid * 0.45, len * 0.55, wid * 0.95, 0, wid)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawUprightOrTuftedEar(
  ctx: CanvasRenderingContext2D,
  c: CoatPalette,
  ears: EarsOption,
  earBack: number,
  earSpread: number,
  windX: number,
  flutter: number,
  sec: number,
  side: -1 | 1,
): void {
  if (ears === "lop") return
  ctx.save()
  const isTuft = ears === "tufted"
  const earW = 5.9
  const L = isTuft ? 16.4 : 18.2
  const baseRot =
    side * (0.16 + earSpread * 0.42) - earBack * (side === 1 ? 0.58 : 0.7) + windX * 0.2
  const tipBend =
    -earBack * 0.32 + windX * 0.22 + Math.sin(sec * 9.5 + side * 1.3) * flutter * 0.07
  ctx.translate(side * 7.2, -10.8)
  ctx.rotate(baseRot)

  const tipX = tipBend * 7.2
  const traceEar = (pad: number): void => {
    const w = earW + pad
    const l = L + pad
    ctx.beginPath()
    ctx.moveTo(-w * 0.82, 2.5)
    ctx.bezierCurveTo(-w * 1.12, -l * 0.48, tipX - w * 0.78, -l * 0.98, tipX, -l)
    ctx.bezierCurveTo(tipX + w * 0.78, -l * 0.98, w * 1.12, -l * 0.48, w * 0.82, 2.5)
    ctx.closePath()
  }

  ctx.fillStyle = c.edge
  traceEar(0.75)
  ctx.fill()

  const eg = ctx.createLinearGradient(0, -L, 0, 2.5)
  eg.addColorStop(0, c.top)
  eg.addColorStop(0.65, c.base)
  eg.addColorStop(1, c.shade)
  ctx.fillStyle = eg
  traceEar(0)
  ctx.fill()

  const ig = ctx.createLinearGradient(0, -L * 0.86, 0, 0.5)
  ig.addColorStop(0, c.inner)
  ig.addColorStop(1, c.innerDeep)
  ctx.fillStyle = ig
  ctx.beginPath()
  ctx.moveTo(-earW * 0.4, 1.5)
  ctx.bezierCurveTo(
    -earW * 0.56,
    -L * 0.44,
    tipX * 0.88 - earW * 0.38,
    -L * 0.83,
    tipX * 0.88,
    -L * 0.85,
  )
  ctx.bezierCurveTo(
    tipX * 0.88 + earW * 0.38,
    -L * 0.83,
    earW * 0.56,
    -L * 0.44,
    earW * 0.4,
    1.5,
  )
  ctx.closePath()
  ctx.fill()

  if (isTuft) {
    drawSoftPuff(ctx, tipX, -L + 0.8, 5, 2.3, -Math.PI * 0.5 + tipBend * 0.8, c.top)
    drawSoftPuff(ctx, tipX - 1.4, -L + 1.5, 3.6, 1.7, -Math.PI * 0.68 + tipBend * 0.8, c.ruff)
  }
  ctx.restore()
}

function drawLopEar(
  ctx: CanvasRenderingContext2D,
  c: CoatPalette,
  earSpread: number,
  windX: number,
  flutter: number,
  sec: number,
  side: -1 | 1,
): void {
  ctx.save()
  const swing =
    side * (0.14 + earSpread * 0.55) + windX * 0.42 + Math.sin(sec * 8.5 + side) * flutter * 0.05
  ctx.translate(side * 14, -7)
  ctx.rotate(swing)
  const ex = side * 3.4
  const ey = 9.4
  const rx = 5.3
  const ry = 11
  ellipse(ctx, ex, ey, rx + 0.65, ry + 0.65, c.edge, -side * 0.18)
  const lg = ctx.createLinearGradient(0, -2, 0, ey + ry)
  lg.addColorStop(0, c.top)
  lg.addColorStop(0.6, c.base)
  lg.addColorStop(1, c.shade)
  ellipse(ctx, ex, ey, rx, ry, lg, -side * 0.18)
  ellipse(ctx, ex - side * 0.5, ey + 1.4, rx * 0.44, ry * 0.5, c.inner, -side * 0.18)
  ctx.restore()
}

function drawCuteEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  blink: boolean,
): void {
  const rx = 3
  const ry = 3.3
  ctx.save()
  ctx.translate(x, y)
  if (blink) {
    ctx.strokeStyle = "#462d20"
    ctx.lineWidth = 1.5
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.arc(0, 0.4, rx * 1.02, 0.18, Math.PI - 0.18)
    ctx.stroke()
    ctx.restore()
    return
  }
  ellipse(ctx, 0, 0, rx, ry, "#2d1a12")
  const ig = ctx.createRadialGradient(0.2, ry * 0.35, 0.2, 0, ry * 0.2, rx * 0.95)
  ig.addColorStop(0, "#8c5434")
  ig.addColorStop(0.65, "#4a2c1d")
  ig.addColorStop(1, "rgba(45, 26, 18, 0)")
  ellipse(ctx, 0, 0.2, rx * 0.88, ry * 0.85, ig)
  ctx.strokeStyle = "#22130d"
  ctx.lineWidth = 0.85
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.arc(0, 0.2, rx * 0.98, Math.PI * 1.12, Math.PI * 1.9)
  ctx.stroke()
  ellipse(ctx, -rx * 0.34, -ry * 0.34, rx * 0.4, ry * 0.36, "#ffffff", -0.2)
  ellipse(ctx, rx * 0.32, ry * 0.34, rx * 0.18, ry * 0.16, "rgba(255, 246, 230, 0.88)")
  ctx.restore()
}

function drawBlush(ctx: CanvasRenderingContext2D, x: number, y: number, col: string): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, 3.1 / 4.8)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 4.8)
  g.addColorStop(0, col)
  g.addColorStop(1, "rgba(247, 152, 146, 0)")
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, 4.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function drawBunny(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cosmetics: BunnyCosmetics,
  motion: BunnyMotion = {},
): void {
  const c = COATS[cosmetics.fur] ?? COATS.cream
  const sx = motion.squashX ?? 1
  const sy = motion.squashY ?? 1
  const earBack = motion.earBack ?? 0
  const earSpread = motion.earSpread ?? 0
  const windX = motion.windX ?? 0
  const flutter = motion.flutter ?? 0
  const sec = motion.time ?? 0
  const blink = motion.blink ?? false
  const facing = (motion.facing ?? 1) < 0 ? -1 : 1

  ctx.save()
  ctx.translate(x, y)
  if (facing < 0) {
    ctx.scale(-1, 1)
  }

  // Soft ground shadow under the mochi ball
  ellipse(ctx, 0, 18.2, 18.8 * sx, 5.6, "rgba(28, 44, 30, 0.18)")

  // Anchor vertical squash/stretch to the bottom of the mochi ball (y = 17.5)
  ctx.translate(0, 17.5)
  ctx.scale(sx, sy)
  ctx.translate(0, -17.5)

  // 1. Round fluffy cotton pom-pom tail nestled cleanly at the back hip
  const tx = -15.6 + windX * 1.4
  const ty = 11.4 - Math.abs(windX) * 0.6
  ellipse(ctx, tx, ty, 5.4, 5.2, c.edge)
  ellipse(ctx, tx, ty, 4.8, 4.6, c.ruff)

  // 2. Upright / tufted plush ears behind the mochi crown
  drawUprightOrTuftedEar(ctx, c, cosmetics.ears, earBack, earSpread, windX, flutter, sec, -1)
  drawUprightOrTuftedEar(ctx, c, cosmetics.ears, earBack, earSpread, windX, flutter, sec, 1)

  // 3. Pure one-piece Squishy Mochi Ball body (smooth round snow-bunny dome, no extra extremities)
  const traceMochiBall = (pad: number): void => {
    const topY = -13.4 - pad
    const botY = 17.4 + pad
    const topW = 14.8 + pad
    const botW = 19.6 + pad
    ctx.beginPath()
    ctx.moveTo(0, topY)
    ctx.bezierCurveTo(topW, topY, botW * 1.02, -1.5, botW, 7.2)
    ctx.bezierCurveTo(botW * 0.98, botY * 0.97, 11.5, botY, 0, botY)
    ctx.bezierCurveTo(-11.5, botY, -botW * 0.98, botY * 0.97, -botW, 7.2)
    ctx.bezierCurveTo(-botW * 1.02, -1.5, -topW, topY, 0, topY)
    ctx.closePath()
  }
  ctx.fillStyle = c.edge
  traceMochiBall(0.75)
  ctx.fill()

  const mg = ctx.createRadialGradient(-3, -5.5, 2, 0, 3.5, 23)
  mg.addColorStop(0, c.top)
  mg.addColorStop(0.7, c.base)
  mg.addColorStop(1, c.shade)
  ctx.fillStyle = mg
  traceMochiBall(0)
  ctx.fill()

  // Soft warm tummy highlight & subtle sweeping crown fluff curl
  ellipse(ctx, 0, 10.6, 10.5, 5.4, c.ruff)
  drawSoftPuff(ctx, -0.8, -13, 3.8, 1.5, -0.32 + windX * 0.3, c.top)

  // Holland-lop ears drape softly outside the smooth mochi cheeks
  if (cosmetics.ears === "lop") {
    drawLopEar(ctx, c, earSpread, windX, flutter, sec, -1)
    drawLopEar(ctx, c, earSpread, windX, flutter, sec, 1)
  }

  // 4. Low-set wide glossy mochi face (Kindchenschema)
  drawBlush(ctx, -12, 5.2, c.blush)
  drawBlush(ctx, 12, 5.2, c.blush)
  drawCuteEye(ctx, -7.5, 2, blink)
  drawCuteEye(ctx, 7.5, 2, blink)

  // Tiny rosy heart nose + sweet ω smile tucked right between the lower eyes
  const ny = 4.1
  ctx.fillStyle = c.nose
  ctx.beginPath()
  ctx.moveTo(0, ny + 1.45)
  ctx.bezierCurveTo(-2.2, ny - 0.3, -1.8, ny - 1.6, 0, ny - 1.05)
  ctx.bezierCurveTo(1.8, ny - 1.6, 2.2, ny - 0.3, 0, ny + 1.45)
  ctx.fill()

  ctx.strokeStyle = "rgba(105, 72, 62, 0.60)"
  ctx.lineWidth = 0.95
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.moveTo(-2.8, ny + 2.35)
  ctx.quadraticCurveTo(-1.35, ny + 3.6, 0, ny + 2.25)
  ctx.quadraticCurveTo(1.35, ny + 3.6, 2.8, ny + 2.35)
  ctx.stroke()

  // 5. Dynamic accessories
  if (cosmetics.accessory === "scarf") {
    const neckY = 13.8
    const neckW = 14.2
    const strong = Math.abs(windX) > 0.35
    const knotX = strong ? -(neckW * 0.62) : neckW * 0.58
    const f2 = Math.sin(sec * 10.5 - 1.1) * flutter * 3.1
    const endX = knotX + windX * 13 + (strong ? -3.2 : 2) + f2 * 0.5
    const endY = neckY + 8.4 - Math.min(7.5, Math.abs(windX) * 6.4) + (strong ? f2 * 0.5 : 0)
    ctx.strokeStyle = "#c8553d"
    ctx.lineWidth = 4.2
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.moveTo(knotX, neckY + 0.6)
    ctx.quadraticCurveTo((knotX + endX) * 0.5, neckY + 4.4, endX, endY)
    ctx.stroke()

    ctx.strokeStyle = "#bd4e36"
    ctx.lineWidth = 4.4
    ctx.beginPath()
    ctx.moveTo(-neckW * 0.8, neckY - 0.8)
    ctx.quadraticCurveTo(0, neckY + 2.4, neckW * 0.8, neckY - 0.8)
    ctx.stroke()
    ctx.strokeStyle = "#e87458"
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(-neckW * 0.78, neckY - 1.1)
    ctx.quadraticCurveTo(0, neckY + 1.9, neckW * 0.78, neckY - 1.1)
    ctx.stroke()
    ellipse(ctx, knotX, neckY + 0.6, 2.6, 2.3, "#f0856a")
  } else if (cosmetics.accessory === "lantern") {
    const swing = windX * 0.5 + Math.sin(sec * 5) * (0.09 + flutter * 0.13)
    ctx.save()
    ctx.translate(18, 0)
    ctx.rotate(swing)
    ctx.strokeStyle = "#8b6914"
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 6)
    ctx.stroke()
    const lg = ctx.createRadialGradient(0, 11, 1, 0, 11, 12.5)
    lg.addColorStop(0, "rgba(255, 240, 170, 0.85)")
    lg.addColorStop(0.5, "rgba(245, 185, 76, 0.32)")
    lg.addColorStop(1, "rgba(245, 160, 50, 0)")
    ellipse(ctx, 0, 11, 12.5, 12.5, lg)
    ellipse(ctx, 0, 11, 4.8, 5.6, "#f5cb62")
    ellipse(ctx, 0, 11, 2.3, 3, "#fff7d1")
    ctx.restore()
  } else if (cosmetics.accessory === "blossom") {
    const bx = -10.8
    const by = -11
    for (let p = 0; p < 5; p++) {
      const a = (p * Math.PI * 2) / 5
      ellipse(ctx, bx + Math.cos(a) * 2.5, by + Math.sin(a) * 2.5, 2.2, 2.2, "#f7b2c6")
    }
    ellipse(ctx, bx, by, 1.5, 1.5, "#ffe89e")
  } else if (cosmetics.accessory === "osmanthus") {
    const bx = 10.8
    const by = -11
    for (let p = 0; p < 5; p++) {
      const a = (p * Math.PI * 2) / 5
      ellipse(ctx, bx + Math.cos(a) * 2.4, by + Math.sin(a) * 2.4, 2.1, 2.1, "#f5d469")
    }
    ellipse(ctx, bx, by, 1.4, 1.4, "#ff9e2c")
  } else if (cosmetics.accessory === "moon-helmet") {
    const topY = -13.4
    ellipse(ctx, 0, topY + 2.2, 15.2, 7.2, "#cfdbe9")
    ctx.fillStyle = "#b0c0d2"
    ctx.fillRect(-12, topY + 3.2, 24, 5.4)
    ctx.fillStyle = "#93a3b5"
    ctx.fillRect(-1.6, topY - 8.5, 3.2, 10)
    ellipse(ctx, 4.2, topY - 12.5, 6.6, 6.6, "#f5f9ff")
    ellipse(ctx, -1, topY - 12.5, 5, 5, c.base)
  }

  ctx.restore()
}
