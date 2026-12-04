#!/usr/bin/env node
/**
 * BunnyMeadow Story Mode Map Audit Script
 * Read-only, zero-dependency analysis of Story Mode stations and chunks.
 *
 * Usage:
 *   npm run audit:story
 *   npm run audit:story:check
 *   npm run audit:story:check -- <station_id> [station_id...]
 *   npm run audit:story:check -- --chapter=ch2
 *   node scripts/audit-story-maps.mjs [repoRoot] [--check-standard] [--json] [--chapter=ch1|ch2|ch3] [station_id...]
 */
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { checkCollectibleReach } from "./audit-reach.mjs"
import {
  checkDecorGroundingAndClipping,
  checkHazardFooting,
  checkMoonPools,
  checkMoverAndRideSweeps,
  checkPickupPlacement,
  checkPropPaddingWarning,
} from "./audit-placement-checks.mjs"

const VALID_CHAPTERS = new Set(["ch1", "ch2", "ch3"])
const CHAPTER_RANK = { ch1: 1, ch2: 2, ch3: 3 }

function printUsage() {
  console.log(`Usage:
  node scripts/audit-story-maps.mjs [options] [station_id | ch1 | ch2 | ch3 ...]

Options:
  --check-standard        Print per-station PASS/FAIL against the numeric standard (non-zero exit on failure)
  --chapter=<id>          Filter output/check to one chapter (ch1, ch2, ch3); repeatable
  --json                  Emit full audit metrics as JSON
  --repo=<dir>            Repository root (default: repo containing this script)
  --pairs-threshold=<n>   Near-duplicate station threshold (default: 0.55)
  --chunk-threshold=<n>   Near-duplicate chunk threshold (default: 0.75)
  -h, --help              Show this help`)
}

function parseArgs(argv) {
  let repoRoot = path.resolve(import.meta.dirname, "..")
  let emitJson = false
  let checkStandardOnly = false
  let pairThreshold = 0.55
  let chunkThreshold = 0.75
  const chapters = new Set()
  const stationIds = []

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === "-h" || arg === "--help") {
      printUsage()
      process.exit(0)
    } else if (arg === "--json") {
      emitJson = true
    } else if (arg === "--check-standard") {
      checkStandardOnly = true
    } else if (arg.startsWith("--pairs-threshold=")) {
      pairThreshold = Number(arg.split("=")[1])
    } else if (arg.startsWith("--chunk-threshold=")) {
      chunkThreshold = Number(arg.split("=")[1])
    } else if (arg.startsWith("--repo=")) {
      repoRoot = path.resolve(arg.slice("--repo=".length))
    } else if (arg.startsWith("--chapter=")) {
      for (const ch of arg.slice("--chapter=".length).split(",").filter(Boolean)) {
        chapters.add(ch)
      }
    } else if (arg === "--chapter") {
      const next = argv[i + 1]
      if (!next || next.startsWith("--")) {
        console.error("Missing value for --chapter (expected ch1, ch2, or ch3)")
        process.exit(2)
      }
      i += 1
      for (const ch of next.split(",").filter(Boolean)) {
        chapters.add(ch)
      }
    } else if (arg.startsWith("--")) {
      console.error(`Unknown option: ${arg}`)
      process.exit(2)
    } else if (VALID_CHAPTERS.has(arg)) {
      chapters.add(arg)
    } else if (
      fs.existsSync(arg) &&
      fs.statSync(arg).isDirectory() &&
      fs.existsSync(path.join(arg, "src/data/story"))
    ) {
      repoRoot = path.resolve(arg)
    } else {
      stationIds.push(arg)
    }
  }

  for (const ch of chapters) {
    if (!VALID_CHAPTERS.has(ch)) {
      console.error(`Unknown chapter "${ch}". Expected one of: ch1, ch2, ch3`)
      process.exit(2)
    }
  }

  return {
    repoRoot,
    emitJson,
    checkStandardOnly,
    pairThreshold,
    chunkThreshold,
    chapters,
    stationIds,
  }
}

const SCREEN_W = 1920
const FALL_LINE = 1120

// Enemy metadata mirrored from src/modes/story/shared/enemyKit.ts (read-only audit reference)
const ENEMY_KITS = {
  fox: { w: 48, h: 36, archetype: "chaser", fly: false, perch: false },
  hedgehog: { w: 40, h: 32, archetype: "patrol", fly: false, perch: false },
  crow: { w: 36, h: 28, archetype: "ranged_lob", fly: true, perch: false },
  squirrel: { w: 36, h: 36, archetype: "ranged_lob", fly: false, perch: false },
  frog: { w: 36, h: 28, archetype: "patrol", fly: false, perch: false },
  heron: { w: 36, h: 64, archetype: "fisher", fly: true, perch: false },
  cat: { w: 40, h: 32, archetype: "reach", fly: false, perch: false },
  owl: { w: 38, h: 32, archetype: "diver", fly: true, perch: false },
  goat: { w: 44, h: 40, archetype: "blocker", fly: false, perch: false },
  boar: { w: 48, h: 36, archetype: "blocker", fly: false, perch: false },
  tortoise: { w: 40, h: 28, archetype: "patrol", fly: false, perch: false },
  bees: { w: 44, h: 32, archetype: "swarm", fly: true, perch: false },
  frost_wisp: { w: 64, h: 44, archetype: "swarm", fly: true, perch: false },
  ice_spit: { w: 32, h: 32, archetype: "ranged_lob", fly: false, perch: true },
  dust_mite: { w: 52, h: 36, archetype: "swarm", fly: true, perch: false },
  star_wisp: { w: 64, h: 44, archetype: "swarm", fly: true, perch: false },
  pestle_sentry: { w: 32, h: 36, archetype: "ranged_lob", fly: false, perch: false },
  silver_carp: { w: 52, h: 26, archetype: "water_patrol", fly: true, perch: false },
  silver_bat: { w: 48, h: 28, archetype: "diver", fly: true, perch: false },
  mirror_mote: { w: 44, h: 36, archetype: "swarm", fly: true, perch: false },
  jade_mite: { w: 52, h: 36, archetype: "swarm", fly: true, perch: false },
  azure_bird: { w: 40, h: 28, archetype: "diver", fly: true, perch: false },
  copper_sentry: { w: 32, h: 36, archetype: "ranged_lob", fly: false, perch: true },
  ford_crab: { w: 44, h: 30, archetype: "patrol", fly: false, perch: false },
  crater_crab: { w: 44, h: 30, archetype: "patrol", fly: false, perch: false },
  cassia_grub: { w: 40, h: 24, archetype: "patrol", fly: false, perch: false },
  gale_magpie: { w: 40, h: 28, archetype: "diver", fly: true, perch: false },
  carp: { w: 48, h: 24, archetype: "water_patrol", fly: true, perch: false },
  frost_hare: { w: 40, h: 32, archetype: "patrol", fly: false, perch: false },
  lantern_moth: { w: 48, h: 32, archetype: "diver", fly: true, perch: false },
}

// ---------------------------------------------------------------------------
// 1. Discover runtime chunks & levels (matching ChunkAssembler.ts & levels.ts)
// ---------------------------------------------------------------------------
function walkJson(dir) {
  const out = []
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) {
      out.push(...walkJson(full))
    } else if (name.endsWith(".json")) {
      out.push(full)
    }
  }
  return out
}

function loadRuntimeChunks(root) {
  const chunksDir = path.join(root, "src/data/chunks")
  const diskFiles = fs
    .readdirSync(chunksDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
  const registry = new Map()
  const mismatchedChunkFiles = []

  for (const name of diskFiles) {
    const rel = `src/data/chunks/${name}`
    const data = JSON.parse(fs.readFileSync(path.join(chunksDir, name), "utf8"))
    const stem = name.replace(/\.json$/, "")
    if (data.id !== stem) {
      mismatchedChunkFiles.push(`${rel} (id=${data.id})`)
    }
    if (registry.has(data.id)) {
      throw new Error(`Duplicate chunk id "${data.id}" in ${rel} and ${registry.get(data.id).file}`)
    }
    registry.set(data.id, { id: data.id, file: rel, data })
  }

  return { registry, mismatchedChunkFiles }
}

function levelSortRank(level) {
  const ch = CHAPTER_RANK[level.chapter ?? "ch1"] ?? 99
  const world = (level.chapter ?? "ch1") === "ch1" && level.id.startsWith("moon_") ? 5 : level.world
  return [ch, world, level.index, level.id]
}

function loadRuntimeLevels(root) {
  const storyDir = path.join(root, "src/data/story")
  const files = walkJson(storyDir)
  const levels = files.map((full) => {
    const rel = path.relative(root, full).split(path.sep).join("/")
    const data = JSON.parse(fs.readFileSync(full, "utf8"))
    return { file: rel, data }
  })
  levels.sort((a, b) => {
    const [ac, aw, ai, aid] = levelSortRank(a.data)
    const [bc, bw, bi, bid] = levelSortRank(b.data)
    return ac - bc || aw - bw || ai - bi || aid.localeCompare(bid)
  })
  return levels
}

function loadEditorOutFiles(root) {
  const dir = path.join(root, "src/data/editor-out")
  if (!fs.existsSync(dir)) return new Set()
  return new Set(
    fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".editor.json"))
      .map((f) => f.replace(/\.editor\.json$/, "")),
  )
}

