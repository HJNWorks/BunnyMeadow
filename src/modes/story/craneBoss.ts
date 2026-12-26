import type Phaser from "phaser"

type Pad = { x: number; y: number; w: number }
const row = 805
const gold = 0xffdc73
const coral = 0xff8468

/** The crane locks onto a landing, never follows Mei during the warning.
 * A dive leaves a gust across that pad. A sweep travels under the bridges. */
export class CraneBoss {
  private readonly ink: Phaser.GameObjects.Graphics
  private pad: Pad | null = null
  private hit = false
  private elapsed = 0

  constructor(
    scene: Phaser.Scene,
    private readonly bird: Phaser.Physics.Arcade.Sprite,
    private readonly pads: Pad[],
    private readonly width: number,
  ) {
    this.ink = scene.add.graphics().setDepth(4)
    bird.setDepth(6).setDisplaySize(116, 90)
    bird.setVelocity(0, 0)
    ;(bird.body as Phaser.Physics.Arcade.Body).setAllowGravity(false)
  }

  reset(): void {
    this.pad = null
    this.hit = false
    this.elapsed = 0
    this.ink.clear()
    this.bird.setFlipX(false)
  }

  update(dt: number, body: Phaser.Physics.Arcade.Body, dives: number, hurt: () => void): boolean {
    const sweep = dives % 2 === 1
    const reverse = dives === 3
    const tell = sweep ? 2 : 1.55
    const duration = sweep ? 1.85 : 1.05
    const g = this.ink.clear()
    if (!this.pad) {
      // If Mei is between ledges, mark the floor below her.
      const under = this.pads.filter(p => p.x <= body.center.x && body.center.x <= p.x + p.w)
      this.pad = under.filter(p => p.y >= body.bottom - 5).sort((a, b) => a.y - b.y)[0]
        ?? under.at(-1) ?? this.pads[0]!
    }
    const pad = this.pad
    this.elapsed += dt
    const active = this.elapsed - tell
    const color = active >= 0 ? coral : gold
    const progress = Math.min(1, Math.max(0, active / duration))
    let danger: boolean
    if (sweep) {
      const front = (reverse ? 1 - progress : progress) * this.width
      const tail = reverse ? front + 300 : front - 300
      const x = Math.min(front, tail)
      g.fillStyle(gold, 0.13).fillRect(0, row, this.width, 1080 - row)
      g.lineStyle(5, color).lineBetween(0, row, this.width, row)
      for (let i = 80; i < this.width; i += 160) {
        const tip = i + (reverse ? -22 : 22)
        g.lineBetween(i, row + 12, tip, row + 28).lineBetween(tip, row + 28, i, row + 44)
      }
      this.bird.setFlipX(reverse).setPosition(Math.max(58, Math.min(this.width - 58, front)), row + 38)
      if (active >= 0) g.fillStyle(coral, 0.48).fillRect(x, row, 300, 1080 - row)
      danger = active >= 0 && body.bottom > row && body.center.x >= x && body.center.x <= x + 300
    } else {
      const center = pad.x + pad.w / 2
      const y = pad.y - 46
      const drop = Math.min(1, progress * 3)
      this.bird.setPosition(center, y - 360 * (1 - drop * drop))
      g.fillStyle(color, 0.18).fillRect(pad.x, y - 310, pad.w, 356)
      g.lineStyle(6, color).strokeRect(pad.x, pad.y - 9, pad.w, 14)
      g.lineBetween(center - 25, y - 94, center, y - 68).lineBetween(center, y - 68, center + 25, y - 94)
      // The updraft covers the marked column, including the moving bridge above it.
      if (drop === 1) g.fillStyle(coral, 0.36).fillRect(pad.x, y - 310, pad.w, 356)
      danger = drop === 1 && body.center.x >= pad.x && body.center.x <= pad.x + pad.w &&
        body.bottom > y - 310 && body.top < pad.y + 6
    }
    if (danger && !this.hit) {
      this.hit = true
      hurt()
    }
    if (active < duration) return false
    const dodged = !this.hit
    this.reset()
    return dodged
  }
}
