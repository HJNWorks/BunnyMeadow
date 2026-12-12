import Phaser from "phaser"
import { devToolsEnabled } from "../../core/devTools"
import { getSave, persistSave } from "../../core/session"
import { mountDomShell, requireEl } from "../../ui/DomShell"
import { t } from "../../core/i18n"
import { getAudio } from "../../core/audio"
import {
  chapterOfWorld,
  defaultExpandedWorld,
  getStation,
  isChapterUnlocked,
  isStationCleared,
  isStationUnlocked,
  isWorldUnlocked,
  listChapters,
  listStations,
  listWorlds,
  type StoryChapterId,
  type StoryStation,
  type StoryWorldId,
} from "./path"
import { mountStoryMapArt } from "./mapArt"
import { iconButton } from "../../ui/controls"
import { icon } from "../../ui/icons"
import { formatStoryTime, storyTimeRows } from "./storyTimes"
import { bindGlobalBoard, globalBoardHtml } from "../../ui/globalBoard"
import { mountMapFx } from "./mapFx"
import { bindTaps, MAP_INTERACT_CSS, tapsHtml } from "./mapInteract"
import { arrive, craneOut, MAP_TRANSITIONS_CSS, zoomInto } from "./mapTransitions"
import { cloudsHtml, MAP_VIEW_CSS, pinHtml, skyOpacity, stationMetaHtml } from "./mapView"

