const ARROWS: Record<string, string> = {
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
}

/** Short label for a `KeyboardEvent.code`: `KeyR` → `R`, `Digit1` → `1`, arrows as glyphs. */
export function keyLabel(code: string): string {
  if (code.startsWith("Key")) {
    return code.slice(3)
  }
  if (code.startsWith("Digit")) {
    return code.slice(5)
  }
  if (code.startsWith("Numpad") && code.length === 7) {
    return code.slice(6)
  }
  return ARROWS[code] ?? code.replace(/(Left|Right)$/, "")
}

/** Keys a binding may never take, so the menu stays reachable. */
const RESERVED = new Set(["Escape", "Tab", "Enter", "MetaLeft", "MetaRight", "F5", "F11", "F12"])

export type CaptureResult = { kind: "cancel" } | { kind: "ignore" } | { kind: "bind"; code: string }

/** What one keydown does while a key binder listens. Escape cancels, reserved keys are ignored. */
export function captureResult(code: string): CaptureResult {
  if (code === "Escape") {
    return { kind: "cancel" }
  }
  if (!code || RESERVED.has(code)) {
    return { kind: "ignore" }
  }
  return { kind: "bind", code }
}
