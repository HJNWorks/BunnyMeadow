import Phaser from "phaser"
import { t } from "../core/i18n"
import { getInput, type VirtualAction } from "../core/input"

let touched = false

/** A touch screen, or a finger has already been used on this page. */
export function usesTouch(): boolean {
  return touched || matchMedia("(pointer: coarse)").matches
}

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (event) => {
      touched ||= event.pointerType === "touch"
    },
    { capture: true },
  )
}

const ICON: Record<VirtualAction, string> = {
  left: "M15 5 8 12l7 7",
  right: "m9 5 7 7-7 7",
  jump: "m5 15 7-7 7 7",
  dash: "m5 6 6 6-6 6m8-12 6 6-6 6",
}

function icon(action: VirtualAction): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[action]}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

type TouchOptions = {
  jump: boolean
  /** Buttons show only while this is true. Checked every frame. */
  active: () => boolean
  pause: () => void
}

/** On-screen buttons for one play scene. They go away with it. */
export function mountTouchControls(scene: Phaser.Scene, options: TouchOptions): void {
  const root = document.createElement("div")
  root.className = "bm-touch"
  root.hidden = true
  root.innerHTML = `
    <div class="bm-touch-move" data-touch="move">
      <span class="bm-touch-btn" data-side="left" role="button" aria-label="${t("touch.left")}">${icon("left")}</span>
      <span class="bm-touch-btn" data-side="right" role="button" aria-label="${t("touch.right")}">${icon("right")}</span>
    </div>
    <div class="bm-touch-act">
      <span class="bm-touch-btn" data-touch="dash" role="button" aria-label="${t("coach.dash")}">${icon("dash")}</span>
      ${options.jump ? `<span class="bm-touch-btn is-jump" data-touch="jump" role="button" aria-label="${t("coach.jump")}">${icon("jump")}</span>` : ""}
    </div>`
  const turn = document.createElement("div")
  turn.className = "bm-touch-turn"
  turn.hidden = true
  turn.innerHTML = `<div class="bm-touch-turn-card" role="status">${t("touch.turn")}</div>`
  const style = document.createElement("style")
  style.textContent = TOUCH_CSS
  document.body.append(style, root, turn)

  const input = getInput()
  const buttons = [...root.querySelectorAll<HTMLElement>(".bm-touch-btn")]
  const press = (button: HTMLElement | null, action: VirtualAction, down: boolean): void => {
    button?.classList.toggle("is-down", down)
    input.setVirtual(action, down)
  }

  // One pad for both sides, so a thumb can slide across without lifting.
  const pad = root.querySelector<HTMLElement>("[data-touch=move]")!
  const sides = {
    left: pad.querySelector<HTMLElement>("[data-side=left]"),
    right: pad.querySelector<HTMLElement>("[data-side=right]"),
  }
  let thumb: number | null = null
  const steer = (event: PointerEvent): void => {
    if (event.pointerId !== thumb) {
      return
    }
    const box = pad.getBoundingClientRect()
    const right = event.clientX > box.left + box.width / 2
    press(sides.left, "left", !right)
    press(sides.right, "right", right)
  }
  const letGo = (event: PointerEvent): void => {
    if (event.pointerId !== thumb) {
      return
    }
    thumb = null
    press(sides.left, "left", false)
    press(sides.right, "right", false)
  }
  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault()
    if (thumb !== null) {
      return
    }
    thumb = event.pointerId
    pad.setPointerCapture(event.pointerId)
    steer(event)
  })
  pad.addEventListener("pointermove", steer)
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    pad.addEventListener(type, letGo)
  }

  for (const action of ["jump", "dash"] as const) {
    const button = root.querySelector<HTMLElement>(`[data-touch=${action}]`)
    button?.addEventListener("pointerdown", (event) => {
      event.preventDefault()
      button.setPointerCapture(event.pointerId)
      press(button, action, true)
    })
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      button?.addEventListener(type, () => press(button, action, false))
    }
  }
  root.addEventListener("contextmenu", (event) => event.preventDefault())

  const release = (): void => {
    thumb = null
    buttons.forEach((button) => button.classList.remove("is-down"))
    input.clearVirtual()
  }

  const sync = (): void => {
    const playing = usesTouch() && options.active()
    const upright = playing && innerHeight > innerWidth
    if (upright && turn.hidden) {
      options.pause()
    }
    turn.hidden = !(usesTouch() && innerHeight > innerWidth)
    const show = playing && !upright
    if (root.hidden === show) {
      root.hidden = !show
      if (!show) {
        release()
      }
    }
  }
  sync()
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, sync)
  window.addEventListener("blur", release)
  const teardown = (): void => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, sync)
    window.removeEventListener("blur", release)
    release()
    root.remove()
    turn.remove()
    style.remove()
  }
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, teardown)
}