// ---------------------------------------------------------------------------
// 2. Assemble a level (faithful to ChunkAssembler.ts)
// ---------------------------------------------------------------------------
export function assembleLevel(def, chunkRegistry) {
  const platforms = []
  const walls = []
  const ceilings = []
  const enemies = []
  const movers = []
  const hazards = []
  const carrots = []
  const items = []
  const authoredDecor = []
  const chunkOrigins = []
  const chunkRecords = []

  let x = 0
  let height = 1080
  for (let ci = 0; ci < def.chunks.length; ci += 1) {
    const cid = def.chunks[ci]
    const entry = chunkRegistry.get(cid)
    if (!entry) throw new Error(`Missing chunk ${cid} in ${def.id}`)
    const chunk = entry.data
    chunkOrigins.push(x)
    height = Math.max(height, chunk.height || 1080)
    chunkRecords.push({ index: ci, id: cid, file: entry.file, originX: x, chunk })

    for (const p of chunk.platforms || []) {
      const slick = p.surface === "slick"
      platforms.push({
        ...p,
        x: x + p.x,
        localX: p.x,
        chunkIndex: ci,
        kind: "platform",
        asset: p.asset ?? (slick ? "ice" : "ground"),
        surface: slick ? "slick" : p.surface,
      })
    }
    for (const w of chunk.walls || []) {
      walls.push({ ...w, x: x + w.x, localX: w.x, chunkIndex: ci, kind: "wall" })
    }
    for (const c of chunk.ceilings || []) {
      ceilings.push({ ...c, x: x + c.x, localX: c.x, chunkIndex: ci, kind: "ceiling" })
    }
    for (const e of chunk.enemies || []) {
      enemies.push({ ...e, worldX: x + e.x, worldY: e.y, chunkIndex: ci })
    }
    for (const m of chunk.movers || []) {
      movers.push({ ...m, worldX: x + m.x, worldY: m.y, chunkIndex: ci })
    }
    for (const h of chunk.hazards || []) {
      hazards.push({ ...h, worldX: x + h.x, worldY: h.y, chunkIndex: ci })
    }
    for (const c of chunk.carrots || []) {
      carrots.push({ ...c, id: "carrot", worldX: x + c.x, worldY: c.y, chunkIndex: ci })
    }
    for (const it of chunk.items || []) {
      items.push({ ...it, worldX: x + it.x, worldY: it.y, chunkIndex: ci })
    }
    for (const d of chunk.decor || []) {
      authoredDecor.push({ ...d, worldX: x + d.x, worldY: d.y, chunkIndex: ci })
    }
    x += chunk.width
  }

  const worldHeight = typeof def.height === "number" && def.height >= 1080 ? def.height : height
  const worldTop = 1080 - worldHeight
  const worldPoint = (pt) => ({
    x: (chunkOrigins[pt.chunk] ?? 0) + pt.x,
    y: pt.y,
  })

  const exitPt = worldPoint(def.exit)
  const moonPools = (def.moonPools ? def.moonPools : def.moonPool ? [def.moonPool] : []).map((p) => ({
    ...p,
    ...worldPoint(p),
  }))
  const ridePoints = (def.ride?.waypoints || []).map((wp) => worldPoint(wp))
  const hanMoon = def.boss?.kind === "han" && def.boss.moonPad ? worldPoint(def.boss.moonPad) : null

  return {
    def,
    width: x,
    height: worldHeight,
    top: worldTop,
    chunkOrigins,
    chunkRecords,
    platforms,
    walls,
    ceilings,
    enemies,
    movers,
    hazards,
    carrots,
    items,
    authoredDecor,
    spawn: def.playerSpawn,
    exit: exitPt,
    moonPools,
    ridePoints,
    hanMoon,
  }
}

// ---------------------------------------------------------------------------
// 3. Math helpers
// ---------------------------------------------------------------------------
function median(arr) {
  if (!arr.length) return null
  const s = [...arr].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
}

function stddev(arr) {
  if (arr.length < 2) return 0
  const m = mean(arr)
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length)
}

function round(v, d = 2) {
  if (v === null || v === undefined || !Number.isFinite(v)) return null
  const f = 10 ** d
  return Math.round(v * f) / f
}

function cosineSim(mapA, mapB) {
  let dot = 0, na = 0, nb = 0
  const keys = new Set([...mapA.keys(), ...mapB.keys()])
  for (const k of keys) {
    const a = mapA.get(k) || 0
    const b = mapB.get(k) || 0
    dot += a * b
    na += a * a
    nb += b * b
  }
  if (na === 0 && nb === 0) return null
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

function jaccardSet(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 1
  let inter = 0
  for (const v of setA) if (setB.has(v)) inter += 1
  const union = setA.size + setB.size - inter
  return union === 0 ? 1 : inter / union
}

// ---------------------------------------------------------------------------
// 4. Geometry Representation & Similarity (direct, offset, mirrored)
// ---------------------------------------------------------------------------
function getGeometryRects(assembled) {
  const rects = []
  for (const p of assembled.platforms) rects.push({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "p" })
  for (const w of assembled.walls) rects.push({ x: w.x, y: w.y, w: w.w, h: w.h, kind: "w" })
  for (const c of assembled.ceilings) rects.push({ x: c.x, y: c.y, w: c.w, h: c.h, kind: "c" })
  for (const m of assembled.movers) {
    if (m.kind === "screen") continue
    rects.push({ x: m.worldX, y: m.worldY, w: m.w, h: m.h, kind: "m" })
  }
  return rects
}

function getChunkGeometryRects(chunk) {
  const rects = []
  for (const p of chunk.platforms || []) rects.push({ x: p.x, y: p.y, w: p.w, h: p.h, kind: "p" })
  for (const w of chunk.walls || []) rects.push({ x: w.x, y: w.y, w: w.w, h: w.h, kind: "w" })
  for (const c of chunk.ceilings || []) rects.push({ x: c.x, y: c.y, w: c.w, h: c.h, kind: "c" })
  for (const m of chunk.movers || []) {
    if (m.kind === "screen") continue
    rects.push({ x: m.x, y: m.y, w: m.w, h: m.h, kind: "m" })
  }
  return rects
}

function rasterizeNormalized(rects, width, minY, maxY, GX = 48, GY = 24, mirror = false) {
  const grid = new Uint8Array(GX * GY)
  const ySpan = Math.max(200, maxY - minY)
  for (const r of rects) {
    const rx = mirror ? width - (r.x + r.w) : r.x
    const x0 = Math.max(0, Math.min(GX - 1, Math.floor((rx / width) * GX)))
    const x1 = Math.max(0, Math.min(GX - 1, Math.floor(((rx + r.w) / width) * GX)))
    const y0 = Math.max(0, Math.min(GY - 1, Math.floor(((r.y - minY) / ySpan) * GY)))
    const y1 = Math.max(0, Math.min(GY - 1, Math.floor(((r.y + Math.min(r.h, 120) - minY) / ySpan) * GY)))
    for (let gy = y0; gy <= y1; gy += 1) {
      for (let gx = x0; gx <= x1; gx += 1) grid[gy * GX + gx] = 1
    }
  }
  return grid
}

function dilateGrid(grid, GX, GY) {
  const out = new Uint8Array(GX * GY)
  for (let y = 0; y < GY; y += 1) {
    for (let x = 0; x < GX; x += 1) {
      if (!grid[y * GX + x]) continue
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx
          const ny = y + dy
          if (nx >= 0 && nx < GX && ny >= 0 && ny < GY) out[ny * GX + nx] = 1
        }
      }
    }
  }
  return out
}

function fuzzyGridSim(gridA, dilA, gridB, dilB) {
  let aCount = 0, aHit = 0, bCount = 0, bHit = 0
  for (let i = 0; i < gridA.length; i += 1) {
    if (gridA[i]) {
      aCount += 1
      if (dilB[i]) aHit += 1
    }
    if (gridB[i]) {
      bCount += 1
      if (dilA[i]) bHit += 1
    }
  }
  if (aCount === 0 && bCount === 0) return 1
  if (aCount === 0 || bCount === 0) return 0
  const prec = aHit / aCount
  const rec = bHit / bCount
  return prec + rec === 0 ? 0 : (2 * prec * rec) / (prec + rec)
}

function rectSetShiftSim(rectsA, widthA, rectsB, widthB, mirror = false) {
  if (!rectsA.length && !rectsB.length) return { sim: 1, shift: { dx: 0, dy: 0 } }
  if (!rectsA.length || !rectsB.length) return { sim: 0, shift: { dx: 0, dy: 0 } }
  const bTrans = rectsB.map((r) => ({
    x: mirror ? widthB - (r.x + r.w) : r.x,
    y: r.y,
    w: r.w,
    h: r.h,
  }))
  const shifts = [{ dx: 0, dy: 0 }]
  const sampleA = rectsA.slice(0, Math.min(6, rectsA.length))
  const sampleB = bTrans.slice(0, Math.min(6, bTrans.length))
  for (const a of sampleA) {
    for (const b of sampleB) shifts.push({ dx: a.x - b.x, dy: a.y - b.y })
  }
  const uniqShifts = []
  const seenS = new Set()
  for (const s of shifts) {
    const key = `${Math.round(s.dx / 20)},${Math.round(s.dy / 20)}`
    if (!seenS.has(key)) {
      seenS.add(key)
      uniqShifts.push(s)
    }
  }

  let best = 0
  let bestShift = { dx: 0, dy: 0 }
  for (const s of uniqShifts) {
    const usedB = new Uint8Array(bTrans.length)
    let matched = 0
    for (const a of rectsA) {
      let bestIdx = -1
      let bestScore = 0
      for (let j = 0; j < bTrans.length; j += 1) {
        if (usedB[j]) continue
        const b = bTrans[j]
        const dx = Math.abs(a.x - (b.x + s.dx))
        const dy = Math.abs(a.y - (b.y + s.dy))
        const dw = Math.abs(a.w - b.w)
        if (dx <= 55 && dy <= 45 && dw <= Math.max(70, 0.35 * Math.max(a.w, b.w))) {
          const score = 1 - (dx / 110 + dy / 90 + dw / Math.max(200, a.w + b.w)) / 3
          if (score > bestScore) {
            bestScore = score
            bestIdx = j
          }
        }
      }
      if (bestIdx >= 0) {
        usedB[bestIdx] = 1
        matched += bestScore
      }
    }
    const f1 = (2 * matched) / (rectsA.length + bTrans.length)
    if (f1 > best) {
      best = f1
      bestShift = s
    }
  }
  return { sim: best, shift: bestShift }
}

