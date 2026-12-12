import type { SaveV1 } from "../../core/save"
import { t } from "../../core/i18n"
import { icon } from "../../ui/icons"
import { lanternMark, levelHaul } from "./mapProgress"
import { isWorldUnlocked, worldClearCount, type StoryChapterId, type StoryStation, type StoryWorldNode } from "./path"
import { formatStoryTime } from "./storyTimes"

/** Pins, clouds over locked worlds, the progress sky and station stats for the story map. */
export const MAP_VIEW_CSS = `
.story-path-frame.is-art { container-type: inline-size; }
.story-map-sky {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  mix-blend-mode: multiply; transition: opacity 1.2s;
  background: linear-gradient(105deg, #ffffff00 0%, #3b468f 55%, #1c2262 100%);
}
.story-map-fx { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; }
.story-map-clouds { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
.story-map-cloud { position: absolute; width: 0; height: 0; }
.story-map-cloud i {
  position: absolute; border-radius: 50%;
  background: radial-gradient(circle, #fbfbff 0%, #eef0fb 40%, #e6e9f7c0 56%, #e6e9f700 72%);
}
.story-map-cloud.is-parting i { animation: story-cloud-part 1.6s cubic-bezier(0.3, 0.7, 0.2, 1) 0.35s forwards; }
@keyframes story-cloud-part {
  to { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1.5); }
}
.story-pin {
  position: absolute; z-index: 3; transform: translate(-50%, -50%);
  display: grid; justify-items: center; gap: 0.35cqw;
  padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer;
}
.story-pin .medal {
  width: max(30px, 3.2cqw); height: max(30px, 3.2cqw); border-radius: 50%;
  display: grid; place-items: center;
  background: radial-gradient(circle at 35% 30%, #3a4578, #1a2040);
  border: 2px solid #f6dc9488; color: #f6dc94;
  font: 700 max(13px, 1.3cqw) var(--bm-font-display);
  box-shadow: 0 4px 14px #0009;
}
.story-pin .pips { display: flex; gap: 3px; }
.story-pin .pips b {
  width: max(6px, 0.55cqw); height: max(6px, 0.55cqw); border-radius: 50%;
  background: #ffffff55; border: 1px solid #0007;
}
.story-pin .pips b.on { background: #f0c35a; }
.story-pin .name {
  font: 800 max(11px, 0.95cqw) var(--bm-font-ui); color: #fff; white-space: nowrap;
  background: #141a32e6; padding: 2px 9px; border-radius: 999px;
  opacity: 0; transform: translateY(-4px); transition: opacity 0.18s, transform 0.18s;
}
.story-pin:hover .name, .story-pin:focus-visible .name, .story-pin.is-open .name { opacity: 1; transform: none; }
.story-pin:focus-visible { outline: none; }
.story-pin:focus-visible .medal { outline: 3px solid var(--bm-focus); outline-offset: 2px; }
.story-pin.is-current .medal { border-color: #f0c35a; animation: story-pin-glow 2.4s ease-in-out infinite; }
.story-pin.is-open .medal { background: radial-gradient(circle at 35% 30%, #f6dc94, #c99a32); color: #2a2410; border-color: #fff4cf; }
.story-pin.is-locked .medal, .story-pin.is-soon .medal { color: #d6d9ea; border-color: #ffffff44; }
.story-pin.is-soon { cursor: default; }
@keyframes story-pin-glow { 50% { box-shadow: 0 0 0 0.6cqw #f0c35a40, 0 4px 14px #0009; } }
.story-map-hint {
  position: absolute; z-index: 6; max-width: 260px; pointer-events: none;
  transform: translate(-50%, calc(-100% - 12px));
  background: #fffaf0; color: #2a2520; border-radius: 14px; padding: 8px 12px;
  font: 600 14px/1.35 var(--bm-font-ui); box-shadow: 0 8px 24px #0008;
}
.story-map-hint b { display: block; font: 600 15px var(--bm-font-display); }
.story-map-hint[hidden] { display: none; }
.story-path-meta { display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: center; font-size: 12px; color: var(--bm-muted); }
.story-path-meta .lantern { display: inline-block; width: 9px; height: 12px; border-radius: 4px 4px 2px 2px; margin-right: 4px; vertical-align: -1px; }
.story-path-meta .m1 { background: #c9834c; }
.story-path-meta .m2 { background: #c7cfdc; }
.story-path-meta .m3 { background: #f2c94c; box-shadow: 0 0 6px #f2c94c99; }
@media (prefers-reduced-motion: reduce) {
  .story-pin.is-current .medal { animation: none; }
  .story-map-cloud.is-parting i { animation: none; opacity: 0; }
  .story-map-sky { transition: none; }
}
`

