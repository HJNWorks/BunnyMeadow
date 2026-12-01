import type { SaveV1 } from "./save"
import { applyAccessibilityDom, applyThemeDom } from "./a11y"
import { syncAchievements } from "./achievements"
import { loadActiveSave, loadSlot, writeMeta, writeSlot, type LoadedSlot } from "./save"

let active: SaveV1 | null = null
let writable = true
let notice: SaveNotice = null

/** Told to the player on the title screen. */
export type SaveNotice = "backedUp" | "protected" | null

export function getSaveNotice(): SaveNotice {
  return notice
}

async function adopt(loaded: LoadedSlot): Promise<SaveV1> {
  writable = loaded.writable
  notice = !loaded.writable ? "protected" : loaded.backupKey ? "backedUp" : null
  setSave(loaded.save)
  await syncAchievements(loaded.save)
  return loaded.save
}

export function getSave(): SaveV1 {
  if (!active) {
    throw new Error("Session not loaded")
  }
  return active
}

export function setSave(save: SaveV1): void {
  active = save
  applyAccessibilityDom(save.settings.accessibility)
  applyThemeDom(save.settings.theme)
}

export async function initSession(): Promise<SaveV1> {
  return adopt(await loadActiveSave())
}

export async function persistSave(): Promise<void> {
  const save = getSave()
  await syncAchievements(save)
  if (!writable) {
    return
  }
  await writeSlot(save)
  await writeMeta({ activeSlot: save.slot })
}

export async function switchSlot(slot: number): Promise<SaveV1> {
  const save = await adopt(await loadSlot(slot))
  await writeMeta({ activeSlot: slot })
  await persistSave()
  return save
}
