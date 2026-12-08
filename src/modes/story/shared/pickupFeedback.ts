import Phaser from "phaser"
import { getPickupFeedbackSpec, GLOW_SPECS, isGlowKind, type PickupFeedbackKind } from "./pickupRules"

export type PickupVisualOpts = {
  label?: string
  reducedMotion: boolean
}

const FEEDBACK_DEPTH = 19.6
const LABEL_DEPTH = 19.7

/**
 * High-contrast pickup confirmation rendered above the night overlay so every pickup
 * reads clearly on both bright daytime skies and dark lunar caves.
 */
export function playPickupFeedback(
  scene: Phaser.Scene,
  x: number,
  y: number,
  kind: PickupFeedbackKind | string,
  opts: PickupVisualOpts,
): void {
  const spec = getPickupFeedbackSpec(kind)
  const reduced = opts.reducedMotion

  // Dark-ink outer rim + bright themed inner ring (normal blend, never ADD-only).
  const rim = scene.add
    .circle(x, y, 16, spec.rimColor, 0)
    .setStrokeStyle(5, spec.rimColor, 0.72)
    .setDepth(FEEDBACK_DEPTH)
  const ring = scene.add
    .circle(x, y, 16, spec.ringColor, 0.22)
    .setStrokeStyle(3, spec.ringColor, 0.96)
    .setDepth(FEEDBACK_DEPTH + 0.02)

  const ringEndScale = reduced ? 1.18 : spec.motion === "ripple" ? 2.8 : spec.motion === "burst" ? 2.5 : 2.15
  const ringDur = reduced ? 360 : spec.motion === "ripple" ? 560 : 440

  scene.tweens.add({
    targets: [rim, ring],
    scaleX: ringEndScale,
    scaleY: ringEndScale,
    alpha: 0,
    duration: ringDur,
    ease: "Sine.easeOut",
    onComplete: () => {
      rim.destroy()
      ring.destroy()
    },
  })

  if (kind === "osmanthus_seed" && !reduced) {
    const inner = scene.add
      .circle(x, y, 10, spec.moteColor, 0)
      .setStrokeStyle(2.5, spec.moteColor, 0.95)
      .setDepth(FEEDBACK_DEPTH + 0.03)
    scene.tweens.add({
      targets: inner,
      scaleX: 3.1,
      scaleY: 3.1,
      alpha: 0,
      delay: 70,
      duration: 540,
      ease: "Sine.easeOut",
      onComplete: () => inner.destroy(),
    })
  }

  if (!reduced) {
    const count = spec.motes
    for (let i = 0; i < count; i += 1) {
      const baseAngle = (i / count) * Math.PI * 2
      const dist = spec.motion === "burst" ? 36 + (i % 2) * 14 : spec.motion === "ripple" ? 32 : 26 + (i % 2) * 8
      const dx = Math.cos(baseAngle) * dist
      const dy =
        spec.motion === "rise"
          ? Math.sin(baseAngle) * dist * 0.55 - 24
          : Math.sin(baseAngle) * dist - 6
      const radius = spec.motion === "burst" && i % 2 === 0 ? 4.2 : 3.2
      const mote = scene.add
        .circle(x, y, radius, spec.moteColor, 0.96)
        .setStrokeStyle(1.5, spec.rimColor, 0.85)
        .setDepth(FEEDBACK_DEPTH + 0.04)
      scene.tweens.add({
        targets: mote,
        x: x + dx,
        y: y + dy,
        scaleX: 0.35,
        scaleY: 0.35,
        alpha: 0,
        duration: 360 + (i % 3) * 70,
        ease: "Cubic.easeOut",
        onComplete: () => mote.destroy(),
      })
    }
  }

  const label = opts.label?.trim()
  if (label) {
    const text = scene.add
      .text(x, y - 20, label, {
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: spec.textColor,
        stroke: "#18241d",
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(LABEL_DEPTH)
    scene.tweens.add({
      targets: text,
      y: reduced ? y - 24 : y - 54,
      alpha: 0,
      duration: reduced ? 520 : 680,
      ease: "Sine.easeOut",
      onComplete: () => text.destroy(),
    })
  }
}

export type ActiveAuraState = {
  jumpBoost: number
  slowFall: number
  glowTimer: number
  glowKind: string | null
}

/**
 * Draws a crisp, contrast-safe aura ring around Mei for active timed buffs so buffs stay
 * legible even against bright skies where additive glows wash out.
 */
export function paintActiveBuffAura(
  gfx: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  state: ActiveAuraState,
  nowMs: number,
  reducedMotion: boolean,
): void {
  gfx.clear()
  const pulse = reducedMotion ? 0 : Math.sin(nowMs / 120) * 2.5

  if (state.glowTimer > 0 && isGlowKind(state.glowKind)) {
    const glow = GLOW_SPECS[state.glowKind]
    const fade = Math.min(1, state.glowTimer / 0.35)
    const r = 34 + pulse
    gfx.lineStyle(4.5, glow.rimColor, 0.42 * fade)
    gfx.strokeCircle(x, y, r)
    gfx.lineStyle(2.5, glow.ringColor, 0.9 * fade)
    gfx.strokeCircle(x, y, r)
  }

  if (state.jumpBoost > 0) {
    const fade = Math.min(1, state.jumpBoost / 0.4)
    const r = 27 + pulse * 0.8
    gfx.lineStyle(4, 0x1d324c, 0.45 * fade)
    gfx.strokeCircle(x, y + 4, r)
    gfx.lineStyle(2, 0xb8dcff, 0.92 * fade)
    gfx.strokeCircle(x, y + 4, r)
  }

  if (state.slowFall > 0) {
    const fade = Math.min(1, state.slowFall / 0.4)
    const r = 30 - pulse * 0.6
    gfx.lineStyle(4, 0x4c340a, 0.42 * fade)
    gfx.strokeCircle(x, y + 2, r)
    gfx.lineStyle(2, 0xffe48a, 0.9 * fade)
    gfx.strokeCircle(x, y + 2, r)
  }
}
