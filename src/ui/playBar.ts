import { icon, type IconName } from "./icons"

/** A round icon button for a play bar. `solid` marks the main action (Pause). */
export function playIconButton(opts: { icon: IconName; label: string; ui: string; solid?: boolean }): string {
  const tone = opts.solid ? "" : " ghost"
  return `<button type="button" class="bm-btn${tone} bm-play-icon" data-ui="${opts.ui}" aria-label="${opts.label}" title="${opts.label}">${icon(opts.icon, 20)}</button>`
}

/** Swaps the icon and label of a play bar button, for toggles such as Mute. */
export function setPlayIcon(button: HTMLElement, name: IconName, label: string): void {
  button.innerHTML = icon(name, 20)
  button.setAttribute("aria-label", label)
  button.title = label
}

/**
 * One slim glass row above the playfield: eyebrow, name and goal on the left, icon buttons on
 * the right. `.bm-play-top` wraps the scene's own header and button row, which keep their
 * classes. Short screens (touch phones) keep the compact layout from TouchControls. Add this
 * after the scene's own CSS so it wins over the scene's header and bar boxes.
 */
export const PLAY_BAR_CSS = `
@media (min-height: 501px) {
  .bm-play-top {
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 50px;
    padding: 5px 6px 5px 16px;
    border-radius: 16px;
    background: var(--bm-glass);
    border: 1px solid var(--bm-line);
    box-shadow: 0 8px 18px #2a3d2412;
    backdrop-filter: blur(6px);
    pointer-events: auto;
  }
  .bm-play-top > .bm-play-title,
  .bm-play-top > .bm-play-actions {
    background: none;
    border: 0;
    box-shadow: none;
    backdrop-filter: none;
    padding: 0;
    margin: 0;
  }
  .bm-play-top .bm-play-title {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    gap: 14px;
    align-items: baseline;
    flex-wrap: nowrap;
  }
  .bm-play-top .bm-play-title h1 { font: 600 22px/1.1 var(--bm-font-display); margin: 0; white-space: nowrap; color: var(--bm-ink); }
  .bm-play-top .bm-play-title .bm-eyebrow { white-space: nowrap; letter-spacing: 2px; }
  .bm-play-top .bm-play-title .bm-tagline {
    flex: 1 1 auto; min-width: 0; margin: 0; font-size: 14px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .bm-play-top .bm-play-actions,
  .bm-play-top .bm-play-actions > div { flex: none; display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; width: auto; }
}
.bm-btn.bm-play-icon {
  width: 40px; height: 40px; min-height: 40px; padding: 0; margin: 0 !important;
  display: inline-grid; place-items: center; border-radius: 50%;
}
@media (max-height: 500px) {
  .bm-play-top { display: contents; }
  .bm-btn.bm-play-icon { width: 36px; height: 36px; min-height: 36px; }
}
`