function buildStepSequence(rects, mirror = false, width = 1920) {
  const list = rects
    .map((r) => ({ x: mirror ? width - (r.x + r.w) : r.x, y: r.y, w: r.w }))
    .sort((a, b) => a.x - b.x || a.y - b.y)
  const steps = []
  for (let i = 1; i < list.length; i += 1) {
    const prev = list[i - 1]
    const cur = list[i]
    steps.push({ gapX: cur.x - (prev.x + prev.w), stepY: cur.y - prev.y, w: cur.w })
  }
  return steps
}

function stepSeqSim(seqA, seqB) {
  const n = seqA.length
  const m = seqB.length
  if (n === 0 && m === 0) return 1
  if (n === 0 || m === 0) return 0
  const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity))
  dp[0][0] = 0
  const cost = (a, b) => {
    const dg = Math.min(1, Math.abs(a.gapX - b.gapX) / 220)
    const dy = Math.min(1, Math.abs(a.stepY - b.stepY) / 140)
    const dw = Math.min(1, Math.abs(a.w - b.w) / 240)
    return 0.45 * dg + 0.35 * dy + 0.2 * dw
  }
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const c = cost(seqA[i - 1], seqB[j - 1])
      dp[i][j] = c + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  const avgCost = dp[n][m] / Math.max(n, m)
  const lenRatio = Math.min(n, m) / Math.max(n, m)
  return Math.max(0, 1 - avgCost) * (0.6 + 0.4 * lenRatio)
}

function chunkPairSim(cA, cB) {
  const rA = getChunkGeometryRects(cA)
  const rB = getChunkGeometryRects(cB)
  const ys = [...rA, ...rB].map((r) => r.y)
  const minY = ys.length ? Math.min(...ys) : 0
  const maxY = ys.length ? Math.max(...ys) + 80 : 1080
  const gA = rasterizeNormalized(rA, cA.width, minY, maxY, 24, 18, false)
  const dA = dilateGrid(gA, 24, 18)
  const gBd = rasterizeNormalized(rB, cB.width, minY, maxY, 24, 18, false)
  const dBd = dilateGrid(gBd, 24, 18)
  const gBm = rasterizeNormalized(rB, cB.width, minY, maxY, 24, 18, true)
  const dBm = dilateGrid(gBm, 24, 18)

  const gridDirect = fuzzyGridSim(gA, dA, gBd, dBd)
  const gridMirror = fuzzyGridSim(gA, dA, gBm, dBm)
  const rectDirect = rectSetShiftSim(rA, cA.width, rB, cB.width, false)
  const rectMirror = rectSetShiftSim(rA, cA.width, rB, cB.width, true)

  const direct = 0.5 * gridDirect + 0.5 * rectDirect.sim
  const mirror = 0.5 * gridMirror + 0.5 * rectMirror.sim
  if (mirror > direct + 0.03) {
    return { sim: mirror, mode: "mirrored", shift: rectMirror.shift }
  }
  const isOffset =
    Math.abs(rectDirect.shift.dx) > 40 || Math.abs(rectDirect.shift.dy) > 40
  return { sim: direct, mode: isOffset ? "offset" : "direct", shift: rectDirect.shift }
}

// ---------------------------------------------------------------------------
// 5. Distinct Section Classification per Chunk
// ---------------------------------------------------------------------------
function classifyChunkSection(rec, def) {
  const c = rec.chunk
  const plats = c.platforms || []
  const walls = c.walls || []
  const ceils = c.ceilings || []
  const movers = (c.movers || []).filter((m) => m.kind !== "screen")
  const screens = (c.movers || []).filter((m) => m.kind === "screen")
  const hazards = c.hazards || []
  const decor = c.decor || []

  const sortedP = [...plats].sort((a, b) => a.x - b.x)
  const ys = [...plats.map((p) => p.y), ...movers.map((m) => m.y)]
  const minY = ys.length ? Math.min(...ys) : c.groundY || 980
  const maxY = ys.length ? Math.max(...ys) : c.groundY || 980
  const yRange = maxY - minY
  const firstY = sortedP.length ? sortedP[0].y : minY
  const lastY = sortedP.length ? sortedP[sortedP.length - 1].y : maxY

  const covered = new Uint8Array(c.width)
  for (const p of plats) {
    if (p.asset === "reed") continue
    const x0 = Math.max(0, Math.floor(p.x))
    const x1 = Math.min(c.width, Math.ceil(p.x + p.w))
    for (let k = x0; k < x1; k += 1) covered[k] = 1
  }
  const coverFrac = covered.reduce((s, v) => s + v, 0) / Math.max(1, c.width)

  const hazCov = new Uint8Array(c.width)
  for (const h of hazards) {
    if (h.kind === "water" || h.kind === "dust" || h.kind === "tide") {
      const x0 = Math.max(0, Math.floor(h.x))
      const x1 = Math.min(c.width, Math.ceil(h.x + h.w))
      for (let k = x0; k < x1; k += 1) hazCov[k] = 1
    }
  }
  const hazFrac = hazCov.reduce((s, v) => s + v, 0) / Math.max(1, c.width)

  const isBossChunk =
    (def.boss?.court && def.boss.court.chunk === rec.index) ||
    (def.boss?.moonPad && def.boss.moonPad.chunk === rec.index) ||
    (def.boss &&
      rec.index === def.chunks.length - 1 &&
      ["han", "still", "old_face", "crane", "heron"].includes(def.boss.kind))

  let archetype = "stepping"
  if (isBossChunk) archetype = "boss_arena"
  else if (walls.filter((w) => w.h >= 220).length >= 2 && yRange >= 320) archetype = "vertical_shaft"
  else if (yRange >= 260 && lastY - firstY <= -120) archetype = "ascent"
  else if (yRange >= 260 && lastY - firstY >= 120) archetype = "descent"
  else if (movers.length >= 2) archetype = "mover_crossing"
  else if (hazFrac >= 0.4) archetype = "hazard_crossing"
  else if (ceils.length >= 1) archetype = "cave_ceiling"
  else if (yRange <= 80 && coverFrac >= 0.72) archetype = "flat_run"
  else if (plats.length >= 5 && yRange >= 160) archetype = "multi_tier"

  const mechanics = new Set()
  if (walls.length) mechanics.add("walls")
  if (ceils.length) mechanics.add("ceilings")
  if (screens.length) mechanics.add("screens")
  for (const m of movers) mechanics.add(`mover:${m.kind || "mover"}`)
  for (const h of hazards) mechanics.add(`haz:${h.kind}${h.drop ? ":" + h.drop : ""}`)
  for (const p of plats) {
    if (p.surface === "slick" || p.asset === "ice") mechanics.add("slick")
    if (p.break) mechanics.add("breakable")
    if (p.dim) mechanics.add("dim")
    if (p.asset === "chime") mechanics.add("chime")
    if (p.asset === "reed") mechanics.add("reed")
    if (p.asset === "skin") mechanics.add("skin")
    if (p.asset === "pin") mechanics.add("pin")
  }
  if (def.ride && rec.index > 0 && rec.index < def.chunks.length - 1) mechanics.add("ride")
  if (def.leftChase) mechanics.add(`chase:${def.leftChase.kind}`)
  if (isBossChunk && def.boss) mechanics.add(`boss:${def.boss.kind}`)

  const assets = new Set(plats.map((p) => p.asset || "ground"))
  const decorKinds = new Set(decor.map((d) => d.kind))

  return { archetype, mechanics, assets, decorKinds, color: c.color, yRange, coverFrac }
}

function analyzeSections(assembled) {
  const sigs = assembled.chunkRecords.map((rec) => classifyChunkSection(rec, assembled.def))
  if (sigs.length === 0) return { distinctSections: 0, uniquePatterns: 0, maxIntraChunkSim: 0, sectionLabels: [] }

  const sections = [{ startChunk: 0, endChunk: 0, archetype: sigs[0].archetype }]
  for (let i = 1; i < sigs.length; i += 1) {
    const prev = sigs[i - 1]
    const cur = sigs[i]
    const mechSim = jaccardSet(prev.mechanics, cur.mechanics)
    const themeSim = jaccardSet(
      new Set([...prev.assets, ...prev.decorKinds]),
      new Set([...cur.assets, ...cur.decorKinds]),
    )
    const geomSim = chunkPairSim(assembled.chunkRecords[i - 1].chunk, assembled.chunkRecords[i].chunk).sim
    const sameSection =
      prev.archetype === cur.archetype && mechSim >= 0.75 && themeSim >= 0.6 && geomSim >= 0.55
    if (sameSection) {
      sections[sections.length - 1].endChunk = i
    } else {
      sections.push({ startChunk: i, endChunk: i, archetype: cur.archetype })
    }
  }

  const uniqueKeys = new Set(sigs.map((s) => `${s.archetype}|${[...s.mechanics].sort().join(",")}`))

  let maxIntraChunkSim = 0
  let maxIntraPair = null
  for (let i = 0; i < assembled.chunkRecords.length; i += 1) {
    for (let j = i + 1; j < assembled.chunkRecords.length; j += 1) {
      const res = chunkPairSim(assembled.chunkRecords[i].chunk, assembled.chunkRecords[j].chunk)
      if (res.sim > maxIntraChunkSim) {
        maxIntraChunkSim = res.sim
        maxIntraPair = `${assembled.chunkRecords[i].id} ~ ${assembled.chunkRecords[j].id} (${res.mode})`
      }
    }
  }

  return {
    distinctSections: sections.length,
    uniquePatterns: uniqueKeys.size,
    maxIntraChunkSim: round(maxIntraChunkSim, 2),
    maxIntraPair,
    sectionLabels: sections.map((s) =>
      s.startChunk === s.endChunk ? `c${s.startChunk}:${s.archetype}` : `c${s.startChunk}-${s.endChunk}:${s.archetype}`,
    ),
  }
}

