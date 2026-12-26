import type Phaser from "phaser"
import type { Palette, WeatherHandle } from "./themeKit"

// Paint once at half resolution. The entire composition lives behind the pads,
// including the weather, so neither the wind nor the camera can uncover a seam.
export function paintWestSky(scene: Phaser.Scene, env: string, palette: Palette): void {
  const key = "story_west_sky"
  const texture = scene.textures.createCanvas(key, 960, 540)
  if (!texture) return
  const ctx = texture.getContext()
  function wash(...colors: string[]) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 540)
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 960, 540)
  }
  function shape(color: string, path: string) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(path))
  }
  function oval(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function glow(x: number, y: number, r: number, color: string) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, r)
    light.addColorStop(0, color)
    light.addColorStop(1, color + "00")
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 960, 540)
  }

  wash(palette.sky, palette.far, palette.fog)
  switch (env) {
    case "ch3_shore":
      glow(328, 175, 245, "#fff6cb")
      oval("#fff9d8", 328, 175, 52, 52)
      shape("#ce96925c", "M0 128 Q128 120 236 210 T512 195 Q643 104 763 159 T960 112 V296 H0")
      shape("#a0838666", "M0 165 Q93 156 176 219 T416 256 Q655 245 726 184 T960 166 V300 H0")
      wash("#ffe3ca00", "#ffe4ca00", "#ffe4ca", "#fff0da")
      for (let i = 0; i < 17; i++) {
        oval("#fff8d8a0", 328 + 30 * Math.sin(i * 5), 260 + i * 6, 14 + i * 2, 1.6)
      }
      for (const [x, y] of [[506, 92], [546, 112], [574, 80]] as const) {
        ctx.save()
        ctx.translate(x, y)
        shape("#98656d99", "M-16 -5 Q-7 -6 0 0 Q7 -8 19 -8 Q6 -4 0 5 Q-6 -2 -16 -5")
        ctx.restore()
      }
      break
    case "ch3_water":
      // Veils of falling water between the eroded pillars.
      shape("#699ba865", "M0 215 Q60 219 80 125 T159 126 Q180 220 310 234 Q420 250 457 134 T562 118 Q579 188 680 212 T960 148 V290 H0")
      shape("#55889688", "M0 95 Q110 60 163 160 Q198 210 291 178 L350 283 H0 M625 286 L664 139 Q744 160 793 84 T960 30 V290")
      for (const [x, y, w] of [[211, 191, 55], [271, 184, 12], [676, 142, 27], [714, 139, 5]] as const) {
        for (let i = 0; i < w; i += 4) {
          ctx.fillStyle = i % 12 ? "#f5ffff50" : "#f5ffff90"
          ctx.fillRect(x + i, y + Math.sin(i / 10) * 3, 4, 300 - y)
        }
        oval("#ebfaf9", x + w / 2, 291, w + 27, 11)
      }
      wash("#e9f8ff00", "#e9f8ff00", "#e9f8ffac", "#fafff9", "#fff4dc")
      for (let i = 0; i < 19; i++) {
        oval("#ffffff72", (i * 193) % 960, 306 + (i * 47) % 100, 28 + i, 1.5)
      }
      break
    case "ch3_ridges": {
      shape("#83accc", "M0 264 L135 121 195 144 290 79 375 182 460 154 613 218 800 94 960 186 V370 H0")
      shape("#6588a9", "M0 194 L92 225 201 138 250 153 312 278 515 174 540 122 639 48 723 173 779 203 869 148 960 214 V348 H0")
      shape("#e0f3ff", "M515 174 L540 122 639 48 723 173 667 124 654 129 625 96 604 133 590 126 M135 121 L106 160 138 137 165 132 M290 79 L231 120 285 103 311 127")
      // Blue shadow separates the rideable clouds. Keep pale fog behind the copper pins elsewhere.
      const crossing = "levelId" in scene && scene.levelId === "ch3_ridges_3_cloud"
      const bank = crossing ? ["#bdd8e9", "#a9c8df", "#91b3cf"] : ["#bed9eb", "#d7eaf6", "#edf6fb"]
      for (let row = 0; row < bank.length; row++) {
        for (let i = 0; i < 15; i++) {
          oval(bank[row]!, i * 77, 302 + row * 39 + Math.sin(i * 4 + row) * 22, 107, 70 + 25 * Math.sin(i))
        }
      }
      const fog = bank[2]!
      wash(fog + "00", fog + "00", fog + "00", fog, crossing ? "#cbdce2" : "#f7f6ec")
      break
    }
    case "ch3_peach":
      glow(602, 121, 215, "#fffbd6")
      shape("#c5919160", "M0 231 Q152 135 306 208 Q447 276 598 198 T960 171 V361 H0")
      // Two receding orchard rows and a sunlit opening.
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          ctx.save()
          ctx.translate(506 + side * (73 + i * 74), 269 - i * 14)
          ctx.scale(side * (0.32 + i * 0.21), 0.32 + i * 0.21)
          shape("#a66f7999", "M-4 110 Q11 43 -46 15 Q-16 21 3 39 L32 -13 14 48 46 26 Q6 66 14 110")
          for (let j = 0; j < 18; j++) {
            oval(j < 9 ? "#dd8fa3" : "#f7b2b9", Math.sin(j * 7) * 58, Math.cos(j * 4) * 19 - (j < 9 ? 0 : 25), 27, 21)
            oval("#ffddd1", Math.sin(j * 7) * 58, Math.cos(j * 4) * 19 - 38, 6, 4)
          }
          ctx.restore()
        }
      }
      wash("#ffe6da00", "#ffe6da00", "#ffe6da00", "#ffe6da", "#fff0dc", "#fff0dc")
      break
    case "ch3_grotto":
      glow(495, 208, 256, "#387e79")
      shape("#173448b8", "M0 0 H960 V540 H750 Q632 429 670 271 L601 115 533 70 396 149 321 349 355 540 H0")
      shape("#10203199", "M0 0 H425 L331 65 262 238 215 136 153 351 208 540 H0 M960 0 H583 L726 71 778 255 816 146 902 540 H960")
      for (let i = 0; i < 34; i++) {
        const x = (137 * i) % 960
        const tip = 54 + (i * 43) % 142
        shape("#75d7b425", `M${x} 0 l16 ${tip} 12 -${tip}`)
      }
      wash("#12203900", "#12203900", "#142538")
      break
    case "ch3_pool":
      wash("#9ed8d9", palette.far, palette.sky)
      glow(480, 81, 333, "#ffffed")
      for (const r of [131, 98, 70]) oval("#ffffed68", 480, 81, r, r)
      for (let i = -4; i <= 4; i++) {
        shape("#ffffff38", `M480 81 L${480 + i * 121} 420 h57`)
      }
      // Reflected moon gates frame the court without putting a rim under Mei.
      for (const x of [51, 909]) {
        ctx.strokeStyle = "#699d9666"
        ctx.lineWidth = 28
        ctx.beginPath()
        ctx.arc(x, 239, 167, 0, Math.PI * 2)
        ctx.stroke()
      }
      wash("#fff8dd00", "#fff8dd00", "#fff8dd00", "#fff8dd", palette.sky)
      for (let i = 0; i < 32; i++) {
        oval("#ffffff95", 480 + Math.sin(i * 9) * 94, 237 + i * 4, 12 + (i * 17) % 45, 1.7)
      }
  }
  texture.refresh()
  const sky = scene.add.image(960, 540, key).setScale(2).setScrollFactor(0).setDepth(-0.9)
  sky.once("destroy", () => scene.textures.remove(key))
}

