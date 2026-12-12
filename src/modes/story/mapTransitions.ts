/**
 * Story map transitions: the painting zooms toward a world before its level loads, and a
 * Crane Envoy flies across when the player switches chapters. Both are skipped under
 * Reduced motion, where the scene simply changes.
 */

export const MAP_TRANSITIONS_CSS = `
.story-path-frame::after {
  content: ""; position: absolute; inset: 0; z-index: 7; pointer-events: none;
  background: #0b0f1e; opacity: 0;
}
.story-path-frame.is-zooming::after { opacity: 1; transition: opacity 0.35s 0.45s; }
.story-path-frame.is-arriving::after { animation: story-map-arrive 0.5s ease-out forwards; }
@keyframes story-map-arrive { from { opacity: 1; } to { opacity: 0; } }
.story-path-frame.is-zooming :is(.story-path-art, .story-map-sky, .story-map-fx, .story-map-clouds) {
  transform-origin: var(--zx) var(--zy);
  transform: scale(2.6);
  transition: transform 0.8s cubic-bezier(0.6, 0, 0.3, 1);
}
.story-path-frame.is-zooming :is(.story-pin, .story-map-taps, .story-map-hint) { opacity: 0; transition: opacity 0.2s; }
.story-path-frame.is-leaving::after { opacity: 1; transition: opacity 0.3s 0.6s; }
.story-map-crane {
  position: absolute; z-index: 8; width: 14%; left: -16%; top: 58%; pointer-events: none;
  filter: drop-shadow(0 6px 10px #0006);
  animation: story-map-crane 1.1s cubic-bezier(0.45, 0, 0.4, 1) forwards;
}
@keyframes story-map-crane {
  to { left: 104%; top: 14%; }
}
`

const CRANE = `<svg viewBox="0 0 120 56" aria-hidden="true">
  <path d="M6 34c16-3 28-2 40 1 9-13 24-25 46-28-12 8-21 17-27 29 13 2 28 5 41 3-15 6-34 7-51 3-13 4-31 2-49-8z" fill="#f6f1e4"/>
  <path d="M46 35c-6 6-14 10-24 12" stroke="#2c2f3e" stroke-width="2.4" stroke-linecap="round" fill="none"/>
  <path d="M92 7l14-4-12 9z" fill="#2c2f3e"/>
  <circle cx="91" cy="9" r="2.6" fill="#d8443a"/>
  <path d="M64 31l18-2" stroke="#2c2f3e" stroke-width="3" stroke-linecap="round"/>
</svg>`

/** True when the player wants no motion: the setting, the OS, or the root class. */
export function motionOff(reducedMotion: boolean): boolean {
  const os = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
  return reducedMotion || os || document.documentElement.classList.contains("a11y-reduced-motion")
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms))

/** Zooms the painting toward (x, y) in % and fades to dark. Resolves when the level may load. */
export async function zoomInto(frame: HTMLElement, x: number, y: number, reducedMotion: boolean): Promise<void> {
  if (motionOff(reducedMotion)) return
  frame.style.setProperty("--zx", `${x}%`)
  frame.style.setProperty("--zy", `${y}%`)
  frame.classList.add("is-zooming")
  await wait(820)
}

/** A crane crosses the map and the painting fades out. Resolves when the next chapter may load. */
export async function craneOut(frame: HTMLElement, reducedMotion: boolean): Promise<void> {
  if (motionOff(reducedMotion)) return
  const crane = document.createElement("div")
  crane.className = "story-map-crane"
  crane.innerHTML = CRANE
  frame.append(crane)
  frame.classList.add("is-leaving")
  await wait(920)
}

/** Fades the newly shown chapter in from dark, right after a crane flight. */
export function arrive(frame: HTMLElement, reducedMotion: boolean): void {
  if (motionOff(reducedMotion)) return
  frame.classList.add("is-arriving")
  window.setTimeout(() => frame.classList.remove("is-arriving"), 600)
}