// ---------------------------------------------------------------------------
// 6. Per-Station Detailed Audit
// ---------------------------------------------------------------------------
export function auditStation(assembled, editorOutSet = new Set(), options = {}) {
  const { def, width, height, top, platforms, walls, ceilings, movers, hazards, carrots, items, authoredDecor, enemies } =
    assembled
  const screens = width / SCREEN_W

  // Standable pads (matching reachGraph.ts: non-reed platforms + non-hidden walls + movers + ride + hanMoon)
  const standablePads = []
  for (const p of platforms) {
    if (p.asset === "reed") continue
    standablePads.push({ x: p.x, y: p.y, w: p.w, h: p.h, solid: true, chime: p.asset === "chime" })
  }
  for (const w of walls) {
    if (w.hidden) continue
    standablePads.push({ x: w.x, y: w.y, w: w.w, h: w.h, solid: true, isWall: true })
  }
  for (const m of movers) {
    if (m.kind === "screen") continue
    const beat = m.kind === "pestle" || m.kind === "bark"
    const minX = m.axis === "x" ? m.worldX - (beat ? 0 : m.amplitude) : m.worldX
    const maxX = m.axis === "x" ? m.worldX + m.amplitude : m.worldX
    const minY = m.axis === "y" ? m.worldY - m.amplitude : m.worldY
    const maxY = m.axis === "y" ? m.worldY + (beat ? 0 : m.amplitude) : m.worldY
    standablePads.push({
      x: minX,
      y: minY,
      w: maxX - minX + m.w,
      h: maxY - minY + m.h,
      solid: false,
      mover: true,
    })
  }
  for (const wp of assembled.ridePoints) {
    const rw = def.ride?.w || 120
    const rh = def.ride?.h || 40
    standablePads.push({ x: wp.x - rw / 2, y: wp.y - rh / 2, w: rw, h: rh, solid: false, ride: true })
  }
  if (assembled.hanMoon) {
    standablePads.push({ x: assembled.hanMoon.x - 70, y: assembled.hanMoon.y - 92, w: 140, h: 24, solid: true })
  }

  const allTopYs = standablePads.map((p) => p.y)
  const minTopY = allTopYs.length ? Math.min(...allTopYs) : assembled.spawn.y
  const maxTopY = allTopYs.length ? Math.max(...allTopYs) : assembled.spawn.y
  const verticalSpan = Math.round(maxTopY - minTopY)
  const peakClimb = Math.max(0, Math.round(assembled.spawn.y - minTopY))
  const netClimb = Math.round(assembled.spawn.y - assembled.exit.y)
  const isVerticalTower = height > 1080 && netClimb >= 800
  const playableSpanX = Math.round(assembled.exit.x - assembled.spawn.x)
  const tailAfterExit = Math.round(width - assembled.exit.x)

  const sectionInfo = analyzeSections(assembled)

  // Empty / unfinished stretches (40px horizontal bins)
  const BIN = 40
  const nBins = Math.ceil(width / BIN)
  const hasPadBin = new Uint8Array(nBins)
  const hasDecorBin = new Uint8Array(nBins)
  const hasCollBin = new Uint8Array(nBins)
  const hasAnyContentBin = new Uint8Array(nBins)

  const markRange = (arr, x0, x1) => {
    const b0 = Math.max(0, Math.floor(x0 / BIN))
    const b1 = Math.min(nBins - 1, Math.floor(x1 / BIN))
    for (let b = b0; b <= b1; b += 1) arr[b] = 1
  }

  for (const p of standablePads) markRange(hasPadBin, p.x, p.x + p.w)
  for (let i = 1; i < assembled.ridePoints.length; i += 1) {
    const a = assembled.ridePoints[i - 1]
    const b = assembled.ridePoints[i]
    markRange(hasPadBin, Math.min(a.x, b.x), Math.max(a.x, b.x))
    markRange(hasAnyContentBin, Math.min(a.x, b.x), Math.max(a.x, b.x))
  }
  for (const d of authoredDecor) {
    markRange(hasDecorBin, d.worldX, d.worldX + Math.max(d.w || 40, 40))
    markRange(hasAnyContentBin, d.worldX, d.worldX + Math.max(d.w || 40, 40))
  }
  const allCollectibles = [...carrots, ...items].sort((a, b) => a.worldX - b.worldX || a.worldY - b.worldY)
  for (const c of allCollectibles) {
    markRange(hasCollBin, c.worldX - 20, c.worldX + 20)
    markRange(hasAnyContentBin, c.worldX - 20, c.worldX + 20)
  }
  for (const e of enemies) markRange(hasAnyContentBin, e.worldX - 24, e.worldX + 24)
  for (const m of movers) markRange(hasAnyContentBin, m.worldX, m.worldX + m.w)
  for (const h of hazards) markRange(hasAnyContentBin, h.worldX, h.worldX + h.w)
  for (const w of walls) markRange(hasAnyContentBin, w.x, w.x + w.w)

  const longestZeroRunPx = (arr, startX = 0, endX = width) => {
    const bStart = Math.max(0, Math.floor(startX / BIN))
    const bEnd = Math.min(nBins - 1, Math.floor(endX / BIN))
    let best = 0, cur = 0
    for (let b = bStart; b <= bEnd; b += 1) {
      if (arr[b] === 0) {
        cur += 1
        if (cur > best) best = cur
      } else {
        cur = 0
      }
    }
    return best * BIN
  }

  const scanEnd = isVerticalTower ? width : Math.max(assembled.exit.x, assembled.spawn.x)
  const maxVoidGapPx = longestZeroRunPx(hasPadBin, isVerticalTower ? 0 : assembled.spawn.x, scanEnd)
  const maxNoPropPx = longestZeroRunPx(hasDecorBin, 0, width)
  const maxNoCollPx = longestZeroRunPx(hasCollBin, 0, width)
  const maxDeadStretchPx = longestZeroRunPx(hasAnyContentBin, isVerticalTower ? 0 : assembled.spawn.x, scanEnd)

  // Structural / unfinished checks
  const issues = []
  const overhangPlatforms = []
  for (const p of platforms) {
    const cWidth = assembled.chunkRecords[p.chunkIndex].chunk.width
    if (p.localX < 0 || p.localX + p.w > cWidth) {
      overhangPlatforms.push(`c${p.chunkIndex}:x=${p.localX},w=${p.w}>${cWidth}`)
    }
  }
  if (overhangPlatforms.length) issues.push(`overhang_plat(${overhangPlatforms.length})`)

  const flatSlabChunks = assembled.chunkRecords.filter(
    (r) =>
      (r.chunk.platforms || []).length <= 1 &&
      (r.chunk.movers || []).length === 0 &&
      (r.chunk.walls || []).length === 0 &&
      (r.chunk.hazards || []).length === 0,
  ).length
  if (flatSlabChunks > 0) issues.push(`flat_slab_chunks(${flatSlabChunks})`)

  if (!isVerticalTower && tailAfterExit < 40) issues.push(`abrupt_end(tail=${tailAfterExit}px)`)
  if (!isVerticalTower && tailAfterExit > 600 && !def.boss) issues.push(`dead_tail(${tailAfterExit}px)`)

  const hasFloorUnder = (pt, maxDrop = 140) =>
    standablePads.some((p) => pt.x >= p.x - 16 && pt.x <= p.x + p.w + 16 && p.y >= pt.y - 16 && p.y <= pt.y + maxDrop)
  if (!hasFloorUnder(assembled.spawn, 140)) issues.push("spawn_no_floor")
  if (def.boss?.kind !== "han" && def.boss?.kind !== "still" && !hasFloorUnder(assembled.exit, 140)) {
    issues.push("exit_floating")
  }
  if (def.boss?.kind !== "still") {
    const exitSliced = [...platforms.filter((p) => p.asset !== "reed"), ...walls].some(
      (s) =>
        s.x < assembled.exit.x + 20 &&
        s.x + s.w > assembled.exit.x - 20 &&
        s.y < assembled.exit.y - 4 &&
        s.y + s.h > assembled.exit.y,
    )
    if (exitSliced) issues.push("exit_in_solid")
  }
  if (!def.noCheckpoint && assembled.moonPools.length === 0 && !def.epilogue) issues.push("no_checkpoint")
  if (!def.moonLine || !def.moonLine.trim()) issues.push("empty_moonLine")
  if (!def.objective || !def.objective.trim()) issues.push("empty_objective")
  if (authoredDecor.length === 0) issues.push("zero_decor")
  if (carrots.length === 0) issues.push("zero_carrots")
  if (items.length === 0) issues.push("zero_items")

  const jsonText = JSON.stringify({ def, chunks: assembled.chunkRecords.map((r) => r.chunk) })
  if (/\b(TODO|FIXME|TBD|placeholder|WIP|stub)\b/i.test(jsonText)) issues.push("todo_marker")

  // Prop & environment-feature density and evenness
  const decorCount = authoredDecor.length
  const decorKindsMap = new Map()
  for (const d of authoredDecor) decorKindsMap.set(d.kind, (decorKindsMap.get(d.kind) || 0) + 1)

  const specialPlatforms = platforms.filter(
    (p) => (p.asset && p.asset !== "ground") || p.surface === "slick" || p.break || p.dim,
  )
  const envFeatureCount = walls.length + ceilings.length + movers.length + hazards.length + specialPlatforms.length

  const propsPerScreen = round(decorCount / screens, 1)
  const propsPer100px = round(decorCount / (width / 100), 2)
  const featuresPerScreen = round((decorCount + envFeatureCount) / screens, 1)

  const SLICE_W = 480
  const nSlices = Math.max(1, Math.ceil(width / SLICE_W))
  const propSlices = new Array(nSlices).fill(0)
  const featSlices = new Array(nSlices).fill(0)
  const addToSlice = (arr, xPos) => {
    const idx = Math.max(0, Math.min(nSlices - 1, Math.floor(xPos / SLICE_W)))
    arr[idx] += 1
  }
  for (const d of authoredDecor) {
    addToSlice(propSlices, d.worldX + (d.w || 0) / 2)
    addToSlice(featSlices, d.worldX + (d.w || 0) / 2)
  }
  for (const w of walls) addToSlice(featSlices, w.x + w.w / 2)
  for (const c of ceilings) addToSlice(featSlices, c.x + c.w / 2)
  for (const m of movers) addToSlice(featSlices, m.worldX + m.w / 2)
  for (const h of hazards) addToSlice(featSlices, h.worldX + h.w / 2)
  for (const p of specialPlatforms) addToSlice(featSlices, p.x + p.w / 2)

  const propCoveragePct = Math.round((propSlices.filter((v) => v > 0).length / nSlices) * 100)
  const propCV = decorCount > 0 ? round(stddev(propSlices) / mean(propSlices), 2) : null
  const featCoveragePct = Math.round((featSlices.filter((v) => v > 0).length / nSlices) * 100)
  const featCV = decorCount + envFeatureCount > 0 ? round(stddev(featSlices) / mean(featSlices), 2) : null

  // Collectibles: count, spacing, clumping (stacked <24px vs tight 24-32px), off-path/embedded
  const itemCounts = {}
  for (const it of items) itemCounts[it.id] = (itemCounts[it.id] || 0) + 1
  const xGaps = []
  for (let i = 1; i < allCollectibles.length; i += 1) {
    xGaps.push(Math.round(allCollectibles[i].worldX - allCollectibles[i - 1].worldX))
  }
  const minGap = xGaps.length ? Math.min(...xGaps) : null
  const medGap = xGaps.length ? Math.round(median(xGaps)) : null
  const maxGap = xGaps.length ? Math.max(...xGaps) : null

  let stackedCount = 0
  let tightCount = 0
  const clumpedDetails = []
  for (let i = 0; i < allCollectibles.length; i += 1) {
    let minD = Infinity
    for (let j = 0; j < allCollectibles.length; j += 1) {
      if (i === j) continue
      const d = Math.hypot(
        allCollectibles[i].worldX - allCollectibles[j].worldX,
        allCollectibles[i].worldY - allCollectibles[j].worldY,
      )
      if (d < minD) minD = d
    }
    if (minD < 24) {
      stackedCount += 1
      clumpedDetails.push(`${allCollectibles[i].id}@(${allCollectibles[i].worldX},${allCollectibles[i].worldY}) nn=${Math.round(minD)}[stacked]`)
    } else if (minD <= 32) {
      tightCount += 1
      clumpedDetails.push(`${allCollectibles[i].id}@(${allCollectibles[i].worldX},${allCollectibles[i].worldY}) nn=${Math.round(minD)}[tight]`)
    }
  }

  const solids = [...platforms.filter((p) => p.asset !== "reed"), ...walls, ...ceilings]
  const reeds = platforms.filter((p) => p.asset === "reed")
  const waterDust = hazards.filter((h) => h.kind === "water" || h.kind === "dust")
  const lifts = hazards.filter((h) => h.kind === "tide" && (h.lift || 0) > 0)
  const isStair = def.id.startsWith("w4_")
  const baseMaxJumpH = def.lowGravity ? 430 : isStair ? 270 : 195
  const maxHorizReach = def.lowGravity ? 340 : def.glide ? 300 : 200

  const offPathCollectibles = []
  const embeddedCollectibles = []
  for (const c of allCollectibles) {
    const cx = c.worldX
    const cy = c.worldY
    if (cx < 0 || cx > width || cy < top || cy > FALL_LINE) {
      offPathCollectibles.push({ ...c, reason: "out_of_bounds" })
      continue
    }
    const insideSolid = solids.find((s) => cx > s.x + 4 && cx < s.x + s.w - 4 && cy > s.y + 4 && cy < s.y + s.h - 4)
    if (insideSolid) {
      embeddedCollectibles.push({ ...c, reason: `embedded_in_${insideSolid.kind}` })
      offPathCollectibles.push({ ...c, reason: `embedded_in_${insideSolid.kind}` })
      continue
    }
    const inHazard = waterDust.find((h) => cx > h.worldX + 4 && cx < h.worldX + h.w - 4 && cy > h.worldY + 12 && cy < h.worldY + h.h)
    if (inHazard) {
      offPathCollectibles.push({ ...c, reason: `in_${inHazard.kind}` })
      continue
    }
    const nearWallBounce =
      def.wallBounce &&
      walls.some((w) => Math.abs(cx - (w.x + w.w / 2)) <= w.w / 2 + 180 && cy >= w.y - 120 && cy <= w.y + w.h + 40)
    const overVent = lifts.some((v) => cx >= v.worldX - 60 && cx <= v.worldX + v.w + 60 && cy >= v.worldY - 200 && cy <= v.worldY + v.h)
    let nearRide = false
    for (let i = 1; i < assembled.ridePoints.length; i += 1) {
      const a = assembled.ridePoints[i - 1]
      const b = assembled.ridePoints[i]
      if (cx >= Math.min(a.x, b.x) - 100 && cx <= Math.max(a.x, b.x) + 100) {
        const t = Math.max(0, Math.min(1, (cx - a.x) / (b.x - a.x || 1)))
        const ly = a.y + t * (b.y - a.y)
        if (ly - cy >= -40 && ly - cy <= baseMaxJumpH + 40) nearRide = true
      }
    }
    let reachable = nearWallBounce || overVent || nearRide
    if (!reachable) {
      for (const p of standablePads) {
        const hDist = cx < p.x ? p.x - cx : cx > p.x + p.w ? cx - (p.x + p.w) : 0
        const dy = p.y - cy
        const bonusH = p.chime ? 90 : 0
        if (hDist <= maxHorizReach && dy >= -30 && dy <= baseMaxJumpH + bonusH) {
          reachable = true
          break
        }
      }
    }
    if (!reachable) {
      const overReed = reeds.some((r) => cx >= r.x - 20 && cx <= r.x + r.w + 20 && r.y - cy >= 0 && r.y - cy <= 100)
      offPathCollectibles.push({ ...c, reason: overReed ? "over_reed_trap" : "floating_or_off_path" })
    } else if (!isVerticalTower && !def.boss && cx > assembled.exit.x + 120) {
      offPathCollectibles.push({ ...c, reason: "past_exit" })
    }
  }

  // Creatures per station & where they stand
  const enemySpecies = {}
  const enemyPlacements = {
    on_pad: 0,
    embedded_pad: 0,
    floating_ground: 0,
    over_void: 0,
    edge_risk: 0,
    fly_air: 0,
    water_bound: 0,
    embedded_wall: 0,
    near_spawn: 0,
    details: [],
  }
  const waterHazards = hazards.filter((h) => h.kind === "water")
  for (const e of enemies) {
    enemySpecies[e.id] = (enemySpecies[e.id] || 0) + 1
    const kit = ENEMY_KITS[e.id] || { w: 40, h: 32, archetype: "patrol", fly: false, perch: false }
    if (Math.hypot(e.worldX - assembled.spawn.x, e.worldY - assembled.spawn.y) < 200) {
      enemyPlacements.near_spawn += 1
    }
    const insideWall = walls.some(
      (w) => e.worldX + kit.w / 2 > w.x + 2 && e.worldX - kit.w / 2 < w.x + w.w - 2 && e.worldY + kit.h / 2 > w.y + 2 && e.worldY - kit.h / 2 < w.y + w.h - 2,
    )
    if (insideWall) {
      enemyPlacements.embedded_wall += 1
      enemyPlacements.details.push(`${e.id}@(${e.worldX},${e.worldY}):embedded_wall`)
    }
    if (kit.archetype === "water_patrol" || kit.archetype === "fisher") {
      enemyPlacements.water_bound += 1
      if (waterHazards.length === 0) enemyPlacements.details.push(`${e.id}@(${e.worldX},${e.worldY}):no_water`)
      continue
    }
    if (kit.fly) {
      enemyPlacements.fly_air += 1
      const insidePlat = platforms.some((p) => e.worldX > p.x && e.worldX < p.x + p.w && e.worldY > p.y && e.worldY < p.y + p.h)
      if (insidePlat) {
        enemyPlacements.embedded_pad += 1
        enemyPlacements.details.push(`${e.id}@(${e.worldX},${e.worldY}):flyer_inside_platform`)
      }
      continue
    }
    const bottomY = e.worldY + kit.h / 2
    const underPads = standablePads
      .filter((p) => e.worldX >= p.x - kit.w * 0.3 && e.worldX <= p.x + p.w + kit.w * 0.3 && p.y >= e.worldY - kit.h / 2)
      .sort((a, b) => a.y - b.y)
    const pad = underPads[0]
    if (!pad) {
      enemyPlacements.over_void += 1
      enemyPlacements.details.push(`${e.id}@(${e.worldX},${e.worldY}):over_void`)
    } else {
      const gap = pad.y - bottomY
      const distEdge = Math.min(e.worldX - pad.x, pad.x + pad.w - e.worldX)
      if (gap < -4) {
        enemyPlacements.embedded_pad += 1
        enemyPlacements.details.push(`${e.id}@(${e.worldX},${e.worldY}):embedded_${Math.round(-gap)}px`)
      } else if (gap > 24) {
        enemyPlacements.floating_ground += 1
        enemyPlacements.details.push(`${e.id}@(${e.worldX},${e.worldY}):float_${Math.round(gap)}px`)
      } else {
        enemyPlacements.on_pad += 1
      }
      if (distEdge < 24 && pad.w < 120) enemyPlacements.edge_risk += 1
    }
  }

  // Mechanical placement checks (Checks 1-7)
  const reachCheck = options.skipReach
    ? { reachedPadCount: 0, totalFloorPads: 0, unreachable: [] }
    : checkCollectibleReach(assembled)
  const pickupCheck = checkPickupPlacement(assembled)
  const decorCheck = checkDecorGroundingAndClipping(assembled)
  const hazardFootingCheck = checkHazardFooting(assembled)
  const sweepCheck = checkMoverAndRideSweeps(assembled)
  const poolCheck = checkMoonPools(assembled)
  const paddingCheck = checkPropPaddingWarning(assembled, propCV, nSlices)

  return {
    id: def.id,
    name: def.name,
    chapter: def.chapter || "ch1",
    world: def.world,
    index: def.index,
    file: assembled.file,
    chunkCount: def.chunks.length,
    chunkIds: def.chunks,
    chunkFiles: assembled.chunkRecords.map((r) => r.file),
    hasEditorOut: editorOutSet.has(def.id),
    widthPx: width,
    screens: round(screens, 2),
    worldHeightPx: height,
    isVerticalTower,
    playableSpanX,
    tailAfterExit,
    verticalSpanPx: verticalSpan,
    peakClimbPx: peakClimb,
    netClimbPx: netClimb,
    distinctSections: sectionInfo.distinctSections,
    uniquePatterns: sectionInfo.uniquePatterns,
    maxIntraChunkSim: sectionInfo.maxIntraChunkSim,
    maxIntraPair: sectionInfo.maxIntraPair,
    sectionLabels: sectionInfo.sectionLabels,
    platformCount: platforms.length,
    wallCount: walls.length,
    ceilingCount: ceilings.length,
    moverCount: movers.length,
    hazardCount: hazards.length,
    decorCount,
    decorKindCount: decorKindsMap.size,
    decorKinds: Object.fromEntries(decorKindsMap),
    envFeatureCount,
    propsPerScreen,
    propsPer100px,
    featuresPerScreen,
    propCoveragePct,
    propCV,
    propGapCV: paddingCheck.propGapCV,
    propPaddingWarning: paddingCheck.warning,
    featCoveragePct,
    featCV,
    maxVoidGapPx,
    maxNoPropPx,
    maxNoCollPx,
    maxDeadStretchPx,
    issues,
    overhangPlatforms,
    collectibleTotal: allCollectibles.length,
    carrotCount: carrots.length,
    itemCount: items.length,
    itemCounts,
    collMinGap: minGap,
    collMedGap: medGap,
    collMaxGap: maxGap,
    collStackedCount: stackedCount,
    collTightCount: tightCount,
    collClumpedDetails: clumpedDetails,
    collOffPathCount: offPathCollectibles.length,
    collEmbeddedCount: embeddedCollectibles.length,
    collOffPathDetails: offPathCollectibles.map((c) => `${c.id}@(${c.worldX},${c.worldY}):${c.reason}`),
    unreachableCollCount: reachCheck.unreachable.length,
    unreachableCollDetails: reachCheck.unreachable.map(
      (c) => `${c.id}@(${c.worldX},${c.worldY}):nearest=${c.nearest ?? "none"},gap=${c.gap ?? "inf"}px`,
    ),
    pickupInSolidCount: pickupCheck.inSolid.length,
    pickupInSolidDetails: pickupCheck.inSolid.map((c) => c.detail),
    pickupHiddenCount: pickupCheck.hiddenBehindProp.length,
    pickupHiddenDetails: pickupCheck.hiddenBehindProp.map((c) => c.detail),
    decorFloatingCount: decorCheck.floating.length,
    decorFloatingDetails: decorCheck.floating.map((d) => d.detail),
    decorClipCount: decorCheck.clipping.length,
    decorClipDetails: decorCheck.clipping.map((d) => d.detail),
    hazardFootingCount: hazardFootingCheck.issues.length,
    hazardFootingDetails: hazardFootingCheck.issues.map((d) => d.detail),
    moverSweepCount: sweepCheck.moverBlocked.length,
    moverSweepDetails: sweepCheck.moverBlocked.map((d) => d.detail),
    rideBlockedCount: sweepCheck.rideBlocked.length,
    rideBlockedDetails: sweepCheck.rideBlocked.map((d) => d.detail),
    poolPlacementCount: poolCheck.issues.length,
    poolPlacementDetails: poolCheck.issues.map((d) => d.detail),
    enemyCount: enemies.length,
    enemySpecies,
    boss: def.boss?.kind || null,
    chase: def.leftChase?.kind || (def.foxHu ? "fox_hu" : null),
    ride: Boolean(def.ride),
    enemyPlacements,
    _geomRects: getGeometryRects(assembled),
    _decorMap: decorKindsMap,
    _minY: minTopY,
    _maxY: maxTopY,
    _chunks: assembled.chunkRecords.map((r) => r.chunk),
  }
}