const TOUCH_CSS = `
.bm-touch {
  position: fixed;
  inset: auto 0 0 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: 0 calc(14px + env(safe-area-inset-right)) calc(14px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));
  pointer-events: none;
  z-index: 55;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.bm-touch[hidden], .bm-touch-turn[hidden] { display: none; }
.bm-touch-move, .bm-touch-act { display: flex; gap: 12px; align-items: flex-end; }
.bm-touch-move, .bm-touch-act .bm-touch-btn { pointer-events: auto; touch-action: none; }
.bm-touch-btn {
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: #fffaf038;
  border: 2px solid #fffaf0d9;
  outline: 1.5px solid color-mix(in srgb, var(--bm-accent) 60%, transparent);
  color: var(--bm-accent);
}
.bm-touch-btn.is-jump { width: 80px; height: 80px; }
.bm-touch-btn svg { width: 46%; height: 46%; pointer-events: none; filter: drop-shadow(0 0 2px var(--bm-surface)) drop-shadow(0 0 2px var(--bm-surface)); }
.bm-touch-btn.is-down { background: #34583ea6; }
.bm-touch-turn {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #2a3d24d9;
  z-index: 70;
}
.bm-touch-turn-card {
  max-width: 320px;
  padding: 24px;
  border-radius: 24px;
  background: var(--bm-surface);
  color: var(--bm-accent);
  font: 20px Georgia, "Times New Roman", serif;
  text-align: center;
}
@media (max-height: 500px) {
  .bm-story-hud .bm-shell, .bm-endless-hud .bm-shell { padding: 4px 8px 0; }
  .bm-story-hud .meadow-bar {
    position: fixed;
    top: calc(6px + env(safe-area-inset-top));
    right: calc(8px + env(safe-area-inset-right));
    margin: 0;
    padding: 0;
    background: none;
    border: 0;
    box-shadow: none;
    backdrop-filter: none;
  }
  .bm-story-hud .meadow-bar-main { flex-direction: column; align-items: flex-end; gap: 6px; }
  .bm-story-hud .story-controls-dock { display: none; }
  .bm-story-hud .meadow-header {
    position: fixed;
    left: 50%;
    bottom: calc(6px + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    max-width: 44vw;
    padding: 3px 12px;
    gap: 8px;
    flex-wrap: nowrap;
    pointer-events: none;
    z-index: 9;
  }
  .bm-story-hud .meadow-header .bm-eyebrow { display: none; }
  .bm-story-hud .meadow-header h1 { font-size: 14px; white-space: nowrap; }
  .bm-story-hud .meadow-header .bm-tagline {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bm-story-hud .meadow-bar .bm-btn:not(.bm-play-icon),
  .bm-endless-hud .endless-bar .bm-btn,
  .bm-jump-hud .jump-bar .bm-btn { padding: 4px 12px; font-size: 13px; min-height: 32px; }
  .bm-story-hud .meadow-bar .bm-btn.ghost { background: var(--bm-glass); }
  .bm-endless-hud .endless-bar, .bm-jump-hud .jump-bar { padding: 3px 10px; font-size: 13px; }
  .bm-play-hearts { top: 8px; left: 10px; padding: 3px 8px; font-size: 15px; }
  .bm-play-hearts [data-ui=gravStat] { font-size: 10px; }
  .bm-play-center { top: 6px; width: min(640px, 54%); }
  .bm-play-boss { font-size: 14px; }
  .story-han-hearts { padding: 3px 8px; font-size: 14px; }
  .bm-playfield-hud .bm-story-ticker { padding: 3px 10px; }
  .bm-playfield-hud .bm-story-ticker-line { font-size: 13px; }
}
`