const PATH_CSS = `
.bm-root.story-map-root { overflow: hidden; }
.story-map {
  height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 14px;
  padding: 16px 24px 20px;
  max-width: 1680px;
  margin: 0 auto;
}
.story-map-head { display: flex; align-items: center; gap: 14px; min-width: 0; }
.story-map-head .bm-icon-btn i { width: 42px; height: 42px; }
.story-map-board { margin-left: auto; padding: 10px 20px; }
.story-map-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 320px);
  gap: 20px;
  min-height: 0;
}
.story-map-stage { container-type: size; min-width: 0; min-height: 0; display: grid; place-items: center; }
.story-map-stage .story-path-frame { width: min(100cqw, calc(100cqh * 1672 / 941)); }
.story-map-side {
  align-self: center; max-height: 100%;
  display: flex; flex-direction: column; gap: 10px; min-height: 0; overflow: auto;
  padding: 18px; border-radius: 22px; background: var(--bm-surface); border: 1px solid var(--bm-line);
}
.story-map-side h2 { margin: 0; font: 600 26px/1.1 var(--bm-font-display); }
.story-map-side .bm-tagline { margin: 0 0 4px; font-size: 14px; }
.story-map-close { display: none; }
.story-path-frame {
  position: relative;
  border-radius: 22px;
  border: 1px solid var(--bm-line);
  overflow: hidden;
  background:
    radial-gradient(circle at 92% 10%, #fff8d6 0%, transparent 22%),
    linear-gradient(160deg, #e7f0c8 0%, #d5e3a8 42%, #c5d48a 100%);
  min-height: 420px;
}
.story-path-frame.is-art {
  aspect-ratio: 1672 / 941;
  min-height: 0;
  border-color: #3d456088;
  background: var(--bm-bg);
}
.story-path-frame.is-art .story-path-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  z-index: 0;
}
.story-path-frame.is-art:not(.is-art-ready) .story-path-art,
.story-path-frame.is-art:not(.is-art-ready) .story-pin {
  visibility: hidden;
}
.story-path-chapters {
  display: flex;
  gap: 2px;
  padding: 3px;
  min-width: 0;
  overflow-x: auto;
  border-radius: 16px;
  background: var(--bm-surface);
  border: 1px solid var(--bm-line);
  scrollbar-width: none;
}
.story-path-chapter {
  flex: none;
  border: 0;
  border-radius: 13px;
  background: none;
  color: var(--bm-muted);
  font: 800 14px var(--bm-font-ui);
  padding: 9px 16px;
  white-space: nowrap;
  cursor: pointer;
}
.story-path-chapter:hover { color: var(--bm-ink); }
.story-path-chapter.is-on { background: var(--bm-accent); color: var(--bm-on-accent); }
.story-path-chapter:focus-visible { outline: 3px solid var(--bm-focus); outline-offset: 1px; }
.story-path-chapter.is-locked,
.story-path-chapter.is-soon { opacity: 0.55; cursor: default; }
.story-path-rail {
  display: grid;
  gap: 8px;
}
.story-path-rail[hidden] { display: none; }
.story-path-station {
  display:flex; gap:14px; align-items:center; text-align:left;
  width:100%; padding:10px 12px; border-radius:16px;
  border:1px solid var(--bm-line); background:var(--bm-bg); color:inherit; font:inherit; cursor:pointer;
}
.story-path-station:not(:disabled):hover { border-color: var(--bm-accent); }
.story-path-station .bm-eyebrow { margin-left: auto; font-size: 10px; letter-spacing: 1.5px; }
.story-path-station:disabled { opacity:0.55; cursor:not-allowed; }
.story-path-station .idx {
  flex:0 0 auto; width:34px; height:34px; border-radius:12px;
  display:inline-flex; align-items:center; justify-content:center;
  background:var(--bm-icon-well); color:var(--bm-accent); font-weight:800; font-size:12px;
}
.story-path-station .copy { display:flex; flex-direction:column; gap:2px; min-width:0; }
.story-path-station strong { font-size:14px; }
.story-path-station span { font-size:12px; color:var(--bm-muted); line-height: 1.35; }
.story-beat {
  position: fixed; inset: 0; z-index: 50;
  display:flex; align-items:center; justify-content:center;
  background: var(--bm-scrim); pointer-events: auto;
}
.story-beat[hidden] { display:none !important; }
.story-beat-card {
  width: min(560px, 92vw); background:var(--bm-surface); border-radius:24px;
  padding:26px; border:1px solid var(--bm-line); box-shadow:0 16px 40px #26432433;
  font: 18px var(--bm-font-display); color:var(--bm-ink);
}
.story-beat-card .bm-eyebrow { margin-bottom: 8px; }
.story-beat-card h2 { margin: 0 0 10px; font-size: 28px; font-weight: 400; }
.story-beat-card p { margin: 0 0 10px; line-height: 1.45; }
.story-beat-card .bm-btn { margin-top: 12px; }
.story-board { font: 15px var(--bm-font-ui); max-height: 82vh; display: flex; flex-direction: column; }
.story-board-body { overflow: auto; min-height: 0; margin-bottom: 12px; }
.story-board h2 { margin: 0 0 8px; font-size: 24px; font-weight: 600; font-family: var(--bm-font-display); }
.story-board p { margin: 0 0 8px; }
.story-board ul { margin: 0 0 12px; padding-left: 18px; }
.story-path-dev { opacity: 0.72; font-size: 12px; padding: 10px 14px; }
@media (max-width: 900px) and (min-height: 561px) {
  .story-map-body { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
  .story-map-stage { container-type: inline-size; }
  .story-map-stage .story-path-frame { width: 100%; }
}
@media (max-height: 560px) {
  .story-map { padding: 8px 12px 10px; gap: 8px; }
  .story-map-head .bm-icon-btn i { width: 36px; height: 36px; }
  .story-path-chapter { padding: 7px 12px; font-size: 13px; }
  .story-map-board { padding: 8px 14px; font-size: 13px; }
  .story-map-body { grid-template-columns: 1fr; position: relative; overflow: clip; }
  .story-map-side {
    position: absolute; top: 0; right: 0; bottom: 0; width: min(340px, 70%); z-index: 5; max-height: none; align-self: stretch;
    transform: translateX(calc(100% + 16px)); visibility: hidden; transition: transform 0.2s, visibility 0s 0.2s; box-shadow: -10px 0 30px #0003;
  }
  .story-map-side.is-open { transform: none; visibility: visible; transition: transform 0.2s; }
  .story-map-close { display: inline-grid; place-items: center; align-self: flex-start; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--bm-line); background: var(--bm-bg); color: var(--bm-ink); cursor: pointer; transform: scaleX(-1); }
  .story-map-side h2 { font-size: 20px; }
}
.story-path-dev[aria-pressed="true"] {
  opacity: 1;
  background: var(--bm-accent);
  color: var(--bm-surface);
}
`

