import { MAP_BLOSSOM_TOTAL } from "../../core/achievements"
import { t } from "../../core/i18n"
import type { SaveV1 } from "../../core/save"
import { listStoryLevels } from "./levels"
import { levelHaul } from "./mapProgress"
import { isWorldUnlocked, worldClearCount, type StoryChapterId, type StoryWorldNode } from "./path"

/**
 * Things to tap on the story map paintings: lore spots, the chapter's Moon Pool, keepsake
 * blossoms for found seeds, and one hidden blossom per painting. All points are in % of the art.
 */

type Spot = { id: string; x: number; y: number; r: number }
type ChapterTaps = {
  lore: readonly Spot[]
  /** The water: centre and size in % of the frame. */
  pool: { x: number; y: number; w: number; h: number }
  /** Where found seeds bloom, in the chapter's level order. */
  blossoms: readonly (readonly [number, number])[]
  hidden: readonly [number, number]
}

export const MAP_TAPS: Record<StoryChapterId, ChapterTaps> = {
  ch1: {
    lore: [
      { id: "fox", x: 14.5, y: 38, r: 5.5 },
      { id: "burrow", x: 8, y: 79, r: 5 },
      { id: "stars", x: 72, y: 7, r: 4.5 },
    ],
    pool: { x: 58, y: 80, w: 14, h: 9 },
    blossoms: [
      [98, 2], [95, 4.5], [91.5, 3], [99, 8.5], [96, 11], [93, 15], [99, 17], [96, 21],
      [92.5, 25], [98.5, 28], [95, 32], [99, 36], [96, 40], [92.5, 37], [98, 44],
    ],
    hidden: [46.4, 43.5],
  },
  ch2: {
    lore: [
      { id: "cassia", x: 23, y: 26, r: 5 },
      { id: "mortar", x: 47, y: 39, r: 3.5 },
      { id: "lamp", x: 89, y: 9, r: 3 },
    ],
    pool: { x: 89, y: 18, w: 12, h: 5 },
    blossoms: [[27, 22]],
    hidden: [63, 62],
  },
  ch3: {
    lore: [
      { id: "peach", x: 70, y: 41, r: 5 },
      { id: "caves", x: 59, y: 13, r: 4 },
      { id: "sun", x: 92, y: 6, r: 4 },
    ],
    pool: { x: 15, y: 77, w: 20, h: 11 },
    blossoms: [],
    hidden: [37, 64],
  },
}

export const MAP_INTERACT_CSS = `
.story-map-taps { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
.story-map-taps > * { pointer-events: auto; }
.story-map-spot {
  position: absolute; transform: translate(-50%, -50%); aspect-ratio: 1; min-width: 44px;
  padding: 0; border: 2px dashed transparent; border-radius: 50%; background: none; cursor: pointer;
  transition: border-color 0.2s;
}
.story-map-spot.is-pool { aspect-ratio: auto; }
.story-map-spot:hover, .story-map-spot:focus-visible { border-color: #fff4cfaa; outline: none; }
.story-map-bloom {
  position: absolute; width: max(12px, 1.5cqw); transform: translate(-50%, -50%);
  pointer-events: none; filter: drop-shadow(0 0 0.4cqw #ffd76a);
}
.story-map-hidden {
  position: absolute; width: max(14px, 1.2cqw); aspect-ratio: 1; transform: translate(-50%, -50%);
  padding: 0; border: 0; background: none; cursor: pointer; opacity: 0.38;
  animation: story-hidden-faint 3.2s ease-in-out infinite;
}
.story-map-hidden::after { content: ""; position: absolute; inset: -14px; }
.story-map-hidden:focus-visible { outline: 3px solid var(--bm-focus); opacity: 1; }
@keyframes story-hidden-faint { 50% { opacity: 0.16; } }
.story-map-ripple {
  position: absolute; width: 0; aspect-ratio: 1; border-radius: 50%; pointer-events: none;
  border: 2px solid #eef4ff; box-shadow: 0 0 10px #d8e6ff;
  transform: translate(-50%, -50%) scaleY(0.38);
  animation: story-ripple 1.8s ease-out forwards;
}
@keyframes story-ripple { to { width: 14cqw; opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .story-map-hidden { animation: none; }
  .story-map-ripple { display: none; }
}
`

const BLOOM = `<svg viewBox="-10 -10 20 20" aria-hidden="true">${[0, 72, 144, 216, 288]
  .map((a) => `<ellipse rx="3.4" ry="5" cy="-4.4" fill="#ffd86b" transform="rotate(${a})"/>`)
  .join("")}<circle r="2.6" fill="#f39a2e"/></svg>`

/** Levels with a seed in this chapter, in play order. */
function seedLevels(chapter: StoryChapterId): string[] {
  return listStoryLevels()
    .filter((level) => (level.chapter ?? "ch1") === chapter && levelHaul(level.id).seed)
    .map((level) => level.id)
}

