export type SolidRect = {
  left: number
  right: number
  top: number
  bottom: number
  kind: "platform" | "wall" | "ceiling"
  walkable: boolean
}

export type WaterRect = {
  left: number
  right: number
  top: number
  bottom: number
}

export type WalkableSpan = {
  left: number
  right: number
  floorY: number
}

export type WorldLimits = {
  left: number
  right: number
  top: number
  bottom: number
}

const FLOOR_EPS = 2
const SEAM_GAP = 2

export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    return (min + max) * 0.5
  }
  return Math.max(min, Math.min(max, value))
}

/**
 * Finds the walkable floor a grounded creature should spawn onto.
 * Ignores walls, ceilings, broken pads, and non-walkable surfaces (reeds).
 */
export function findFloorForSpawn(
  x: number,
  centerY: number,
  bodyH: number,
  solids: readonly SolidRect[],
): SolidRect | null {
  const halfH = bodyH * 0.5
  const feet = centerY + halfH
  const bodyTop = centerY - halfH

  let nearestTouching: SolidRect | null = null
  let nearestTouchingDist = Number.POSITIVE_INFINITY
  let highestBelow: SolidRect | null = null

  for (const s of solids) {
    if (!s.walkable) {
      continue
    }
    if (x < s.left - 8 || x > s.right + 8) {
      continue
    }
    if (s.top > feet + 400 || s.top < bodyTop - 4) {
      continue
    }
    if (s.top <= feet + 16) {
      const dist = Math.abs(s.top - feet)
      if (dist < nearestTouchingDist) {
        nearestTouchingDist = dist
        nearestTouching = s
      }
    } else if (!highestBelow || s.top < highestBelow.top) {
      highestBelow = s
    }
  }
  return nearestTouching ?? highestBelow
}

/**
 * Finds the nearest walkable pad for a perched creature (ice_spit, copper_sentry).
 * Ignores walls, ceilings, broken pads, and reeds.
 */
export function findNearestWalkablePad(
  x: number,
  y: number,
  solids: readonly SolidRect[],
): SolidRect | null {
  let best: SolidRect | null = null
  let bestDist = Number.POSITIVE_INFINITY
  for (const s of solids) {
    if (!s.walkable) {
      continue
    }
    const overlap = x >= s.left - 16 && x <= s.right + 16
    const cx = (s.left + s.right) * 0.5
    const dx = overlap ? 0 : Math.abs(x - cx)
    const dy = Math.abs(s.top - y)
    const dist = dx * 2 + dy
    if (dist < bestDist) {
      bestDist = dist
      best = s
    }
  }
  return best
}

/**
 * Computes the safe center-X interval [left, right] a grounded creature of size (bodyW, bodyH)
 * can walk across on the contiguous floor at `floorY` without stepping off an edge or entering
 * any solid wall/obstacle.
 */
export function computeWalkableSpan(
  x: number,
  floorY: number,
  bodyW: number,
  bodyH: number,
  solids: readonly SolidRect[],
): WalkableSpan | null {
  const halfW = bodyW * 0.5
  const sameLevel = solids.filter(
    (s) => s.walkable && Math.abs(s.top - floorY) <= FLOOR_EPS,
  )
  if (sameLevel.length === 0) {
    return null
  }

  // Pick the floor segment containing x (or overlapping the creature's footprint)
  let seed: SolidRect | null = null
  let bestDist = Number.POSITIVE_INFINITY
  for (const s of sameLevel) {
    if (x >= s.left && x <= s.right) {
      seed = s
      bestDist = 0
      break
    }
    if (x >= s.left - halfW - 4 && x <= s.right + halfW + 4) {
      const dist = x < s.left ? s.left - x : x - s.right
      if (dist < bestDist) {
        bestDist = dist
        seed = s
      }
    }
  }
  if (!seed) {
    return null
  }

  // Merge abutting/overlapping platforms at the same top Y (e.g. chunk seams)
  let spanLeft = seed.left
  let spanRight = seed.right
  let expanded = true
  while (expanded) {
    expanded = false
    for (const s of sameLevel) {
      if (s.right >= spanLeft - SEAM_GAP && s.left < spanLeft) {
        spanLeft = s.left
        expanded = true
      }
      if (s.left <= spanRight + SEAM_GAP && s.right > spanRight) {
        spanRight = s.right
        expanded = true
      }
    }
  }

  // Clip the walkable span against solid obstacles intersecting the creature's body band
  const bandTop = seed.top - bodyH + 4
  const bandBottom = seed.top - 2
  for (const obs of solids) {
    if (obs.bottom <= bandTop || obs.top >= bandBottom) {
      continue
    }
    if (obs.right <= x + 1 && obs.right > spanLeft) {
      spanLeft = obs.right
    } else if (obs.left >= x - 1 && obs.left < spanRight) {
      spanRight = obs.left
    }
  }

  const minX = spanLeft + halfW + 1
  const maxX = spanRight - halfW - 1
  if (minX > maxX) {
    const mid = (spanLeft + spanRight) * 0.5
    return { left: mid, right: mid, floorY: seed.top }
  }
  return { left: minX, right: maxX, floorY: seed.top }
}