export class WorldMapScene extends Phaser.Scene {
  private expanded: StoryWorldId = "w0"
  private chapter: StoryChapterId = "ch1"
  private beatRoot: HTMLElement | null = null
  private frame: HTMLElement | null = null
  private side: HTMLElement | null = null
  private leaving = false

  constructor() {
    super("WorldMap")
  }

  create(data?: { chapter?: StoryChapterId; via?: "crane" }): void {
    this.leaving = false
    getAudio().playMusic("menu")
    const save = getSave()
    const suggested = defaultExpandedWorld(save)
    this.chapter = data?.chapter ?? chapterOfWorld(suggested)
    if (!isChapterUnlocked(save, this.chapter)) {
      this.chapter = "ch1"
    }
    const worlds = listWorlds(this.chapter)
    const inChapter = worlds.find((world) => world.id === suggested)
    this.expanded = inChapter ? suggested : (worlds[0]?.id ?? "w0")

    const nodes = worlds
      .map((world, index) =>
        pinHtml(world, index, save, {
          unlocked: isWorldUnlocked(save, world.id),
          soon: world.status === "soon",
          current: world.id === suggested,
          open: this.expanded === world.id,
        }),
      )
      .join("")
    const clouds = cloudsHtml(worlds, save)
    const sky = skyOpacity(save, this.chapter, worlds)

    const chapterChips = listChapters()
      .map((chapter) => {
        const unlocked = isChapterUnlocked(save, chapter.id)
        const soon = chapter.status === "soon"
        const on = this.chapter === chapter.id
        const locked = !soon && !unlocked
        return `
          <button type="button"
            class="story-path-chapter${on ? " is-on" : ""}${locked ? " is-locked" : ""}${soon ? " is-soon" : ""}"
            data-chapter="${chapter.id}"
            ${soon || locked ? "disabled" : ""}>
            ${t(`story.chapter.${chapter.id}.title`)}
          </button>
        `
      })
      .join("")

    const { root } = mountDomShell(
      this,
      `
      <div class="story-map">
        <header class="story-map-head">
          ${iconButton({ icon: "back", label: t("common.modes"), attr: 'data-ui="back"' })}
          <h1 class="bm-sr-only">${t(`story.path.title.${this.chapter}`)}</h1>
          <nav class="story-path-chapters" aria-label="${t("story.path.eyebrow")}">${chapterChips}</nav>
          <button type="button" class="bm-btn ghost story-map-board" data-ui="board">${t("story.board.open")}</button>
          ${devToolsEnabled() ? `<button type="button" class="bm-btn ghost story-path-dev" data-ui="devUnlock" aria-pressed="${save.progress.story.devUnlockAll ? "true" : "false"}">${save.progress.story.devUnlockAll ? t("story.path.devLock") : t("story.path.devUnlock")}</button>` : ""}
        </header>
        <div class="story-map-body">
          <div class="story-map-stage">
            <div class="story-path-frame is-art" data-ui="frame">
              <div class="story-map-sky" style="opacity:${sky}" aria-hidden="true"></div>
              ${tapsHtml(this.chapter, save)}
              ${clouds.html}
              ${nodes}
              <div class="story-map-hint" data-ui="hint" role="status" hidden></div>
            </div>
          </div>
          <aside class="story-map-side" data-ui="side">
            <button type="button" class="story-map-close" data-ui="sideClose" aria-label="${t("common.back")}">${icon("back", 18)}</button>
            <h2 data-ui="worldTitle"></h2>
            <p class="bm-tagline" data-ui="pathTagline">${t(`story.path.tagline.${this.chapter}`)}</p>
            <div class="story-path-rail" data-ui="rail"></div>
          </aside>
        </div>
      </div>
      <div class="story-beat" data-ui="boardPanel" hidden>
        <section class="story-beat-card story-board">
          <h2>${t("story.board.title")}</h2>
          <div class="story-board-body" data-ui="boardBody"></div>
          <button type="button" class="bm-btn ghost" data-ui="boardClose">${t("common.back")}</button>
        </section>
      </div>
      <div class="story-beat" data-ui="beat" hidden>
        <div class="story-beat-card">
          <div class="bm-eyebrow" data-ui="beatEyebrow">${t("story.path.kind.lore")}</div>
          <h2 data-ui="beatTitle"></h2>
          <div data-ui="beatBody"></div>
          <button type="button" class="bm-btn warm" data-ui="beatContinue">${t("common.continue")}</button>
        </div>
      </div>
      <style>${PATH_CSS}${MAP_VIEW_CSS}${MAP_INTERACT_CSS}${MAP_TRANSITIONS_CSS}</style>
      `,
      { rootClass: "story-map-root" },
    )

    this.beatRoot = requireEl<HTMLElement>(root, "[data-ui=beat]")
    const frame = requireEl<HTMLElement>(root, "[data-ui=frame]")
    mountStoryMapArt(frame, this.chapter)
    this.frame = frame
    if (data?.via === "crane") {
      arrive(frame, save.settings.accessibility.reducedMotion)
    }
    const stopFx = mountMapFx(frame, this.chapter, { reducedMotion: save.settings.accessibility.reducedMotion })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopFx)
    this.events.once(Phaser.Scenes.Events.DESTROY, stopFx)
    if (clouds.revealed.length > 0) {
      save.progress.story.mapSeen.push(...clouds.revealed)
      void persistSave()
    }
    const hint = requireEl<HTMLElement>(root, "[data-ui=hint]")
    let hintTimer = 0
    const showHint = (x: number, y: number, html: string): void => {
      hint.innerHTML = html
      hint.style.left = `${Math.max(14, Math.min(86, x))}%`
      hint.style.top = `${Math.max(16, y)}%`
      hint.hidden = false
      window.clearTimeout(hintTimer)
      hintTimer = window.setTimeout(() => (hint.hidden = true), 3600)
    }
    bindTaps(frame, {
      chapter: this.chapter,
      worlds,
      getSave,
      persist: persistSave,
      showHint,
      sfx: (id) => getAudio().playSfx(id),
    })
    const rail = requireEl<HTMLElement>(root, "[data-ui=rail]")
    const tagline = requireEl<HTMLElement>(root, "[data-ui=pathTagline]")

