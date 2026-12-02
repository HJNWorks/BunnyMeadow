/** Mei's feet against something she can stand on: a risen seal, Han's moon. */
export type Feet = { x: number; bottom: number; onFloor: boolean }
export type Top = { x: number; top: number; half: number }

/** True while Mei stands on the top: grounded, over it, and with her feet at its height. */
export function landsOn(feet: Feet, pad: Top, slack = 18): boolean {
  return feet.onFloor && Math.abs(feet.x - pad.x) < pad.half && Math.abs(feet.bottom - pad.top) < slack
}
