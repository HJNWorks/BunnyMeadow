import Phaser from "phaser"
import { t, setLanguage } from "../core/i18n"
import { getAudio } from "../core/audio"
import { getPlatform } from "../core/platform"
import type { LanguageId } from "../core/save"
import { getSave, persistSave } from "../core/session"
import { applyAccessibilityDom, applyThemeDom, type ThemeId } from "../core/a11y"
import { getInput } from "../core/input"
import { mountDomShell, requireEl } from "../ui/DomShell"
import { bindKeyCapture, bindSegmented, bindSlider, keyBinder, segmented, slider, toggle } from "../ui/controls"
import { icon, type IconName } from "../ui/icons"
import { isEditorEnabled, startEditor } from "../modes/story/editor"
import { writeAllStoryOverlays } from "../modes/story/editor/applyAllMaps"
import { getContentFlags } from "../core/ModeContext"

type Section = "audio" | "assists" | "keys" | "tools"

const A11Y_KEYS = ["invincible", "slowTime", "autoDash", "highContrast", "reducedMotion", "largerText"] as const
const KEY_ACTIONS = [
  ["dash", "settings.dashKey", "KeyR"],
  ["jump", "settings.jumpKey", "Space"],
  ["pause", "settings.pauseKey", "KeyP"],
] as const

// Kept across restarts (language change) so the open section stays open.
let lastSection: Section = "audio"

export class SettingsScene extends Phaser.Scene {
  private returnTo = "Title"
  private returnData: Record<string, unknown> = {}

  constructor() {
    super("Settings")
  }

  init(data?: { returnTo?: string; taskId?: string }): void {
    this.returnTo = data?.returnTo ?? "Title"
    this.returnData = data?.taskId ? { taskId: data.taskId } : {}
  }