export function tapsHtml(chapter: StoryChapterId, save: SaveV1): string {
  const taps = MAP_TAPS[chapter]
  const found = new Set(save.progress.story.keepsakes)
  const blooms = seedLevels(chapter)
    .map((id, i) => (found.has(id) && taps.blossoms[i] ? taps.blossoms[i] : null))
    .filter((p): p is readonly [number, number] => p !== null)
    .map(([x, y]) => `<span class="story-map-bloom" style="left:${x}%; top:${y}%">${BLOOM}</span>`)
    .join("")
  const lore = taps.lore
    .map(
      (spot) =>
        `<button type="button" class="story-map-spot" data-lore="${spot.id}" style="left:${spot.x}%; top:${spot.y}%; width:${spot.r * 2}%"
          aria-label="${t(`story.map.lore.${spot.id}.title`)}"></button>`,
    )
    .join("")
  const { pool } = taps
  const water = `<button type="button" class="story-map-spot is-pool" data-ui="pool" style="left:${pool.x}%; top:${pool.y}%; width:${pool.w}%; height:${pool.h}%"
    aria-label="${t("story.map.pool.title")}"></button>`
  const hidden = save.progress.story.mapBlossoms.includes(chapter)
    ? ""
    : `<button type="button" class="story-map-hidden" data-ui="hiddenBloom" style="left:${taps.hidden[0]}%; top:${taps.hidden[1]}%"
        aria-label="${t("story.map.hidden.label")}">${BLOOM}</button>`
  return `<div class="story-map-taps">${blooms}${lore}${water}${hidden}</div>`
}

/** The first world in the chapter that is open but not fully cleared, if any. */
export function nextWorld(save: SaveV1, worlds: readonly StoryWorldNode[]): StoryWorldNode | null {
  return (
    worlds.find((world) => {
      if (world.status === "soon" || !isWorldUnlocked(save, world.id)) return false
      const counts = worldClearCount(save, world.id)
      return counts.done < counts.total
    }) ?? null
  )
}

export type TapDeps = {
  chapter: StoryChapterId
  worlds: readonly StoryWorldNode[]
  getSave: () => SaveV1
  persist: () => Promise<void>
  showHint: (x: number, y: number, html: string) => void
  sfx: (id: "confirm") => void
}

export function bindTaps(frame: HTMLElement, deps: TapDeps): void {
  const taps = MAP_TAPS[deps.chapter]
  const layer = frame.querySelector<HTMLElement>(".story-map-taps")
  if (!layer) return
  for (const spot of taps.lore) {
    const btn = layer.querySelector<HTMLButtonElement>(`[data-lore="${spot.id}"]`)
    if (!btn) continue
    btn.onclick = () => {
      deps.sfx("confirm")
      deps.showHint(spot.x, spot.y - spot.r, `<b>${t(`story.map.lore.${spot.id}.title`)}</b>${t(`story.map.lore.${spot.id}.line`)}`)
    }
  }
  const pool = layer.querySelector<HTMLButtonElement>("[data-ui=pool]")
  if (pool) {
    pool.onclick = (event) => {
      const rect = frame.getBoundingClientRect()
      const x = event.clientX ? ((event.clientX - rect.left) / rect.width) * 100 : taps.pool.x
      const y = event.clientY ? ((event.clientY - rect.top) / rect.height) * 100 : taps.pool.y
      for (let k = 0; k < 3; k += 1) {
        window.setTimeout(() => {
          const ring = document.createElement("span")
          ring.className = "story-map-ripple"
          ring.style.left = `${x}%`
          ring.style.top = `${y}%`
          layer.append(ring)
          window.setTimeout(() => ring.remove(), 1900)
        }, k * 260)
      }
      const next = nextWorld(deps.getSave(), deps.worlds)
      const line = next
        ? t("story.map.pool.next", { world: t(`story.world.${next.id}.title`) })
        : t("story.map.pool.done")
      deps.showHint(taps.pool.x, taps.pool.y - taps.pool.h / 2, `<b>${t("story.map.pool.title")}</b>${line}`)
    }
  }
  const hidden = layer.querySelector<HTMLButtonElement>("[data-ui=hiddenBloom]")
  if (hidden) {
    hidden.onclick = () => {
      const save = deps.getSave()
      if (!save.progress.story.mapBlossoms.includes(deps.chapter)) {
        save.progress.story.mapBlossoms.push(deps.chapter)
      }
      const n = new Set(save.progress.story.mapBlossoms).size
      hidden.remove()
      deps.sfx("confirm")
      const line = n >= MAP_BLOSSOM_TOTAL ? t("story.map.hidden.all") : t("story.map.hidden.found", { n, total: MAP_BLOSSOM_TOTAL })
      deps.showHint(taps.hidden[0], taps.hidden[1] - 2, `<b>${t("story.map.hidden.title")}</b>${line}`)
      void deps.persist()
    }
  }
}