// ---------------------------------------------------------------------------
// 7. All-Pairs Station & Chunk Near-Duplicate Analysis
// ---------------------------------------------------------------------------
function compareAllPairs(audits) {
  const pre = audits.map((a) => {
    const minY = Math.min(a._minY, 600)
    const maxY = Math.max(a._maxY + 80, 1080)
    const gD = rasterizeNormalized(a._geomRects, a.widthPx, minY, maxY, 48, 24, false)
    const dD = dilateGrid(gD, 48, 24)
    const gM = rasterizeNormalized(a._geomRects, a.widthPx, minY, maxY, 48, 24, true)
    const dM = dilateGrid(gM, 48, 24)
    const seqD = buildStepSequence(a._geomRects, false, a.widthPx)
    const seqM = buildStepSequence(a._geomRects, true, a.widthPx)
    return { gD, dD, gM, dM, seqD, seqM }
  })

  const pairs = []
  for (let i = 0; i < audits.length; i += 1) {
    for (let j = i + 1; j < audits.length; j += 1) {
      const A = audits[i]
      const B = audits[j]
      const pA = pre[i]
      const pB = pre[j]

      const gridDirect = fuzzyGridSim(pA.gD, pA.dD, pB.gD, pB.dD)
      const gridMirror = fuzzyGridSim(pA.gD, pA.dD, pB.gM, pB.dM)
      const rectDirect = rectSetShiftSim(A._geomRects, A.widthPx, B._geomRects, B.widthPx, false)
      const rectMirror = rectSetShiftSim(A._geomRects, A.widthPx, B._geomRects, B.widthPx, true)
      const seqDirect = stepSeqSim(pA.seqD, pB.seqD)
      const seqMirror = stepSeqSim(pA.seqD, pB.seqM)

      const geomDirect = 0.55 * gridDirect + 0.45 * rectDirect.sim
      const geomMirror = 0.55 * gridMirror + 0.45 * rectMirror.sim

      let matchedA = 0
      let mirrorChunkHits = 0
      let sumBestChunk = 0
      for (const cA of A._chunks) {
        let bestC = 0
        let bestMode = "direct"
        for (const cB of B._chunks) {
          const r = chunkPairSim(cA, cB)
          if (r.sim > bestC) {
            bestC = r.sim
            bestMode = r.mode
          }
        }
        sumBestChunk += bestC
        if (bestC >= 0.72) {
          matchedA += 1
          if (bestMode === "mirrored") mirrorChunkHits += 1
        }
      }
      const chunkMatchAvg = A._chunks.length ? sumBestChunk / A._chunks.length : 0
      const propSim = cosineSim(A._decorMap, B._decorMap)

      const directScore = 0.55 * geomDirect + 0.45 * seqDirect
      const mirrorScore = 0.55 * geomMirror + 0.45 * seqMirror
      const useMirror = mirrorScore > directScore + 0.025
      const geomSim = useMirror ? geomMirror : geomDirect
      const seqSim = useMirror ? seqMirror : seqDirect
      const bestShift = useMirror ? rectMirror.shift : rectDirect.shift
      const isOffset =
        !useMirror && (Math.abs(bestShift.dx) > 40 || Math.abs(bestShift.dy) > 40) && rectDirect.sim >= 0.55
      const mode = useMirror ? "mirrored" : isOffset ? "offset" : "direct"

      const layoutSim = 0.5 * geomSim + 0.3 * seqSim + 0.2 * chunkMatchAvg
      const combined = propSim === null ? layoutSim : 0.8 * layoutSim + 0.2 * propSim

      pairs.push({
        a: A.id,
        b: B.id,
        sameWorld: A.chapter === B.chapter && A.world === B.world,
        sameChapter: A.chapter === B.chapter,
        mode,
        shift: { dx: Math.round(bestShift.dx), dy: Math.round(bestShift.dy) },
        combined: round(combined, 3),
        layoutSim: round(layoutSim, 3),
        geomSim: round(geomSim, 3),
        seqSim: round(seqSim, 3),
        chunkSim: round(chunkMatchAvg, 3),
        matchedChunks: `${matchedA}/${A._chunks.length}`,
        propSim: propSim === null ? null : round(propSim, 3),
        mirrorChunkHits,
      })
    }
  }

  pairs.sort((x, y) => y.layoutSim - x.layoutSim || y.combined - x.combined)
  return pairs
}

