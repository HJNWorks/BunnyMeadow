import {
  buildStarSpecs,
  clientToTitleArtUv,
  healSkyPixels,
  isPointInPond,
  PAVILION_WINDOWS,
  quadPoint,
  starTrajectoryPoint,
  TITLE_ART_H,
  TITLE_ART_W,
  WATER_POLY,
} from "./titleArtSky"

type PreparedArt = {
  raw: HTMLCanvasElement
  clean: HTMLCanvasElement
  warmGlow: HTMLCanvasElement
  moonGlow: HTMLCanvasElement
  sunGlow: HTMLCanvasElement
}

type Blossom = {
  sx: number
  sy: number
  c1x: number
  c1y: number
  c2x: number
  c2y: number
  ex: number
  ey: number
  toPond: boolean
  t: number
  speed: number
  size: number
  rot: number
  rotSpeed: number
  tumble: number
  tumbleSpeed: number
  swayAmp: number
  swayFreq: number
}

type Ripple = { nx: number; ny: number; age: number; dur: number; maxR: number }
type Mote = { isFirefly: boolean; nx: number; ny: number; vx: number; vy: number; r: number; phase: number }
type ShootingStar = { x0: number; y0: number; dx: number; dy: number; t: number; dur: number }

let preparedPromise: Promise<PreparedArt | null> | null = null

function makeGlowSprite(size: number, stops: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = size
  c.height = size
  const gctx = c.getContext("2d")
  if (!gctx) return c
  const r = size / 2
  const grad = gctx.createRadialGradient(r, r, 0, r, r, r)
  for (const [pos, col] of stops) grad.addColorStop(pos, col)
  gctx.fillStyle = grad
  gctx.fillRect(0, 0, size, size)
  return c
}

function loadPreparedArt(): Promise<PreparedArt | null> {
  if (preparedPromise) return preparedPromise
  preparedPromise = new Promise((resolve) => {
    const img = new Image()
    img.decoding = "async"
    img.onload = () => {
      const build = (): void => {
        const raw = document.createElement("canvas")
        raw.width = TITLE_ART_W
        raw.height = TITLE_ART_H
        const rawCtx = raw.getContext("2d")
        const clean = document.createElement("canvas")
        clean.width = TITLE_ART_W
        clean.height = TITLE_ART_H
        const cleanCtx = clean.getContext("2d")
        if (!rawCtx || !cleanCtx) {
          resolve(null)
          return
        }
        rawCtx.drawImage(img, 0, 0, TITLE_ART_W, TITLE_ART_H)
        cleanCtx.drawImage(img, 0, 0, TITLE_ART_W, TITLE_ART_H)
        const sx0 = Math.floor(0.545 * TITLE_ART_W)
        const sy0 = 0
        const sw = Math.ceil(0.32 * TITLE_ART_W)
        const sh = Math.ceil(0.46 * TITLE_ART_H)
        const imgData = cleanCtx.getImageData(sx0, sy0, sw, sh)
        healSkyPixels(imgData.data, sw, sh, sx0, sy0)
        cleanCtx.putImageData(imgData, sx0, sy0)

        resolve({
          raw,
          clean,
          warmGlow: makeGlowSprite(256, [
            [0, "rgba(255, 244, 196, 0.95)"],
            [0.22, "rgba(255, 196, 98, 0.62)"],
            [0.55, "rgba(240, 134, 52, 0.20)"],
            [1, "rgba(240, 120, 40, 0)"],
          ]),
          moonGlow: makeGlowSprite(256, [
            [0, "rgba(255, 250, 224, 0.65)"],
            [0.35, "rgba(225, 236, 255, 0.28)"],
            [0.7, "rgba(165, 198, 245, 0.09)"],
            [1, "rgba(140, 180, 240, 0)"],
          ]),
          sunGlow: makeGlowSprite(256, [
            [0, "rgba(255, 232, 168, 0.55)"],
            [0.45, "rgba(255, 192, 112, 0.22)"],
            [1, "rgba(255, 175, 95, 0)"],
          ]),
        })
      }
      if (typeof img.decode === "function") {
        void img.decode().then(build).catch(build)
      } else {
        build()
      }
    }
    img.onerror = () => resolve(null)
    img.src = `${import.meta.env.BASE_URL}title-art.webp`
  })
  return preparedPromise
}

function cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
}

function flameNoise(t: number, seed: number): number {
  return (
    0.5 +
    0.26 * Math.sin(t * 2.7 + seed) +
    0.15 * Math.sin(t * 6.3 + seed * 2.1) +
    0.09 * Math.sin(t * 12.1 + seed * 3.7)
  )
}

function spawnBlossom(initialProgress = -1): Blossom {
  const toPond = Math.random() < 0.62
  return {
    sx: 0.76 + (Math.random() - 0.5) * 0.06,
    sy: 0.06 + Math.random() * 0.1,
    c1x: 0.57 + Math.random() * 0.1,
    c1y: 0.05 + Math.random() * 0.12,
    c2x: 0.66 + Math.random() * 0.18,
    c2y: 0.42 + Math.random() * 0.18,
    ex: toPond ? 0.64 + Math.random() * 0.26 : 0.54 + Math.random() * 0.16,
    ey: toPond ? 0.83 + Math.random() * 0.13 : 0.36 + Math.random() * 0.18,
    toPond,
    t: initialProgress >= 0 ? initialProgress : 0,
    speed: 0.055 + Math.random() * 0.035,
    size: 5.2 + Math.random() * 3.8,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 2.2,
    tumble: Math.random() * Math.PI * 2,
    tumbleSpeed: 1.8 + Math.random() * 1.6,
    swayAmp: 0.006 + Math.random() * 0.008,
    swayFreq: 5 + Math.random() * 4,
  }
}

