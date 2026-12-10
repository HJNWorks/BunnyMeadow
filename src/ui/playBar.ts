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
 * One slim glass row above the playfield. Story puts eyebrow, name and goal on the left
 * (`.bm-play-title`), the other modes a row of stats (`.bm-play-stats`), and every mode ends
 * with icon buttons (`.bm-play-actions`). `.bm-play-top` wraps the scene's own elements, which
 * keep their classes. Add this after the scene's own CSS so it wins over the scene's boxes.
 * Short screens (touch phones) get a tighter row. Story splits it apart there, see StoryScene.
 */
export const PLAY_BAR_CSS = `
.bm-play-top {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 50px;
  margin: 0;
  padding: 5px 6px 5px 16px;
  border-radius: 16px;
  background: var(--bm-glass);
  border: 1px solid var(--bm-line);
  box-shadow: 0 8px 18px #2a3d2412;
  backdrop-filter: blur(6px);
  color: var(--bm-ink);
  font: 15px var(--bm-font-ui);
  pointer-events: auto;
}
@media (min-height: 501px) {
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
  .bm-play-top .bm-play-actions > div { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; width: auto; }
}
.bm-play-top .bm-play-name { flex: none; margin: 0; font: 600 22px/1.1 var(--bm-font-display); white-space: nowrap; color: var(--bm-ink); }
.bm-play-top .bm-play-actions { flex: none; display: flex; align-items: center; gap: 6px; margin-left: auto; }
.bm-play-stats {
  display: flex; flex: 1 1 auto; min-width: 0; flex-wrap: wrap;
  align-items: baseline; gap: 4px 20px; color: var(--bm-muted); font-size: 14px;
}
.bm-play-stats strong { margin-left: 4px; color: var(--bm-ink); font-size: 17px; font-weight: 700; }
.bm-btn.bm-play-icon {
  width: 40px; height: 40px; min-height: 40px; padding: 0; margin: 0 !important;
  display: inline-grid; place-items: center; border-radius: 50%;
}
@media (max-height: 500px) {
  .bm-play-top { min-height: 0; gap: 10px; padding: 3px 4px 3px 10px; font-size: 13px; }
  .bm-play-top .bm-play-name { font-size: 17px; }
  .bm-play-stats { gap: 2px 12px; font-size: 12px; }
  .bm-play-stats strong { font-size: 14px; }
  .bm-btn.bm-play-icon { width: 34px; height: 34px; min-height: 34px; }
}
`