function findChunkDuplicates(audits, threshold) {
  const allChunks = []
  for (const a of audits) {
    for (let i = 0; i < a._chunks.length; i += 1) {
      allChunks.push({ stationId: a.id, chunkIndex: i, chunk: a._chunks[i] })
    }
  }
  const hits = []
  for (let i = 0; i < allChunks.length; i += 1) {
    for (let j = i + 1; j < allChunks.length; j += 1) {
      const A = allChunks[i]
      const B = allChunks[j]
      const res = chunkPairSim(A.chunk, B.chunk)
      if (res.sim >= threshold) {
        hits.push({
          chunkA: A.chunk.id,
          stationA: A.stationId,
          chunkB: B.chunk.id,
          stationB: B.stationId,
          sameStation: A.stationId === B.stationId,
          sim: round(res.sim, 3),
          mode: res.mode,
          shift: { dx: Math.round(res.shift.dx), dy: Math.round(res.shift.dy) },
        })
      }
    }
  }
  hits.sort((x, y) => y.sim - x.sim)
  return hits
}

// ---------------------------------------------------------------------------
// 8. Standard Compliance Check (derived from top existing exemplars)
// ---------------------------------------------------------------------------
function classifyStationRole(s) {
  if (s.isVerticalTower) return "tower"
  if (s.boss || s.chase || s.id === "w0_lore_moon" || s.id === "w0_controls") return "special"
  return "path"
}