/** Soft puffs around a locked world: [dx, dy, size] in % of the map width. */
const PUFFS: readonly [number, number, number][] = [
  [0, 0, 13], [-6.5, 1.5, 10], [6.5, 1.5, 11], [-3, -3.5, 9], [3.5, -3, 9], [0, 4, 11],
]

export type PinState = { unlocked: boolean; soon: boolean; current: boolean; open: boolean }

export function pinHtml(world: StoryWorldNode, index: number, save: SaveV1, state: PinState): string {
  const counts = worldClearCount(save, world.id)
  const title = t(`story.world.${world.id}.title`)
  const blocked = state.soon || !state.unlocked
  const pips = Array.from({ length: Math.min(5, counts.total) }, (_, k) => `<b class="${k < counts.done ? "on" : ""}"></b>`).join("")
  const status = state.soon ? t("common.soon") : state.unlocked ? `${counts.done}/${counts.total}` : t("common.locked")
  const cls = [
    "story-pin",
    state.current && "is-current",
    state.open && "is-open",
    state.soon && "is-soon",
    !state.soon && !state.unlocked && "is-locked",
  ].filter(Boolean).join(" ")
  return `
    <button type="button" class="${cls}" style="left:${world.x}%; top:${world.y}%" data-world="${world.id}"
      aria-label="${title}, ${status}" ${state.soon ? "disabled" : ""}>
      <span class="medal">${blocked ? icon("lock", 16) : index + 1}</span>
      <span class="pips">${pips}</span>
      <span class="name">${title}</span>
    </button>`
}

/**
 * Cloud cover for every world the player can't enter yet, plus a parting cloud for each
 * world that unlocked since the map last showed it. Returns the ids now revealed.
 */
export function cloudsHtml(worlds: readonly StoryWorldNode[], save: SaveV1): { html: string; revealed: string[] } {
  const seen = new Set(save.progress.story.mapSeen)
  const revealed: string[] = []
  const html = worlds
    .map((world) => {
      const open = world.status !== "soon" && isWorldUnlocked(save, world.id)
      if (open && seen.has(world.id)) {
        return ""
      }
      if (open) {
        revealed.push(world.id)
      }
      const puffs = PUFFS.map(
        ([dx, dy, size]) =>
          `<i style="left:${dx - size / 2}cqw; top:${dy - size / 2}cqw; width:${size}cqw; height:${size}cqw; --dx:${dx * 1.4}cqw; --dy:${dy * 1.4}cqw"></i>`,
      ).join("")
      return `<div class="story-map-cloud${open ? " is-parting" : ""}" style="left:${world.x}%; top:${world.y}%">${puffs}</div>`
    })
    .join("")
  return { html: `<div class="story-map-clouds" aria-hidden="true">${html}</div>`, revealed }
}

/**
 * How far into the night the Chapter 1 sky has turned: the One Night Timeline runs from
 * golden hour at the burrow to deep night at the palace. Other chapters keep their art.
 */
export function skyOpacity(save: SaveV1, chapter: StoryChapterId, worlds: readonly StoryWorldNode[]): number {
  if (chapter !== "ch1" || worlds.length === 0) {
    return 0
  }
  const done = worlds.filter((world) => {
    const counts = worldClearCount(save, world.id)
    return counts.total > 0 && counts.done >= counts.total
  }).length
  return Math.min(0.6, 0.06 + (0.54 * done) / worlds.length)
}

/** Best time, carrots, seed and lantern mark for a level station the player has cleared. */
export function stationMetaHtml(save: SaveV1, station: StoryStation): string {
  if (station.kind !== "level" || !station.levelId) {
    return ""
  }
  const mark = lanternMark(save, station.levelId)
  if (mark === 0) {
    return ""
  }
  const story = save.progress.story
  const haul = levelHaul(station.levelId)
  const best = story.times.best[station.id] ?? story.times.best[station.levelId]
  const parts = [
    `<span><i class="lantern m${mark}"></i>${t(`story.map.mark.${mark}`)}</span>`,
    best === undefined ? "" : `<span>${formatStoryTime(best)}</span>`,
    haul.carrots > 0 ? `<span>${t("story.map.carrots", { n: Math.min(haul.carrots, story.carrots[station.levelId] ?? 0), total: haul.carrots })}</span>` : "",
    haul.seed ? `<span>${story.keepsakes.includes(station.levelId) ? t("story.map.seed") : t("story.map.noSeed")}</span>` : "",
  ]
  return `<span class="story-path-meta">${parts.join("")}</span>`
}
