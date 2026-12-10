import { icon, type IconName } from "./icons"
import { captureResult, keyLabel } from "./keys"

/**
 * Drawn skins around native inputs, so keyboard, touch and screen readers behave as before.
 * Builders return HTML; the bind helpers wire behaviour after the shell is mounted.
 */

export function segmented(opts: {
  name: string
  label: string
  value: string
  options: { value: string; label: string }[]
}): string {
  const items = opts.options
    .map(
      (o) => `<label class="bm-seg-item"><input type="radio" name="${opts.name}" value="${o.value}" ${o.value === opts.value ? "checked" : ""} /><span>${o.label}</span></label>`,
    )
    .join("")
  return `<div class="bm-seg" role="radiogroup" aria-label="${opts.label}" data-seg="${opts.name}">${items}</div>`
}

export function toggle(opts: { label: string; checked: boolean; attr: string }): string {
  return `<label class="bm-toggle"><span>${opts.label}</span><input type="checkbox" role="switch" ${opts.attr} ${opts.checked ? "checked" : ""} /><i aria-hidden="true"></i></label>`
}

export function slider(opts: { label: string; value: number; attr: string }): string {
  const v = Math.round(opts.value)
  return `<label class="bm-slider" style="--v:${v}%"><span class="bm-slider-label">${opts.label}</span><input type="range" min="0" max="100" step="1" value="${v}" ${opts.attr} /><output>${v}</output></label>`
}

export function keyBinder(opts: { label: string; code: string; attr: string }): string {
  return `<div class="bm-keybind"><span>${opts.label}</span><button type="button" class="bm-keycap" ${opts.attr} data-code="${opts.code}"><kbd>${keyLabel(opts.code)}</kbd></button></div>`
}

export function iconButton(opts: { icon: IconName; label: string; attr: string; showLabel?: boolean }): string {
  const text = opts.showLabel ? `<span>${opts.label}</span>` : ""
  const aria = opts.showLabel ? "" : `aria-label="${opts.label}" title="${opts.label}"`
  return `<button type="button" class="bm-icon-btn${opts.showLabel ? " has-label" : ""}" ${opts.attr} ${aria}><i>${icon(opts.icon)}</i>${text}</button>`
}

/** Keeps the drawn fill and the number in step with the range input. Calls onChange on release. */
export function bindSlider(input: HTMLInputElement, onInput: (value: number) => void, onChange?: (value: number) => void): void {
  const wrap = input.closest<HTMLElement>(".bm-slider")
  const out = wrap?.querySelector("output")
  input.addEventListener("input", () => {
    const v = Number(input.value)
    wrap?.style.setProperty("--v", `${v}%`)
    if (out) {
      out.textContent = String(v)
    }
    onInput(v)
  })
  if (onChange) {
    input.addEventListener("change", () => onChange(Number(input.value)))
  }
}

export function bindSegmented(root: ParentNode, name: string, onChange: (value: string) => void): void {
  for (const input of root.querySelectorAll<HTMLInputElement>(`[data-seg="${name}"] input`)) {
    input.addEventListener("change", () => {
      if (input.checked) {
        onChange(input.value)
      }
    })
  }
}

/**
 * Click the keycap, press a key. Escape cancels, reserved keys are ignored.
 * Returns a stop function that removes a pending listener.
 */
export function bindKeyCapture(button: HTMLButtonElement, prompt: string, onBind: (code: string) => void): () => void {
  let listening: ((event: KeyboardEvent) => void) | null = null
  const kbd = (): HTMLElement => button.querySelector("kbd") ?? button
  const stop = (): void => {
    if (listening) {
      window.removeEventListener("keydown", listening, true)
      listening = null
    }
    button.classList.remove("is-listening")
    button.setAttribute("aria-pressed", "false")
    kbd().textContent = keyLabel(button.dataset.code ?? "")
  }
  button.addEventListener("click", () => {
    if (listening) {
      stop()
      return
    }
    button.classList.add("is-listening")
    button.setAttribute("aria-pressed", "true")
    kbd().textContent = prompt
    listening = (event: KeyboardEvent) => {
      const result = captureResult(event.code)
      if (result.kind === "ignore") {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      if (result.kind === "bind") {
        button.dataset.code = result.code
        onBind(result.code)
      }
      stop()
    }
    window.addEventListener("keydown", listening, true)
  })
  return stop
}