    const side = requireEl<HTMLElement>(root, "[data-ui=side]")
    this.side = side
    const worldTitle = requireEl<HTMLElement>(root, "[data-ui=worldTitle]")
    requireEl<HTMLButtonElement>(root, "[data-ui=sideClose]").onclick = () => side.classList.remove("is-open")
    const renderRail = (): void => {
      const stations = listStations(this.expanded)
      const world = worlds.find((entry) => entry.id === this.expanded)
      worldTitle.textContent = world ? t(`story.world.${world.id}.title`) : ""
      if (!world || world.status === "soon" || !isWorldUnlocked(getSave(), world.id)) {
        rail.hidden = true
        rail.innerHTML = ""
        tagline.textContent = t(`story.path.tagline.${this.chapter}`)
        return
      }
      rail.hidden = false
      tagline.textContent =
        world.id === "w0" ? t("story.path.taglineW0") : t(`story.path.tagline.${this.chapter}`)
      rail.innerHTML = stations
        .map((station, index) => this.stationButton(station, index))
        .join("")
      for (const station of stations) {
        const btn = rail.querySelector(`[data-station="${station.id}"]`) as HTMLButtonElement | null
        if (!btn || btn.disabled) {
          continue
        }
        btn.onclick = () => this.openStation(station.id)
      }
    }