export function evaluateStandard(s) {
  const role = classifyStationRole(s)
  const fails = []
  const warns = []

  // 1. Long enough
  if (role === "path") {
    if (s.widthPx < 3840) fails.push(`length:${s.widthPx}<3840`)
    if (s.verticalSpanPx < 350) fails.push(`vspan:${s.verticalSpanPx}<350`)
  } else if (role === "tower") {
    if (s.widthPx < 1920 || s.peakClimbPx < 1200) fails.push(`tower:${s.widthPx}x${s.peakClimbPx}`)
  } else {
    const minW = s.id === "moon_guanghan" ? 8640 : s.chase ? 2400 : 1920
    if (s.widthPx < minW) fails.push(`length:${s.widthPx}<${minW}`)
  }

  // 2. Distinct
  const minSec = role === "path" ? 3 : 2
  const minPat = role === "path" ? 3 : 2
  if (s.distinctSections < minSec) fails.push(`sections:${s.distinctSections}<${minSec}`)
  if (s.uniquePatterns < minPat) fails.push(`patterns:${s.uniquePatterns}<${minPat}`)
  if (s.nearestPeer && s.nearestPeer.layoutSim >= 0.6) {
    fails.push(`peerSim:${Math.round(s.nearestPeer.layoutSim * 100)}%>=60%`)
  }
  if (s.maxIntraChunkSim >= 0.75) {
    fails.push(`intraSim:${Math.round(s.maxIntraChunkSim * 100)}%>=75%`)
  }

  // 3. Prop & environment-feature density + evenness
  const minProps = role === "path" ? 5.0 : 4.0
  const minFeat = role === "path" ? 10.0 : role === "tower" ? 14.0 : 6.0
  const minCov = role === "path" ? 80 : 75
  const maxCV = role === "path" ? 0.65 : 0.75
  const maxNoProp = role === "path" ? 720 : role === "tower" ? 600 : 760
  if (s.propsPerScreen < minProps) fails.push(`props/s:${s.propsPerScreen}<${minProps}`)
  if (s.featuresPerScreen < minFeat) fails.push(`feat/s:${s.featuresPerScreen}<${minFeat}`)
  if (s.propCoveragePct < minCov) fails.push(`propCov:${s.propCoveragePct}%<${minCov}%`)
  if (s.propCV === null || s.propCV > maxCV) fails.push(`propCV:${s.propCV ?? "N/A"}>${maxCV}`)
  if (s.maxNoPropPx > maxNoProp) fails.push(`noPropGap:${s.maxNoPropPx}>${maxNoProp}`)

  // 4. Collectibles
  const collPerScr = round(s.collectibleTotal / s.screens, 1)
  if (role === "path") {
    if (collPerScr < 6.0) fails.push(`coll/s:${collPerScr}<6.0`)
    if (s.carrotCount < 8) fails.push(`carrots:${s.carrotCount}<8`)
    if (s.itemCount < 2) fails.push(`items:${s.itemCount}<2`)
    if (s.collMaxGap !== null && s.collMaxGap > 760) fails.push(`collMaxGap:${s.collMaxGap}>760`)
  } else if (role === "tower") {
    if (s.collectibleTotal < 10) fails.push(`coll:${s.collectibleTotal}<10`)
    if (s.carrotCount < 7) fails.push(`carrots:${s.carrotCount}<7`)
    if (s.collMaxGap !== null && s.collMaxGap > 700) fails.push(`collMaxGap:${s.collMaxGap}>700`)
  } else {
    if (collPerScr < 4.0) fails.push(`coll/s:${collPerScr}<4.0`)
    if (s.carrotCount < 6) fails.push(`carrots:${s.carrotCount}<6`)
    if (s.collMaxGap !== null && s.collMaxGap > 760) fails.push(`collMaxGap:${s.collMaxGap}>760`)
  }
  if (s.collStackedCount > 0) fails.push(`collStacked:${s.collStackedCount}`)
  if (s.collOffPathCount > 0) fails.push(`collOffPath:${s.collOffPathCount}`)

  // 5. Complete / structural cleanliness
  if (s.maxDeadStretchPx > 480) fails.push(`deadStretch:${s.maxDeadStretchPx}>480`)
  if (s.overhangPlatforms.length > 0) fails.push(`overhangs:${s.overhangPlatforms.length}`)
  const nonCosmeticIssues = s.issues.filter((i) => !i.startsWith("overhang_plat"))
  if (nonCosmeticIssues.length > 0) fails.push(`issues:${nonCosmeticIssues.join("+")}`)
  const badEnemies = s.enemyPlacements.embedded_pad + s.enemyPlacements.embedded_wall + s.enemyPlacements.over_void
  if (badEnemies > 0) fails.push(`badEnemySpawn:${badEnemies}`)

  // 6. Mechanical placement checks (Checks 1-7)
  if ((s.unreachableCollCount || 0) > 0) fails.push(`unreachableColl:${s.unreachableCollCount}`)
  if ((s.pickupInSolidCount || 0) > 0) fails.push(`pickupInSolid:${s.pickupInSolidCount}`)
  if ((s.pickupHiddenCount || 0) > 0) fails.push(`pickupHidden:${s.pickupHiddenCount}`)
  if ((s.decorFloatingCount || 0) > 0) fails.push(`decorFloating:${s.decorFloatingCount}`)
  if ((s.decorClipCount || 0) > 0) fails.push(`decorClip:${s.decorClipCount}`)
  if ((s.hazardFootingCount || 0) > 0) fails.push(`hazardFooting:${s.hazardFootingCount}`)
  if ((s.moverSweepCount || 0) > 0) fails.push(`moverSweep:${s.moverSweepCount}`)
  if ((s.rideBlockedCount || 0) > 0) fails.push(`rideBlocked:${s.rideBlockedCount}`)
  if ((s.poolPlacementCount || 0) > 0) fails.push(`poolPlacement:${s.poolPlacementCount}`)
  if (s.propPaddingWarning) warns.push(s.propPaddingWarning)

  return { role, pass: fails.length === 0, failCount: fails.length, fails, warnCount: warns.length, warns }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function main(argv = process.argv.slice(2)) {
  const config = parseArgs(argv)
  const { repoRoot, emitJson, checkStandardOnly } = config
  const PAIR_THRESHOLD = config.pairThreshold
  const CHUNK_THRESHOLD = config.chunkThreshold

  const { registry, mismatchedChunkFiles } = loadRuntimeChunks(repoRoot)
  const levels = loadRuntimeLevels(repoRoot)
  const editorOutSet = loadEditorOutFiles(repoRoot)

  const referencedChunkIds = new Set(levels.flatMap(({ data }) => data.chunks))
  const orphanedChunkFiles = [...registry.values()]
    .filter((entry) => !referencedChunkIds.has(entry.id))
    .map((entry) => entry.file)
    .sort()

  const hasFilter = config.chapters.size > 0 || config.stationIds.length > 0
  const requestedIdSet = new Set(config.stationIds)
  const isSelectedDef = (data) =>
    !hasFilter ||
    (config.chapters.size > 0 && config.chapters.has(data.chapter || "ch1")) ||
    (requestedIdSet.size > 0 && requestedIdSet.has(data.id))

  const knownStationIds = new Set(levels.map(({ data }) => data.id))
  const unknownIds = config.stationIds.filter((id) => !knownStationIds.has(id))
  if (unknownIds.length > 0) {
    console.error(`Unknown station id(s): ${unknownIds.join(", ")}`)
    process.exit(2)
  }

  const audits = levels.map(({ file, data }) => {
    const assembled = assembleLevel(data, registry)
    assembled.file = file
    return auditStation(assembled, editorOutSet, { skipReach: !isSelectedDef(data) })
  })

  // Always compute peer similarity across ALL stations so filtered checks remain accurate.
  const allPairs = compareAllPairs(audits)
  const flaggedPairsAll = allPairs.filter((p) => p.layoutSim >= PAIR_THRESHOLD || p.combined >= PAIR_THRESHOLD)
  const chunkDupesAll = findChunkDuplicates(audits, CHUNK_THRESHOLD)

  const maxSimByStation = new Map()
  for (const p of allPairs) {
    const upd = (id, other) => {
      const cur = maxSimByStation.get(id)
      if (!cur || p.layoutSim > cur.layoutSim) {
        maxSimByStation.set(id, { peer: other, layoutSim: p.layoutSim, combined: p.combined, mode: p.mode })
      }
    }
    upd(p.a, p.b)
    upd(p.b, p.a)
  }

  const cleanAuditsAll = audits.map((a) => {
    const out = { ...a, nearestPeer: maxSimByStation.get(a.id) || null }
    delete out._geomRects
    delete out._decorMap
    delete out._minY
    delete out._maxY
    delete out._chunks
    out.standard = evaluateStandard(out)
    return out
  })

  const selectedAudits = hasFilter
    ? cleanAuditsAll.filter(
        (s) =>
          (config.chapters.size > 0 && config.chapters.has(s.chapter)) ||
          (requestedIdSet.size > 0 && requestedIdSet.has(s.id)),
      )
    : cleanAuditsAll

  const selectedIdSet = new Set(selectedAudits.map((s) => s.id))
  const flaggedPairs = hasFilter
    ? flaggedPairsAll.filter((p) => selectedIdSet.has(p.a) || selectedIdSet.has(p.b))
    : flaggedPairsAll
  const chunkDupes = hasFilter
    ? chunkDupesAll.filter((c) => selectedIdSet.has(c.stationA) || selectedIdSet.has(c.stationB))
    : chunkDupesAll

  if (checkStandardOnly) {
    const passed = selectedAudits.filter((s) => s.standard.pass)
    const warned = selectedAudits.filter((s) => s.standard.warnCount > 0)
    const filterNote = hasFilter
      ? ` (filtered: ${[...config.chapters, ...config.stationIds].join(", ")})`
      : ""
    const warnNote = warned.length > 0 ? `, ${warned.length} warning(s)` : ""
    console.log(`STANDARD CHECK: ${passed.length}/${selectedAudits.length} stations pass all thresholds${warnNote}${filterNote}`)
    for (const s of selectedAudits) {
      const failText = s.standard.fails.join(", ") || "OK"
      const warnText = s.standard.warns.length ? ` | WARN: ${s.standard.warns.join(", ")}` : ""
      console.log(
        `${s.standard.pass ? "PASS" : "FAIL"} | ${s.id.padEnd(23)} (${s.standard.role.padEnd(7)}) | fails=${String(s.standard.failCount).padStart(2)} | ${failText}${warnText}`,
      )
    }
    if (passed.length < selectedAudits.length) {
      process.exitCode = 1
    }
  } else if (emitJson) {
    console.log(
      JSON.stringify(
        {
          repoRoot,
          stationCount: selectedAudits.length,
          totalStationCount: cleanAuditsAll.length,
          filter: hasFilter ? { chapters: [...config.chapters], stationIds: config.stationIds } : null,
          loreOnlyStations: ["w0_setting"],
          registeredChunkCount: registry.size,
          orphanedChunkFiles,
          mismatchedChunkFiles,
          pairThreshold: PAIR_THRESHOLD,
          chunkThreshold: CHUNK_THRESHOLD,
          totalPairsCompared: allPairs.length,
          flaggedPairCount: flaggedPairs.length,
          chunkDuplicateCount: chunkDupes.length,
          stations: selectedAudits,
          flaggedPairs,
          chunkDuplicates: chunkDupes,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(`=== BUNNYMEADOW STORY AUDIT (${selectedAudits.length}/${cleanAuditsAll.length} playable stations + 1 lore-only [w0_setting], ${registry.size} runtime chunks) ===`)
    if (orphanedChunkFiles.length) {
      console.log(`Orphaned chunk files not referenced by any station: ${orphanedChunkFiles.join(", ")}`)
    }
    if (mismatchedChunkFiles.length) {
      console.log(`Chunk files whose filename does not match internal id: ${mismatchedChunkFiles.join(", ")}`)
    }
    console.log(`\n--- STATION SUMMARY ---`)
    for (const s of selectedAudits) {
      const ep = s.enemyPlacements
      const peer = s.nearestPeer ? `${s.nearestPeer.peer}@${Math.round(s.nearestPeer.layoutSim * 100)}%(${s.nearestPeer.mode})` : "-"
      console.log(
        [
          s.id.padEnd(23),
          `w=${String(s.widthPx).padStart(4)}(${s.screens.toFixed(2)}s/${s.chunkCount}c)`,
          `climb=${String(s.peakClimbPx).padStart(4)}/span=${String(s.verticalSpanPx).padStart(4)}`,
          `sec=${s.distinctSections}/${s.uniquePatterns}(intra=${s.maxIntraChunkSim})`,
          `peer=${peer.padEnd(36)}`,
          `dec=${String(s.decorCount).padStart(2)}(${s.propsPerScreen}/s,cov=${s.propCoveragePct}%,cv=${s.propCV ?? "-"})`,
          `feat=${String(s.envFeatureCount).padStart(2)}(${s.featuresPerScreen}/s)`,
          `coll=${String(s.collectibleTotal).padStart(2)}[${s.carrotCount}c+${s.itemCount}i](${s.collMinGap ?? "-"}/${s.collMedGap ?? "-"}/${s.collMaxGap ?? "-"} stk=${s.collStackedCount} tgt=${s.collTightCount} off=${s.collOffPathCount})`,
          `enm=${String(s.enemyCount).padStart(2)}(pad:${ep.on_pad},emb:${ep.embedded_pad + ep.embedded_wall},flt:${ep.floating_ground},air:${ep.fly_air},wat:${ep.water_bound})`,
          `dead=${s.maxDeadStretchPx} noProp=${s.maxNoPropPx} noColl=${s.maxNoCollPx}`,
          s.issues.length ? `ISSUES=[${s.issues.join(",")}]` : "",
        ].join(" | "),
      )
    }

    console.log(`\n--- FLAGGED NEAR-DUPLICATE STATION PAIRS (layoutSim or combined >= ${PAIR_THRESHOLD}: ${flaggedPairs.length} pairs) ---`)
    for (const p of flaggedPairs) {
      console.log(
        `${p.a.padEnd(23)} <-> ${p.b.padEnd(23)} | layout=${(p.layoutSim * 100).toFixed(1)}% comb=${(p.combined * 100).toFixed(1)}% (geom=${(p.geomSim * 100).toFixed(0)}% seq=${(p.seqSim * 100).toFixed(0)}% chk=${(p.chunkSim * 100).toFixed(0)}%[${p.matchedChunks}] prop=${p.propSim === null ? "N/A" : (p.propSim * 100).toFixed(0) + "%"}) mode=${p.mode}${p.mode === "offset" ? `(dx=${p.shift.dx},dy=${p.shift.dy})` : ""}${p.sameWorld ? " [SAME_WORLD]" : ""}`,
      )
    }

    console.log(`\n--- TOP CHUNK-LEVEL NEAR-DUPLICATES (sim >= ${CHUNK_THRESHOLD}: ${chunkDupes.length} pairs) ---`)
    for (const c of chunkDupes.slice(0, 35)) {
      console.log(
        `${c.chunkA.padEnd(24)} (${c.stationA.padEnd(22)}) <-> ${c.chunkB.padEnd(24)} (${c.stationB.padEnd(22)}) | sim=${(c.sim * 100).toFixed(1)}% mode=${c.mode}${c.sameStation ? " [INTRA]" : ""}`,
      )
    }

    console.log(`\n--- COLLECTIBLE ANOMALIES ---`)
    for (const s of selectedAudits) {
      if (s.collOffPathCount > 0 || s.collStackedCount > 0 || s.collTightCount > 0) {
        console.log(`${s.id}: offPath=${s.collOffPathCount} (${s.collOffPathDetails.join("; ")}) | stacked(<24px)=${s.collStackedCount} tight(24-32px)=${s.collTightCount} (${s.collClumpedDetails.join("; ")})`)
      }
    }

    console.log(`\n--- PLACEMENT ANOMALIES ---`)
    for (const s of selectedAudits) {
      const parts = []
      if (s.unreachableCollCount > 0) parts.push(`unreachableColl=${s.unreachableCollCount} (${s.unreachableCollDetails.join("; ")})`)
      if (s.pickupInSolidCount > 0) parts.push(`pickupInSolid=${s.pickupInSolidCount} (${s.pickupInSolidDetails.join("; ")})`)
      if (s.pickupHiddenCount > 0) parts.push(`pickupHidden=${s.pickupHiddenCount} (${s.pickupHiddenDetails.join("; ")})`)
      if (s.decorFloatingCount > 0) parts.push(`decorFloating=${s.decorFloatingCount} (${s.decorFloatingDetails.join("; ")})`)
      if (s.decorClipCount > 0) parts.push(`decorClip=${s.decorClipCount} (${s.decorClipDetails.join("; ")})`)
      if (s.hazardFootingCount > 0) parts.push(`hazardFooting=${s.hazardFootingCount} (${s.hazardFootingDetails.join("; ")})`)
      if (s.moverSweepCount > 0) parts.push(`moverSweep=${s.moverSweepCount} (${s.moverSweepDetails.join("; ")})`)
      if (s.rideBlockedCount > 0) parts.push(`rideBlocked=${s.rideBlockedCount} (${s.rideBlockedDetails.join("; ")})`)
      if (s.poolPlacementCount > 0) parts.push(`poolPlacement=${s.poolPlacementCount} (${s.poolPlacementDetails.join("; ")})`)
      if (s.propPaddingWarning) parts.push(`WARN=${s.propPaddingWarning}`)
      if (parts.length > 0) {
        console.log(`${s.id}: ${parts.join(" | ")}`)
      }
    }

    console.log(`\n--- ENEMY PLACEMENT ANOMALIES ---`)
    for (const s of selectedAudits) {
      if (s.enemyPlacements.details.length > 0 || s.enemyPlacements.near_spawn > 0) {
        console.log(`${s.id}: nearSpawn=${s.enemyPlacements.near_spawn} | ${s.enemyPlacements.details.join("; ")}`)
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
}