const weather = {
  bankMist: { count: 6, color: 0xfff8ea, width: 490, height: 33, vx: 14, vy: 0, alpha: 0.34 },
  silverRain: { count: 35, color: 0xffffff, width: 2, height: 28, vx: -45, vy: 245, alpha: 0.48 },
  highWind: { count: 11, color: 0xffffff, width: 180, height: 5, vx: -215, vy: 0, alpha: 0.54 },
  peachPetals: { count: 22, color: 0xd75d83, width: 16, height: 8, vx: 32, vy: 42, alpha: 0.56 },
  jadeSparks: { count: 19, color: 0xa2ffe4, width: 5, height: 5, vx: 4, vy: -15, alpha: 0.48 },
}

export type WestWeather = keyof typeof weather

export function westWeather(
  scene: Phaser.Scene,
  preset: WestWeather,
  reducedMotion: boolean,
): WeatherHandle {
  const { count, color, width, height, vx, vy, alpha } = weather[preset]
  const mist = preset === "bankMist"
  const span = 1920 + width
  const drops = Array.from({ length: reducedMotion ? 0 : count }, (_, i) => {
    const x = ((i + 1) * 743) % span - width / 2
    const y = mist ? 403 + (i * 73) % 161 : (i * 271) % 840
    return scene.add.ellipse(x, y, width, height, color, alpha)
      .setName("west_weather")
      .setScale(0.65 + (i % 5) * 0.08)
      .setRotation(preset === "silverRain" ? 0.18 : 0)
      .setDepth(-0.8)
      .setScrollFactor(0)
  })
  return {
    update(dt) {
      drops.forEach((drop, i) => {
        const step = dt * (0.75 + (i % 5) * 0.1)
        drop.x += vx * step
        drop.y += vy * step
        if (drop.x < -width / 2) drop.x += span
        if (drop.x > 1920 + width / 2) drop.x -= span
        if (drop.y < -32) drop.y += 1144
        if (drop.y > 1112) drop.y -= 1144
        if (preset === "peachPetals") drop.rotation = i + drop.y / 49
      })
    },
    destroy: () => drops.forEach((drop) => drop.destroy()),
  }
}

export function isWestWeather(preset: string): preset is WestWeather {
  return Object.hasOwn(weather, preset)
}