/**
 * Pushes an AABB centered at (x, y) with size (w, h) clear of any overlapping solid
 * along the minimum translation axis.
 */
export function resolveSolidOverlap(
  x: number,
  y: number,
  w: number,
  h: number,
  solids: readonly SolidRect[],
  opts?: { axis?: "both" | "x" | "y"; bounds?: WorldLimits },
): { x: number; y: number; moved: boolean } {
  const halfW = w * 0.5
  const halfH = h * 0.5
  const axis = opts?.axis ?? "both"
  const bounds = opts?.bounds
  let cx = x
  let cy = y
  let moved = false

  for (let pass = 0; pass < 5; pass += 1) {
    let worst: { dx: number; dy: number; pen: number } | null = null
    const l = cx - halfW
    const r = cx + halfW
    const t = cy - halfH
    const b = cy + halfH

    for (const s of solids) {
      const ox = Math.min(r, s.right) - Math.max(l, s.left)
      const oy = Math.min(b, s.bottom) - Math.max(t, s.top)
      if (ox <= 0.5 || oy <= 0.5) {
        continue
      }
      const pen = Math.min(ox, oy)
      const candidates: { dx: number; dy: number }[] = []
      if (axis === "both" || axis === "x") {
        candidates.push({ dx: s.left - r - 1, dy: 0 })
        candidates.push({ dx: s.right - l + 1, dy: 0 })
      }
      if (axis === "both" || axis === "y") {
        candidates.push({ dx: 0, dy: s.top - b - 1 })
        candidates.push({ dx: 0, dy: s.bottom - t + 1 })
      }
      candidates.sort((a, bCand) => Math.hypot(a.dx, a.dy) - Math.hypot(bCand.dx, bCand.dy))

      let picked = candidates[0]!
      if (bounds) {
        const inside = candidates.find(
          (c) =>
            cx + c.dx - halfW >= bounds.left &&
            cx + c.dx + halfW <= bounds.right &&
            cy + c.dy - halfH >= bounds.top &&
            cy + c.dy + halfH <= bounds.bottom,
        )
        if (inside) {
          picked = inside
        }
      }
      if (!worst || pen > worst.pen) {
        worst = { dx: picked.dx, dy: picked.dy, pen }
      }
    }

    if (!worst) {
      break
    }
    cx += worst.dx
    cy += worst.dy
    moved = true
  }

  if (bounds) {
    cx = clamp(cx, bounds.left + halfW, bounds.right - halfW)
    cy = clamp(cy, bounds.top + halfH, bounds.bottom - halfH)
  }

  return { x: cx, y: cy, moved }
}

/**
 * Picks the water hazard with the smallest point-to-rectangle distance from (x, y).
 * Any point inside a water body has distance 0 and always binds to its own lake/pond.
 */
export function findNearestWater<T extends WaterRect>(
  x: number,
  y: number,
  waters: readonly T[],
): T | null {
  let best: T | null = null
  let bestDist = Number.POSITIVE_INFINITY
  for (const w of waters) {
    const nx = clamp(x, w.left, w.right)
    const ny = clamp(y, w.top, w.bottom)
    const dist = Math.hypot(x - nx, y - ny)
    if (dist < bestDist) {
      bestDist = dist
      best = w
    }
  }
  return best
}