function drawOsmanthusFlower(
  ctx: CanvasRenderingContext2D,
  warmGlow: HTMLCanvasElement,
  x: number,
  y: number,
  r: number,
  rot: number,
  tilt: number,
  alpha: number,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(tilt)))
  ctx.globalAlpha = alpha
  ctx.drawImage(warmGlow, -r * 2.6, -r * 2.6, r * 5.2, r * 5.2)
  ctx.fillStyle = "#ffe074"
  for (let p = 0; p < 5; p++) {
    ctx.save()
    ctx.rotate((p * Math.PI * 2) / 5)
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.58, r * 0.36, r * 0.52, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = "#ffae34"
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function mountTitleArt(container: HTMLElement, options: { reducedMotion: boolean }): () => void {
  if (options.reducedMotion || document.documentElement.classList.contains("a11y-reduced-motion")) {
    return () => {}
  }

  const W = TITLE_ART_W
  const H = TITLE_ART_H
  const canvas = document.createElement("canvas")
  canvas.className = "bm-title-canvas"
  canvas.width = W
  canvas.height = H
  canvas.setAttribute("aria-hidden", "true")
  canvas.dataset.ripples = "0"
  container.prepend(canvas)

  const ctx = canvas.getContext("2d")
  if (!ctx) {
    canvas.remove()
    return () => {}
  }

  const stars = buildStarSpecs()
  const blossoms: Blossom[] = Array.from({ length: 14 }, (_, i) => spawnBlossom(i * 0.04))
  const ripples: Ripple[] = []
  let rippleTotal = 0
  const addRipple = (nx: number, ny: number, maxR = 46): void => {
    ripples.push({ nx, ny, age: 0, dur: 2.6, maxR })
    rippleTotal += 1
    canvas.dataset.ripples = String(rippleTotal)
  }

  const motes: Mote[] = Array.from({ length: 22 }, (_, i) => ({
    isFirefly: i >= 12,
    nx: i >= 12 ? 0.83 + Math.random() * 0.16 : 0.06 + Math.random() * 0.4,
    ny: i >= 12 ? 0.22 + Math.random() * 0.58 : 0.14 + Math.random() * 0.68,
    vx: (Math.random() - 0.5) * 0.008,
    vy: i >= 12 ? -0.01 - Math.random() * 0.01 : -0.003 - Math.random() * 0.005,
    r: i >= 12 ? 1.8 + Math.random() * 1.6 : 1.3 + Math.random() * 1.5,
    phase: Math.random() * 6.28,
  }))

  let disposed = false
  let rafId = 0
  let art: PreparedArt | null = null
  let introStart = 0
  let lastNow = 0
  let shootingStar: ShootingStar | null = null
  let nextShootAt = 6.5
  let crane = { active: false, t: 0 }
  let nextCraneAt = 7.5

  const onPointerDown = (e: PointerEvent): void => {
    const { nx, ny } = clientToTitleArtUv(e.clientX, e.clientY, container.getBoundingClientRect())
    if (isPointInPond(nx, ny)) {
      addRipple(nx, ny, 54)
    }
  }
  container.addEventListener("pointerdown", onPointerDown)

  const renderFrame = (now: number): void => {
    if (disposed || !art || !container.isConnected) return
    if (document.documentElement.classList.contains("a11y-reduced-motion")) {
      canvas.remove()
      disposed = true
      return
    }
    if (document.hidden) {
      rafId = 0
      return
    }

    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000))
    lastNow = now
    const sec = now / 1000
    const introElapsed = now - introStart

    // 1. Base painting with healed sky + Mei's subtle chest/carrot breathing
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 1
    ctx.drawImage(art.clean, 0, 0)

    const meiBreath = Math.sin(sec * 2.2)
    const bx0 = Math.floor(0.157 * W)
    const bw = Math.ceil(0.081 * W)
    const by0 = Math.floor(0.512 * H)
    const by1 = Math.ceil(0.745 * H)
    for (let py = by0; py < by1; py += 2) {
      const envY = Math.sin(((py - by0) / (by1 - by0)) * Math.PI)
      const dy = -meiBreath * 1.4 * envY
      ctx.drawImage(art.raw, bx0, py, bw, 2, bx0, py + dy, bw, 2.2)
    }

    // 2. Water refraction & Chang'e silver Moon Pool ripples
    ctx.save()
    ctx.beginPath()
    WATER_POLY.forEach(([nx, ny], idx) => {
      if (idx === 0) ctx.moveTo(nx * W, ny * H)
      else ctx.lineTo(nx * W, ny * H)
    })
    ctx.closePath()
    ctx.clip()

    const yStart = Math.floor(0.805 * H)
    for (let y = yStart; y < H; y += 2) {
      const depth = (y - yStart) / (H - yStart)
      const amp = 0.7 + depth * 3.1
      const freq = 0.26 - depth * 0.14
      const dx =
        Math.sin(y * freq - sec * 2.6) * amp + Math.sin(y * (freq * 0.55) + sec * 1.7) * (amp * 0.45)
      ctx.drawImage(art.raw, 0, y, W, 2, dx, y, W, 2)
    }

    ctx.globalCompositeOperation = "lighter"
    for (let k = 0; k < 9; k++) {
      const gy = (0.82 + k * 0.019) * H
      const gx = (0.784 + Math.sin(sec * 2.1 + k * 1.6) * 0.016) * W
      const gw = (12 + k * 2.4) * (0.65 + 0.35 * Math.sin(sec * 3.2 + k * 2.3))
      ctx.fillStyle = "rgba(255, 240, 185, 0.16)"
      ctx.beginPath()
      ctx.ellipse(gx, gy, gw, 1.4, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.globalCompositeOperation = "screen"
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i]!
      rp.age += dt
      if (rp.age >= rp.dur) {
        ripples.splice(i, 1)
        continue
      }
      const p = rp.age / rp.dur
      const ease = 1 - (1 - p) * (1 - p)
      for (let ring = 0; ring < 2; ring++) {
        const rpP = Math.max(0, ease - ring * 0.16)
        if (rpP <= 0) continue
        const rx = rp.maxR * rpP
        const ry = rx * 0.3
        const alpha = (1 - p) * (ring === 0 ? 0.65 : 0.38)
        ctx.strokeStyle = `rgba(222, 238, 255, ${alpha})`
        ctx.lineWidth = ring === 0 ? 1.8 : 1.1
        ctx.beginPath()
        ctx.ellipse(rp.nx * W, rp.ny * H, rx, ry, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    ctx.restore()

    // 3. Stars flying in along curved trajectories + constellation twinkle
    ctx.save()
    ctx.globalCompositeOperation = "lighter"
    for (const st of stars) {
      const pt = starTrajectoryPoint(st, introElapsed)
      if (!pt.visible) continue
      if (!pt.settled) {
        const x = pt.nx * W
        const y = pt.ny * H
        const ePrev = 1 - (1 - Math.max(0, pt.local - 0.22)) ** 3
        const eMid = 1 - (1 - Math.max(0, pt.local - 0.11)) ** 3
        const px = quadPoint(st.sx, st.cx, st.tx, ePrev) * W
        const py = quadPoint(st.sy, st.cy, st.ty, ePrev) * H
        const mx = quadPoint(st.sx, st.cx, st.tx, eMid) * W
        const my = quadPoint(st.sy, st.cy, st.ty, eMid) * H

        const grad = ctx.createLinearGradient(px, py, x, y)
        grad.addColorStop(0, "rgba(190, 220, 255, 0)")
        grad.addColorStop(0.55, "rgba(220, 238, 255, 0.42)")
        grad.addColorStop(1, "rgba(255, 248, 215, 0.92)")
        ctx.strokeStyle = grad
        ctx.lineWidth = st.size * 1.05
        ctx.lineCap = "round"
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.quadraticCurveTo(mx, my, x, y)
        ctx.stroke()

        const e = 1 - (1 - pt.local) ** 3
        ctx.fillStyle = "rgba(255, 252, 235, 0.95)"
        ctx.beginPath()
        ctx.arc(x, y, st.size * (1.25 - 0.25 * e), 0, Math.PI * 2)
        ctx.fill()
      } else {
        const settleFlash = Math.max(0, 1 - (pt.local - 1) * 2.5)
        const tw = 0.58 + 0.42 * Math.sin(sec * st.speed + st.phase)
        const r = st.size * (0.85 + 0.3 * tw + settleFlash * 0.7)
        const x = st.tx * W
        const y = st.ty * H
        ctx.fillStyle = `rgba(242, 248, 255, ${0.45 + 0.5 * tw})`
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
        if (st.size >= 2 || settleFlash > 0.1) {
          const sp = r * (2.3 + settleFlash * 2.5)
          ctx.strokeStyle = `rgba(235, 245, 255, ${0.22 * tw + settleFlash * 0.4})`
          ctx.lineWidth = 0.9
          ctx.beginPath()
          ctx.moveTo(x - sp, y)
          ctx.lineTo(x + sp, y)
          ctx.moveTo(x, y - sp)
          ctx.lineTo(x, y + sp)
          ctx.stroke()
        }
      }
    }

    nextShootAt -= dt
    if (nextShootAt <= 0 && introElapsed > 2400) {
      shootingStar = {
        x0: 0.6 + Math.random() * 0.14,
        y0: 0.02 + Math.random() * 0.07,
        dx: -0.09 - Math.random() * 0.05,
        dy: 0.07 + Math.random() * 0.05,
        t: 0,
        dur: 0.75,
      }
      nextShootAt = 9 + Math.random() * 6
    }
    if (shootingStar) {
      shootingStar.t += dt
      const p = shootingStar.t / shootingStar.dur
      if (p >= 1) {
        shootingStar = null
      } else {
        const hx = (shootingStar.x0 + shootingStar.dx * p) * W
        const hy = (shootingStar.y0 + shootingStar.dy * p) * H
        const tp = Math.max(0, p - 0.28)
        const tx = (shootingStar.x0 + shootingStar.dx * tp) * W
        const ty = (shootingStar.y0 + shootingStar.dy * tp) * H
        const sg = ctx.createLinearGradient(tx, ty, hx, hy)
        sg.addColorStop(0, "rgba(210, 230, 255, 0)")
        sg.addColorStop(1, `rgba(255, 250, 230, ${0.8 * Math.sin(p * Math.PI)})`)
        ctx.strokeStyle = sg
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.lineTo(hx, hy)
        ctx.stroke()
      }
    }
    ctx.restore()

    // 4. Multi-source light emission & weather motes
    ctx.save()
    ctx.globalCompositeOperation = "screen"

    const moonBreath = 0.88 + 0.12 * Math.sin(sec * 0.7)
    ctx.globalAlpha = 0.55 * moonBreath
    ctx.drawImage(art.moonGlow, 0.785 * W - 195, 0.1555 * H - 195, 390, 390)

    const sunPulse = 0.82 + 0.18 * Math.sin(sec * 0.55 + 1.1)
    ctx.globalAlpha = 0.34 * sunPulse
    ctx.drawImage(art.sunGlow, 0.31 * W - 260, 0.3 * H - 220, 520, 440)
    ctx.save()
    ctx.translate(0.27 * W, -0.05 * H)
    for (let ray = 0; ray < 3; ray++) {
      ctx.save()
      ctx.rotate(0.42 + ray * 0.13 + Math.sin(sec * 0.35 + ray) * 0.015)
      const rg = ctx.createLinearGradient(0, 0, 0, 420)
      rg.addColorStop(0, `rgba(255, 224, 150, ${0.11 * sunPulse})`)
      rg.addColorStop(1, "rgba(255, 210, 130, 0)")
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.moveTo(-18, 0)
      ctx.lineTo(18, 0)
      ctx.lineTo(58, 420)
      ctx.lineTo(-58, 420)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()

    const burrowF = flameNoise(sec, 0.4)
    ctx.globalAlpha = 0.42 + 0.28 * burrowF
    ctx.drawImage(art.warmGlow, 0.0578 * W - 92, 0.5567 * H - 92, 184, 184)
    ctx.globalAlpha = 0.22 * burrowF
    ctx.drawImage(art.warmGlow, 0.058 * W - 150, 0.57 * H - 135, 300, 270)

    const lan1 = flameNoise(sec * 0.85, 2.3)
    const lan2 = flameNoise(sec * 0.82, 5.1)
    ctx.globalAlpha = 0.34 + 0.24 * lan1
    ctx.drawImage(art.warmGlow, 0.9172 * W - 130, 0.255 * H - 135, 260, 270)
    ctx.globalAlpha = 0.32 + 0.24 * lan2
    ctx.drawImage(art.warmGlow, 0.9633 * W - 125, 0.3925 * H - 130, 250, 260)

    for (let w = 0; w < PAVILION_WINDOWS.length; w++) {
      const [wx, wy] = PAVILION_WINDOWS[w]!
      const wf = flameNoise(sec * 0.9, w * 1.9)
      ctx.globalAlpha = 0.16 + 0.22 * wf
      ctx.drawImage(art.warmGlow, wx * W - 20, wy * H - 18, 40, 36)
    }

    ctx.globalCompositeOperation = "lighter"
    for (const m of motes) {
      m.nx += (m.vx + Math.sin(sec * 1.1 + m.phase) * 0.004) * dt
      m.ny += m.vy * dt
      if (m.isFirefly && m.ny < 0.12) {
        m.ny = 0.76
        m.nx = 0.83 + Math.random() * 0.15
      } else if (!m.isFirefly && m.ny < 0.1) {
        m.ny = 0.78
        m.nx = 0.06 + Math.random() * 0.38
      }
      const pulse = m.isFirefly
        ? Math.max(0, Math.sin(sec * 2.4 + m.phase)) ** 2
        : 0.45 + 0.45 * Math.sin(sec * 1.3 + m.phase)
      ctx.globalAlpha = m.isFirefly ? 0.85 * pulse : 0.45 * pulse
      ctx.drawImage(art.warmGlow, m.nx * W - m.r * 5, m.ny * H - m.r * 5, m.r * 10, m.r * 10)
    }
    ctx.restore()

    // 5. Lore micro-life: Crane Envoy moon transit & Fox Hu / Mei blinks
    if (!crane.active) {
      nextCraneAt -= dt
      if (nextCraneAt <= 0) {
        crane = { active: true, t: 0 }
        nextCraneAt = 20 + Math.random() * 5
      }
    } else {
      crane.t += dt / 6.5
      if (crane.t >= 1) {
        crane.active = false
      } else {
        const p = crane.t
        const cx = (0.845 - p * 0.13) * W
        const cy = (0.195 - Math.sin(p * Math.PI) * 0.055 - p * 0.03) * H
        const flap = Math.sin(sec * 5.2) * 5.5
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(-0.14)
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.78
        ctx.strokeStyle = "#2b3654"
        ctx.lineWidth = 1.6
        ctx.lineCap = "round"
        ctx.beginPath()
        ctx.moveTo(-9, -1)
        ctx.quadraticCurveTo(-2, 0, 8, 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(-1, 0)
        ctx.quadraticCurveTo(-3, -6 + flap * 0.6, -7, -8 + flap)
        ctx.moveTo(1, 0.5)
        ctx.quadraticCurveTo(4, -5 + flap * 0.5, 8, -7 + flap * 0.9)
        ctx.stroke()
        ctx.restore()
      }
    }

    const foxBlink = sec % 6.8
    ctx.save()
    if (foxBlink > 6.55 && foxBlink < 6.72) {
      ctx.fillStyle = "#8c4a27"
      ctx.beginPath()
      ctx.ellipse(0.8967 * W, 0.558 * H, 4.2, 3.4, 0, 0, Math.PI * 2)
      ctx.ellipse(0.9092 * W, 0.556 * H, 4.2, 3.4, 0, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = `rgba(255, 232, 175, ${0.55 + 0.35 * Math.sin(sec * 2.5)})`
      ctx.beginPath()
      ctx.arc(0.8973 * W, 0.5565 * H, 1.2, 0, Math.PI * 2)
      ctx.arc(0.9098 * W, 0.5545 * H, 1.2, 0, Math.PI * 2)
      ctx.fill()
    }
    const meiBlink = (sec + 2.4) % 7.5
    if (meiBlink > 7.28 && meiBlink < 7.44) {
      ctx.fillStyle = "#e8d5c2"
      ctx.beginPath()
      ctx.ellipse(0.195 * W, 0.415 * H, 9, 8, -0.15, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = "#5a3928"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0.195 * W, 0.416 * H, 7.5, 0.2, Math.PI - 0.2)
      ctx.stroke()
    }

    // Subtle sunlit ear/crown rim pulse + breeze-swaying whiskers, crown wisps & fluff on Mei
    const meiBreeze = Math.sin(sec * 2) * 0.65 + Math.sin(sec * 4.7) * 0.35
    ctx.save()
    ctx.globalCompositeOperation = "screen"
    ctx.globalAlpha = 0.16 + 0.12 * Math.sin(sec * 1.4)
    ctx.drawImage(art.sunGlow, 0.216 * W - 95, 0.32 * H - 95, 190, 190)
    ctx.restore()

    ctx.lineCap = "round"
    const meiWhiskers = [
      [0.2376, 0.43, 0.2563, 0.415],
      [0.2398, 0.443, 0.2594, 0.438],
      [0.2382, 0.457, 0.2556, 0.465],
    ] as const
    for (let i = 0; i < meiWhiskers.length; i++) {
      const [x0, y0, x1, y1] = meiWhiskers[i]!
      const tipDy = meiBreeze * 2.2 + Math.sin(sec * 5.5 + i) * 0.8
      ctx.strokeStyle = "rgba(255, 248, 224, 0.58)"
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(x0 * W, y0 * H)
      ctx.quadraticCurveTo(((x0 + x1) * 0.5) * W, ((y0 + y1) * 0.5) * H + tipDy * 0.35, x1 * W, y1 * H + tipDy)
      ctx.stroke()
    }

    const crownWisps = [
      [0.2108, 0.341, 0.2239, 0.313],
      [0.2158, 0.352, 0.2336, 0.33],
    ] as const
    for (const [x0, y0, x1, y1] of crownWisps) {
      const sway = meiBreeze * 2.6
      ctx.strokeStyle = "rgba(255, 245, 205, 0.66)"
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.moveTo(x0 * W, y0 * H)
      ctx.quadraticCurveTo((x0 + 0.006) * W, y1 * H, x1 * W + sway * 0.5, y1 * H + sway)
      ctx.stroke()
    }

    const fluffWisps = [
      [0.1567, 0.458, 0.1499, 0.453],
      [0.1558, 0.48, 0.1486, 0.482],
      [0.1219, 0.635, 0.1153, 0.617],
      [0.1153, 0.66, 0.1082, 0.649],
    ] as const
    for (const [x0, y0, x1, y1] of fluffWisps) {
      const sway = meiBreeze * 1.6
      ctx.strokeStyle = "rgba(245, 232, 206, 0.54)"
      ctx.lineWidth = 1.35
      ctx.beginPath()
      ctx.moveTo(x0 * W, y0 * H)
      ctx.quadraticCurveTo(((x0 + x1) * 0.5) * W, y0 * H + sway * 0.4, x1 * W - sway * 0.4, y1 * H + sway)
      ctx.stroke()
    }
    ctx.restore()

    // 6. Wu Gang's glowing osmanthus blossoms drifting toward the meadow and Moon Pool
    for (let i = 0; i < blossoms.length; i++) {
      const b = blossoms[i]!
      b.t += b.speed * dt
      b.rot += b.rotSpeed * dt
      b.tumble += b.tumbleSpeed * dt
      if (b.t >= 1) {
        if (b.toPond) {
          addRipple(b.ex, b.ey, 42 + Math.random() * 16)
        }
        blossoms[i] = spawnBlossom(0)
        continue
      }
      const bx =
        cubicBezier(b.sx, b.c1x, b.c2x, b.ex, b.t) + Math.sin(b.t * b.swayFreq * Math.PI) * b.swayAmp
      const by =
        cubicBezier(b.sy, b.c1y, b.c2y, b.ey, b.t) +
        Math.cos(b.t * b.swayFreq * Math.PI) * (b.swayAmp * 1.4)
      const fadeIn = Math.min(1, b.t * 7)
      const fadeOut = b.t > 0.86 ? 1 - (b.t - 0.86) / 0.14 : 1
      drawOsmanthusFlower(
        ctx,
        art.warmGlow,
        bx * W,
        by * H,
        b.size * (0.82 + 0.3 * b.t),
        b.rot,
        b.tumble,
        fadeIn * fadeOut * 0.94,
      )
    }

    if (canvas.dataset.ready !== "1") {
      canvas.dataset.ready = "1"
      canvas.classList.add("is-ready")
    }

    rafId = requestAnimationFrame(renderFrame)
  }

  const onVisibility = (): void => {
    if (!disposed && art && !document.hidden && rafId === 0) {
      lastNow = performance.now()
      rafId = requestAnimationFrame(renderFrame)
    }
  }
  document.addEventListener("visibilitychange", onVisibility)

  void loadPreparedArt().then((prepared) => {
    if (disposed || !prepared) return
    art = prepared
    introStart = performance.now()
    lastNow = introStart
    rafId = requestAnimationFrame(renderFrame)
  })

  return () => {
    disposed = true
    if (rafId !== 0) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    container.removeEventListener("pointerdown", onPointerDown)
    document.removeEventListener("visibilitychange", onVisibility)
    canvas.remove()
  }
}
