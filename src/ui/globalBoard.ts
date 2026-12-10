import { t } from "../core/i18n"
import type { BoardView } from "../core/leaderboard/boards"
import { displayName, nameTag, randomName } from "../core/leaderboard/names"
import { setSharing } from "../core/leaderboard/share"
import { getPlatform } from "../core/platform"
import { getSave, persistSave } from "../core/session"
import { bindSegmented, segmented, toggle } from "./controls"

export type BoardScope = { value: string; label: string }

let lastView: "mine" | "all" = "mine"

/**
 * The player's own times next to the opt-in global board. `mineHtml` is the scene's local view.
 * Builds without a board server show only `mineHtml`. Nothing is fetched until "Everyone" opens.
 */
export function globalBoardHtml(mineHtml: string): string {
  if (!getPlatform().leaderboard.available) {
    return mineHtml
  }
  const save = getSave()
  const view = segmented({
    name: "boardView",
    label: t("story.board.open"),
    value: lastView,
    options: [
      { value: "mine", label: t("board.view.mine") },
      { value: "all", label: t("board.view.all") },
    ],
  })
  return `
    <div class="bm-gboard" data-ui="gboard">
      ${view}
      <div data-gpane="mine" ${lastView === "mine" ? "" : "hidden"}>${mineHtml}</div>
      <div data-gpane="all" ${lastView === "all" ? "" : "hidden"}>
        ${toggle({ label: t("board.share"), checked: save.settings.shareTimes, attr: 'data-ui="shareTimes"' })}
        <div class="bm-gboard-me" data-ui="gMe" ${save.settings.shareTimes ? "" : "hidden"}>
          <span data-ui="gName"></span>
          <button type="button" class="bm-btn ghost" data-ui="gReroll">${t("board.reroll")}</button>
          <button type="button" class="bm-btn ghost" data-ui="gRemove">${t("board.remove")}</button>
        </div>
        <div class="bm-gboard-scopes" data-ui="gScopes"></div>
        <div class="bm-gboard-list" data-ui="gList" aria-live="polite"></div>
        <p class="bm-note">${t("board.privacy")}</p>
      </div>
    </div>`
}

/** Wires the board. `scopes` is read on each refresh, so a scene can change it (Endless difficulty). */
export function bindGlobalBoard(root: ParentNode, opts: { scopes: () => BoardScope[]; format: (value: number) => string }): { refresh: () => void } {
  const box = root.querySelector<HTMLElement>("[data-ui=gboard]")
  if (!box) {
    return { refresh: () => {} }
  }
  const el = <T extends HTMLElement>(ui: string): T => box.querySelector<T>(`[data-ui=${ui}]`)!
  const pane = (id: string): HTMLElement => box.querySelector<HTMLElement>(`[data-gpane=${id}]`)!
  let scope = ""
  let ask = 0

  const paintName = (): void => {
    const save = getSave()
    el("gMe").hidden = !save.settings.shareTimes
    el("gName").textContent = save.player.boardId
      ? t("board.you", { name: displayName(save.player.boardName, nameTag(save.player.boardId), t) })
      : ""
  }
  const paintScopes = (): void => {
    const list = opts.scopes()
    if (!list.some((s) => s.value === scope)) {
      scope = list[0]?.value ?? ""
    }
    const chips = el("gScopes")
    chips.innerHTML = list.length > 1 ? segmented({ name: "boardScope", label: t("board.view.all"), value: scope, options: list }) : ""
    bindSegmented(chips, "boardScope", (value) => {
      scope = value
      void load()
    })
  }
  const paintRows = (view: BoardView | null): void => {
    const list = el("gList")
    if (!view) {
      list.innerHTML = `<p class="bm-note">${t("board.offline")}</p>`
      return
    }
    if (view.rows.length === 0) {
      list.innerHTML = `<p class="bm-note">${t("board.empty")}</p>`
      return
    }
    const row = (r: BoardView["rows"][number]): string =>
      `<li class="${r.mine ? "mine" : ""}"><span>${r.rank}</span><span>${displayName(r.name, r.tag, t)}</span><span>${opts.format(r.value)}</span></li>`
    const me = view.me && !view.rows.some((r) => r.mine) ? `<li class="gap" aria-hidden="true">…</li>${row(view.me)}` : ""
    list.innerHTML = `<ol>${view.rows.map(row).join("")}${me}</ol>`
  }
  const load = async (): Promise<void> => {
    const turn = ++ask
    el("gList").innerHTML = `<p class="bm-note">${t("board.loading")}</p>`
    const save = getSave()
    const view = await getPlatform().leaderboard.top(scope, save.settings.shareTimes ? save.player.boardId : undefined)
    if (turn === ask) {
      paintRows(view)
    }
  }
  const refresh = (): void => {
    paintScopes()
    paintName()
    if (!pane("all").hidden) {
      void load()
    }
  }

  bindSegmented(box, "boardView", (value) => {
    lastView = value === "all" ? "all" : "mine"
    pane("mine").hidden = lastView !== "mine"
    pane("all").hidden = lastView !== "all"
    refresh()
  })
  el<HTMLInputElement>("shareTimes").addEventListener("change", (event) => {
    setSharing(getSave(), (event.target as HTMLInputElement).checked)
    void persistSave()
    refresh()
  })
  el("gReroll").onclick = () => {
    const save = getSave()
    save.player.boardName = randomName()
    void persistSave()
    paintName()
    void getPlatform().leaderboard.rename(save.player.boardId, save.player.boardName).then(() => load())
  }
  const remove = el<HTMLButtonElement>("gRemove")
  remove.onclick = () => {
    if (remove.dataset.armed !== "1") {
      remove.dataset.armed = "1"
      remove.textContent = t("board.removeConfirm")
      return
    }
    remove.dataset.armed = ""
    remove.textContent = t("board.remove")
    const save = getSave()
    const id = save.player.boardId
    setSharing(save, false)
    // A fresh id next time, so nothing links the old rows to the new ones.
    save.player.boardId = ""
    el<HTMLInputElement>("shareTimes").checked = false
    void persistSave()
    paintName()
    void getPlatform().leaderboard.remove(id).then(() => load())
  }
  refresh()
  return { refresh }
}

/** Top five of one scope as a short list, for result cards. Empty when the board says nothing. */
export async function topFiveHtml(scope: string, format: (value: number) => string): Promise<string> {
  const save = getSave()
  const view = await getPlatform().leaderboard.top(scope, save.player.boardId || undefined)
  if (!view || view.rows.length === 0) {
    return ""
  }
  const rows = view.rows
    .slice(0, 5)
    .map((r) => `<li class="${r.mine ? "mine" : ""}"><span>${r.rank}</span><span>${displayName(r.name, r.tag, t)}</span><span>${format(r.value)}</span></li>`)
    .join("")
  return `<div class="bm-gboard-list"><ol>${rows}</ol></div>`
}