    const syncNodes = (): void => {
      for (const world of worlds) {
        const btn = root.querySelector(`[data-world="${world.id}"]`) as HTMLButtonElement | null
        if (!btn) {
          continue
        }
        btn.classList.toggle("is-open", this.expanded === world.id)
      }
      renderRail()
    }

    for (const world of worlds) {
      const btn = root.querySelector(`[data-world="${world.id}"]`) as HTMLButtonElement | null
      if (!btn || world.status === "soon") {
        continue
      }
      btn.onclick = () => {
        if (!isWorldUnlocked(getSave(), world.id)) {
          const before = worlds[worlds.indexOf(world) - 1]
          showHint(
            world.x,
            world.y - 5,
            `<b>${t(`story.world.${world.id}.title`)}</b>${before ? t("story.map.lockHint", { world: t(`story.world.${before.id}.title`) }) : t("common.locked")}`,
          )
          return
        }
        getAudio().playSfx("confirm")
        hint.hidden = true
        this.expanded = world.id
        side.classList.add("is-open")
        syncNodes()
      }
    }

    for (const chapter of listChapters()) {
      const btn = root.querySelector(`[data-chapter="${chapter.id}"]`) as HTMLButtonElement | null
      if (!btn || btn.disabled) {
        continue
      }
      btn.onclick = () => {
        if (chapter.id === this.chapter) {
          return
        }
        if (this.leaving) {
          return
        }
        this.leaving = true
        getAudio().playSfx("confirm")
        void craneOut(frame, getSave().settings.accessibility.reducedMotion).then(() => {
          if (this.sys.isActive()) {
            this.scene.start("WorldMap", { chapter: chapter.id, via: "crane" })
          }
        })
      }
    }

    requireEl<HTMLButtonElement>(root, "[data-ui=back]").onclick = () => {
      getAudio().playSfx("cancel")
      this.scene.start("ModeSelect")
    }
    const board = requireEl<HTMLElement>(root, "[data-ui=boardPanel]")
    const boardBody = requireEl<HTMLElement>(root, "[data-ui=boardBody]")
    const paintBoard = (): void => {
      const rows = storyTimeRows(getSave())
      const blank = t("story.board.blank")
      const chapters = rows.chapters
        .map((chapter) => {
          const stations = chapter.stations
            .map((station) => {
              const tries = station.attempts.map((ms) => formatStoryTime(ms)).join(", ")
              const best = station.best === null ? blank : formatStoryTime(station.best)
              return `<li>${station.title}: ${t("story.board.best", { time: best })}${tries ? ` (${tries})` : ""}</li>`
            })
            .join("")
          const sum = chapter.sum === null ? blank : formatStoryTime(chapter.sum)
          return `<p><strong>${t(`story.chapter.${chapter.id}.title`)}</strong> ${sum}</p><ul>${stations}</ul>`
        })
        .join("")
      const total = rows.total === null ? blank : formatStoryTime(rows.total)
      boardBody.innerHTML = globalBoardHtml(`${chapters}<p><strong>${t("story.board.total")}</strong> ${total}</p>`)
      bindGlobalBoard(boardBody, {
        scopes: () => [
          { value: "story:total", label: t("story.board.total") },
          ...rows.chapters.map((chapter) => ({ value: `story:${chapter.id}`, label: t(`story.chapter.${chapter.id}.title`) })),
        ],
        format: formatStoryTime,
      })
    }
    requireEl<HTMLButtonElement>(root, "[data-ui=board]").onclick = () => {
      getAudio().playSfx("confirm")
      paintBoard()
      board.hidden = false
    }
    requireEl<HTMLButtonElement>(root, "[data-ui=boardClose]").onclick = () => {
      getAudio().playSfx("cancel")
      board.hidden = true
    }

    const devUnlock = root.querySelector<HTMLButtonElement>("[data-ui=devUnlock]")
    if (devUnlock) {
      devUnlock.onclick = () => {
        getAudio().playSfx("confirm")
        void this.toggleDevUnlock()
      }
    }

