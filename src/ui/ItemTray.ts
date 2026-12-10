export type TrayBuff = {
  id: string
  remaining: number
  duration: number
  name?: string
  label?: string
}

export const ITEM_TRAY_CSS = `
.bm-item-tray {
  position: fixed;
  top: 108px;
  right: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 55;
  pointer-events: none;
}
.bm-item-tray[hidden],
.bm-item-tray:empty {
  display: none;
}
.bm-item-chip {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 132px;
  padding: 6px 11px 8px;
  border-radius: 12px;
  background: #fffaf0f2;
  border: 1.5px solid #304c3938;
  box-shadow: 0 8px 16px #15203333;
  color: var(--bm-ink);
  font: 700 13px var(--bm-font-ui);
  animation: bm-chip-in 180ms ease-out;
}
html.a11y-high-contrast .bm-item-chip {
  background: #fffef8;
  border: 2px solid var(--bm-ink);
  color: var(--bm-ink);
}
@keyframes bm-chip-in {
  0% { transform: scale(0.92); opacity: 0.5; }
  100% { transform: scale(1); opacity: 1; }
}
.bm-item-icon {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  flex: 0 0 18px;
  border: 1.5px solid #243c2c55;
  box-sizing: border-box;
}
.bm-item-copy {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
}
.bm-item-name {
  font-weight: 700;
}
.bm-item-time {
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}
.bm-item-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: #304c3918;
}
.bm-item-bar-fill {
  height: 100%;
  width: var(--bm-buff-pct, 100%);
  background: #304c39aa;
  transition: width 80ms linear;
}
.bm-item-icon.is-mooncake {
  background: radial-gradient(circle at 35% 35%, #ffe7a8, #d4a017);
}
.bm-item-chip[data-item=mooncake] .bm-item-bar-fill { background: #c88e10; }
.bm-item-icon.is-lantern {
  background: radial-gradient(circle at 35% 35%, #ffe08a, #dc854e);
}
.bm-item-chip[data-item=lantern] .bm-item-bar-fill { background: #dc7e3a; }
.bm-item-icon.is-osmanthus_blossom {
  background: radial-gradient(circle at 35% 35%, #f8d8ea, #d89838);
}
.bm-item-chip[data-item=osmanthus_blossom] .bm-item-bar-fill { background: #c88e30; }
.bm-item-icon.is-star_grit {
  background: radial-gradient(circle at 35% 35%, #e4f0ff, #5b7da0);
}
.bm-item-chip[data-item=star_grit] .bm-item-bar-fill { background: #4a729c; }
.bm-item-icon.is-elixir_crumb {
  background: radial-gradient(circle at 35% 35%, #ffe7a8, #c49430);
}
.bm-item-chip[data-item=elixir_crumb] .bm-item-bar-fill { background: #b88424; }
.bm-item-icon.is-well_silver {
  background: radial-gradient(circle at 35% 35%, #e8f4ff, #5d82a6);
}
.bm-item-chip[data-item=well_silver] .bm-item-bar-fill { background: #4d78a2; }
.bm-item-icon.is-dew {
  background: radial-gradient(circle at 35% 35%, #c4eeff, #3b88b0);
}
.bm-item-chip[data-item=dew] .bm-item-bar-fill { background: #2f7da6; }
.bm-item-icon.is-sparkler {
  background: radial-gradient(circle at 35% 35%, #ffe08a, #d85c28);
}
.bm-item-chip[data-item=sparkler] .bm-item-bar-fill { background: #d45824; }
.bm-item-icon.is-glide {
  background: radial-gradient(circle at 35% 35%, #e2f2ff, #588ab8);
}
.bm-item-chip[data-item=glide] .bm-item-bar-fill { background: #4b7faf; }
`

export function bindItemTray(root: HTMLElement): HTMLElement {
  const existing = root.querySelector("[data-ui=itemTray]") as HTMLElement | null
  if (existing) {
    return existing
  }
  const tray = document.createElement("div")
  tray.className = "bm-item-tray"
  tray.dataset.ui = "itemTray"
  root.appendChild(tray)
  return tray
}

export function renderItemTray(tray: HTMLElement, buffs: TrayBuff[]): void {
  const live = buffs.filter((buff) => buff.remaining > 0.04)
  if (live.length === 0) {
    if (!tray.hidden) {
      tray.hidden = true
    }
    if (tray.childElementCount > 0) {
      tray.replaceChildren()
    }
    return
  }
  if (tray.hidden) {
    tray.hidden = false
  }
  const existing = new Map<string, HTMLElement>()
  for (const node of Array.from(tray.children)) {
    const el = node as HTMLElement
    const key = el.dataset.item
    if (key) {
      existing.set(key, el)
    }
  }
  const keep = new Set<string>()
  for (const buff of live) {
    keep.add(buff.id)
    let chip = existing.get(buff.id)
    if (!chip) {
      chip = document.createElement("div")
      chip.className = "bm-item-chip"
      chip.dataset.item = buff.id

      const icon = document.createElement("span")
      icon.className = `bm-item-icon is-${buff.id}`
      icon.setAttribute("aria-hidden", "true")

      const copy = document.createElement("span")
      copy.className = "bm-item-copy"
      const nameEl = document.createElement("span")
      nameEl.className = "bm-item-name"
      const timeEl = document.createElement("span")
      timeEl.className = "bm-item-time"
      copy.append(nameEl, timeEl)

      const bar = document.createElement("span")
      bar.className = "bm-item-bar"
      bar.setAttribute("aria-hidden", "true")
      const fill = document.createElement("span")
      fill.className = "bm-item-bar-fill"
      bar.appendChild(fill)

      chip.append(icon, copy, bar)
      tray.appendChild(chip)
    }

    const nameEl = chip.querySelector(".bm-item-name") as HTMLElement | null
    const timeEl = chip.querySelector(".bm-item-time") as HTMLElement | null
    const bar = chip.querySelector(".bm-item-bar") as HTMLElement | null
    const fill = chip.querySelector(".bm-item-bar-fill") as HTMLElement | null

    const labelText = buff.label
    if (!labelText) {
      const seconds = `${Math.max(0.1, buff.remaining).toFixed(1)}s`
      const nameText = buff.name ?? ""
      if (nameEl && nameEl.textContent !== nameText) {
        nameEl.textContent = nameText
        nameEl.hidden = !nameText
      }
      if (timeEl && timeEl.textContent !== seconds) {
        timeEl.textContent = seconds
        timeEl.hidden = false
      }
      if (bar) {
        bar.hidden = false
      }
      if (fill) {
        const pct = buff.duration > 0 ? Math.max(0, Math.min(100, (buff.remaining / buff.duration) * 100)) : 100
        fill.style.setProperty("--bm-buff-pct", `${pct.toFixed(1)}%`)
      }
    } else {
      if (nameEl && nameEl.textContent !== labelText) {
        nameEl.textContent = labelText
        nameEl.hidden = false
      }
      if (timeEl && !timeEl.hidden) {
        timeEl.textContent = ""
        timeEl.hidden = true
      }
      if (bar) {
        bar.hidden = true
      }
    }
  }
  for (const [key, node] of existing.entries()) {
    if (!keep.has(key)) {
      node.remove()
    }
  }
}