/**
 * Computes safe horizontal swim limits and resting depth for a water creature so it stays
 * inside its water hazard and clear of riverbanks and thin surface-skin platforms.
 */
export function computeWaterBounds(
  water: WaterRect,
  bodyW: number,
  bodyH: number,
  solids: readonly SolidRect[],
): { minX: number; maxX: number; homeY: number } {
  const halfW = Math.ceil(bodyW * 0.5)
  const halfH = Math.ceil(bodyH * 0.5)

  let homeY = water.top + Math.max(20, halfH + 6)
  // Push homeY below any thin surface platforms (e.g. Far Silver skin) overlapping the water surface
  for (const s of solids) {
    if (s.right <= water.left + 2 || s.left >= water.right - 2) {
      continue
    }
    if (s.top <= water.top + 28 && s.bottom >= water.top - 8 && s.bottom <= water.top + 48) {
      homeY = Math.max(homeY, s.bottom + halfH + 4)
    }
  }
  homeY = clamp(homeY, water.top + halfH + 2, Math.max(water.top + halfH + 2, water.bottom - halfH - 2))

  let left = water.left + halfW + 4
  let right = water.right - halfW - 4

  // Tighten horizontal bounds against any solid banks overlapping the swim band
  const bandTop = homeY - halfH + 1
  const bandBottom = homeY + halfH - 1
  const midX = (water.left + water.right) * 0.5
  for (const s of solids) {
    if (s.bottom <= bandTop || s.top >= bandBottom) {
      continue
    }
    if (s.right > water.left && s.left <= water.left + 2 && s.right < midX) {
      left = Math.max(left, s.right + halfW + 2)
    }
    if (s.left < water.right && s.right >= water.right - 2 && s.left > midX) {
      right = Math.min(right, s.left - halfW - 2)
    }
  }

  if (left > right) {
    const mid = (water.left + water.right) * 0.5
    return { minX: mid, maxX: mid, homeY }
  }
  return { minX: left, maxX: right, homeY }
}

/**
 * Returns true if there is no solid geometry directly above [x - halfW, x + halfW]
 * within `clearance` pixels above `topY`.
 */
export function hasVerticalHeadroom(
  x: number,
  topY: number,
  bodyW: number,
  clearance: number,
  solids: readonly SolidRect[],
): boolean {
  const halfW = bodyW * 0.5 + 8
  const checkLeft = x - halfW
  const checkRight = x + halfW
  const checkTop = topY - clearance
  for (const s of solids) {
    if (s.right <= checkLeft || s.left >= checkRight) {
      continue
    }
    if (s.bottom > checkTop && s.top < topY) {
      return false
    }
  }
  return true
}

/**
 * Checks whether a frog at (x, floorY) can safely hop in `dir` (-1 or +1) by `hopDist`
 * and land on a solid walkable surface (either on its current span or a nearby pad
 * within its actual jump height).
 */
export function canFrogHopInDir(
  x: number,
  floorY: number,
  dir: number,
  hopDist: number,
  maxRise: number,
  bodyW: number,
  bodyH: number,
  solids: readonly SolidRect[],
): boolean {
  const halfW = bodyW * 0.5
  const landX = x + dir * hopDist

  // Reject if a wall/solid blocks the horizontal jump corridor
  const corrLeft = Math.min(x, landX) - halfW
  const corrRight = Math.max(x, landX) + halfW
  const corrTop = floorY - bodyH - maxRise * 0.6
  const corrBottom = floorY - 4
  for (const s of solids) {
    if (s.kind === "platform" && Math.abs(s.top - floorY) <= FLOOR_EPS) {
      continue
    }
    if (s.right > corrLeft && s.left < corrRight && s.bottom > corrTop && s.top < corrBottom) {
      return false
    }
  }

  // Must land squarely on a walkable platform within safe vertical delta
  for (const s of solids) {
    if (!s.walkable) {
      continue
    }
    if (landX >= s.left + halfW && landX <= s.right - halfW) {
      if (s.top >= floorY - maxRise && s.top <= floorY + 20) {
        return true
      }
    }
  }
  return false
}