    requireEl<HTMLButtonElement>(root, "[data-ui=beatContinue]").onclick = () => {
      getAudio().playSfx("confirm")
      void this.finishBeat()
    }

    syncNodes()
  }

  private async toggleDevUnlock(): Promise<void> {
    const save = getSave()
    save.progress.story.devUnlockAll = !save.progress.story.devUnlockAll
    await persistSave()
    this.scene.start("WorldMap", { chapter: this.chapter })
  }

  private stationButton(station: StoryStation, index: number): string {
    const save = getSave()
    const unlocked = isStationUnlocked(save, station.id)
    const done = isStationCleared(save, station.id)
    const kindLabel =
      station.kind === "lore"
        ? t("story.path.kind.lore")
        : station.kind === "controls"
          ? t("story.path.kind.controls")
          : t("story.path.kind.level")
    const label = station.soon
      ? t("common.soon")
      : done
        ? t("common.done")
        : unlocked
          ? station.kind === "level"
            ? t("common.open")
            : t("common.read")
          : t("common.locked")
    const blurb = t(`story.station.${station.id}.blurb`)
    const titleKey = station.levelId ? `story.level.${station.levelId}.name` : `story.station.${station.id}.title`
    const shownTitle = t(titleKey)
    return `
      <button type="button" class="story-path-station" data-station="${station.id}" ${unlocked ? "" : "disabled"}>
        <span class="idx">${index + 1}</span>
        <span class="copy">
          <strong>${shownTitle}${done ? " ✓" : ""}${station.soon ? ` · ${t("common.soon")}` : ""}</strong>
          <span>${station.soon ? t("mode.soon") : `${kindLabel} · ${station.levelId ? t(`story.level.${station.levelId}.objective`) : blurb}`}</span>
          ${stationMetaHtml(save, station)}
        </span>
        <span class="bm-eyebrow">${label}</span>
      </button>
    `
  }

  private openStation(stationId: string): void {
    const station = getStation(stationId)
    if (!station || !isStationUnlocked(getSave(), station.id)) {
      return
    }
    getAudio().playSfx("confirm")
    if (station.kind === "level" && station.levelId && !station.soon) {
      if (this.leaving) {
        return
      }
      this.leaving = true
      const world = listWorlds(this.chapter).find((entry) => entry.id === this.expanded)
      this.side?.classList.remove("is-open")
      const go = (): void => {
        if (this.sys.isActive()) {
          this.scene.start("Story", { levelId: station.levelId })
        }
      }
      if (!this.frame || !world) {
        go()
        return
      }
      void zoomInto(this.frame, world.x, world.y, getSave().settings.accessibility.reducedMotion).then(go)
      return
    }
    this.showBeat(station)
  }

  private showBeat(station: StoryStation): void {
    if (!this.beatRoot) {
      return
    }
    this.beatRoot.dataset.stationId = station.id
    requireEl(this.beatRoot, "[data-ui=beatEyebrow]").textContent =
      station.kind === "controls" ? t("story.path.kind.controls") : t("story.world.w0.title")
    requireEl(this.beatRoot, "[data-ui=beatTitle]").textContent = t(`story.station.${station.id}.title`)
    requireEl(this.beatRoot, "[data-ui=beatBody]").innerHTML = [0, 1]
      .map((index) => t(`story.station.${station.id}.line${index}`))
      .map((line) => `<p>${line}</p>`)
      .join("")
    this.beatRoot.hidden = false
  }

  private async finishBeat(): Promise<void> {
    if (!this.beatRoot) {
      return
    }
    const stationId = this.beatRoot.dataset.stationId
    this.beatRoot.hidden = true
    if (!stationId) {
      return
    }
    const save = getSave()
    if (!save.progress.story.cleared.includes(stationId)) {
      save.progress.story.cleared.push(stationId)
      await persistSave()
    }
    this.scene.restart()
  }
}