  create(): void {
    getAudio().playMusic("menu")
    const save = getSave()
    const showMap = isEditorEnabled()
    const showWorkshop = showMap || getContentFlags().assetWorkshop === true
    const sections: [Section, IconName, string][] = [
      ["audio", "sound", t("settings.section.audio")],
      ["assists", "assist", t("settings.a11y")],
      ["keys", "controls", t("settings.section.keys")],
    ]
    if (showMap || showWorkshop) {
      sections.push(["tools", "tools", t("settings.section.tools")])
    }
    const open = sections.some(([id]) => id === lastSection) ? lastSection : "audio"
    const audio = save.settings.audio

    const panes: Record<Section, string> = {
      audio: `
        ${slider({ label: t("settings.audio.master"), value: audio.master * 100, attr: 'data-ui="master"' })}
        ${slider({ label: t("settings.audio.music"), value: audio.music * 100, attr: 'data-ui="music"' })}
        ${slider({ label: t("settings.audio.sfx"), value: audio.sfx * 100, attr: 'data-ui="sfx"' })}`,
      assists: `
        <div class="bm-set-toggles">
          ${A11Y_KEYS.map((key) => toggle({ label: t(`a11y.${key}`), checked: save.settings.accessibility[key], attr: `data-a11y="${key}"` })).join("")}
        </div>
        <div class="bm-actions bm-start"><button type="button" class="bm-btn ghost" data-ui="fullscreen">${t("settings.fullscreen")}</button></div>`,
      keys: `
        <div class="bm-set-keys">
          ${KEY_ACTIONS.map(([action, label, fallback]) => keyBinder({ label: t(label), code: save.settings.bindings[action][0] ?? fallback, attr: `data-bind="${action}"` })).join("")}
        </div>
        <p class="bm-tagline">${t("settings.keys.hint")}</p>`,
      tools: `
        ${showMap ? `<section class="bm-tool-card"><h3>${t("editor.title")}</h3><p class="bm-tagline">${t("editor.note")}</p>
          <div class="bm-actions bm-start"><button type="button" class="bm-btn" data-ui="editorOpen">${t("editor.open")}</button>
          <button type="button" class="bm-btn ghost" data-ui="applyMaps">${t("editor.applyMaps")}</button></div>
          <p class="bm-tagline" data-ui="applyMapsStatus"></p></section>` : ""}
        ${showWorkshop ? `<section class="bm-tool-card"><h3>${t("workshop.title")}</h3><p class="bm-tagline">${t("workshop.cardNote")}</p>
          <div class="bm-actions bm-start"><button type="button" class="bm-btn" data-ui="openWorkshop">${t("workshop.open")}</button></div></section>` : ""}`,
    }

    const { root } = mountDomShell(
      this,
      `
      <div class="bm-settings2">
        <nav class="bm-set-rail" role="tablist" aria-label="${t("settings.title")}">
          <h1>${t("settings.title")}</h1>
          ${sections
            .map(([id, ico, label]) => `<button type="button" role="tab" class="bm-set-tab" data-tab="${id}" aria-selected="${id === open}">${icon(ico)}<span>${label}</span></button>`)
            .join("")}
          <button type="button" class="bm-btn ghost bm-set-back" data-ui="back">${t("common.back")}</button>
        </nav>
        <main class="bm-set-main">
          <div class="bm-set-top">
            <div><span class="bm-set-label">${t("settings.theme")}</span>${segmented({ name: "theme", label: t("settings.theme"), value: save.settings.theme, options: [{ value: "light", label: t("settings.theme.light") }, { value: "dark", label: t("settings.theme.dark") }] })}</div>
            <div><span class="bm-set-label">${t("settings.language")}</span>${segmented({ name: "language", label: t("settings.language"), value: save.settings.language, options: [{ value: "en", label: "English" }, { value: "de", label: "Deutsch" }, { value: "zh", label: "中文" }] })}</div>
          </div>
          ${sections
            .map(([id, , label]) => `<section class="bm-set-pane" role="tabpanel" data-pane="${id}" ${id === open ? "" : "hidden"}><h2>${label}</h2>${panes[id]}</section>`)
            .join("")}
          <p class="bm-set-saved" data-ui="saved" role="status" aria-live="polite"></p>
        </main>
      </div>
      `,
    )

    const saved = requireEl<HTMLElement>(root, "[data-ui=saved]")
    let savedTimer = 0
    const commit = async (): Promise<void> => {
      await persistSave()
      saved.innerHTML = `${icon("check", 16)}<span>${t("settings.saved")}</span>`
      window.clearTimeout(savedTimer)
      savedTimer = window.setTimeout(() => (saved.textContent = ""), 1800)
    }

    for (const tab of root.querySelectorAll<HTMLButtonElement>("[data-tab]")) {
      tab.onclick = () => {
        lastSection = tab.dataset.tab as Section
        getAudio().playSfx("confirm")
        for (const other of root.querySelectorAll<HTMLButtonElement>("[data-tab]")) {
          other.setAttribute("aria-selected", String(other === tab))
        }
        for (const pane of root.querySelectorAll<HTMLElement>("[data-pane]")) {
          pane.hidden = pane.dataset.pane !== lastSection
        }
      }
    }

    bindSegmented(root, "theme", (value) => {
      getSave().settings.theme = value as ThemeId
      applyThemeDom(value as ThemeId)
      void commit()
    })
    bindSegmented(root, "language", (value) => {
      getSave().settings.language = value as LanguageId
      setLanguage(value as LanguageId)
      void persistSave().then(() => this.scene.restart({ returnTo: this.returnTo, ...this.returnData }))
    })

    const audioSetters = {
      master: (n: number) => getAudio().setMaster(n),
      music: (n: number) => getAudio().setMusic(n),
      sfx: (n: number) => getAudio().setSfx(n),
    }
    for (const [key, set] of Object.entries(audioSetters) as [keyof typeof audioSetters, (n: number) => void][]) {
      bindSlider(
        requireEl<HTMLInputElement>(root, `[data-ui=${key}]`),
        (v) => set(v / 100),
        (v) => {
          getSave().settings.audio[key] = v / 100
          void commit()
        },
      )
    }

    for (const key of A11Y_KEYS) {
      const box = requireEl<HTMLInputElement>(root, `[data-a11y=${key}]`)
      box.onchange = () => {
        const next = getSave()
        next.settings.accessibility[key] = box.checked
        applyAccessibilityDom(next.settings.accessibility)
        void commit()
      }
    }

    const stops = KEY_ACTIONS.map(([action]) =>
      bindKeyCapture(requireEl<HTMLButtonElement>(root, `[data-bind=${action}]`), t("settings.keys.press"), (code) => {
        const next = getSave()
        next.settings.bindings[action] = [code]
        getInput().setBindings(next.settings.bindings)
        void commit()
      }),
    )
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stops.forEach((stop) => stop())
      window.clearTimeout(savedTimer)
    })

    requireEl<HTMLButtonElement>(root, "[data-ui=fullscreen]").onclick = () => {
      void getPlatform().window.setFullscreen(!getPlatform().window.isFullscreen())
    }

    requireEl<HTMLButtonElement>(root, "[data-ui=back]").onclick = () => {
      getAudio().playSfx("cancel")
      lastSection = "audio"
      this.scene.start(this.returnTo, this.returnData)
    }

    if (showMap) {
      requireEl<HTMLButtonElement>(root, "[data-ui=editorOpen]").onclick = () => {
        getAudio().playSfx("confirm")
        startEditor(this)
      }
      const applyStatus = requireEl<HTMLElement>(root, "[data-ui=applyMapsStatus]")
      requireEl<HTMLButtonElement>(root, "[data-ui=applyMaps]").onclick = () => {
        getAudio().playSfx("confirm")
        applyStatus.textContent = t("editor.applyMapsWorking")
        void writeAllStoryOverlays().then((wrote) => {
          applyStatus.textContent = wrote > 0 ? t("editor.applyMapsDone", { n: wrote }) : t("editor.applyMapsNone")
        })
      }
    }
    if (showWorkshop) {
      requireEl<HTMLButtonElement>(root, "[data-ui=openWorkshop]").onclick = () => {
        getAudio().playSfx("confirm")
        this.scene.start("AssetWorkshop")
      }
    }
  }
}
