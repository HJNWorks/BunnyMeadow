import Phaser from "phaser"
import { CraneBoss } from "./craneBoss"
import { PLAY_BAR_CSS, playIconButton, setPlayIcon } from "../../ui/playBar"
import { ChunkAssembler, type AssembledRect } from "../../systems/ChunkAssembler"
import { getStoryLevel, poolsOf, type StoryLevelDef } from "./levels"
import { getStation, worldIdForLevelId } from "./path"
import { applyOverlay,
  cloneStoryLevel,
  getOverlay,
  isEditorEnabled,
  getEditorPlayInvincible,
  mountBuildHud,
  resolveWorldHeight,
  type EditorMode,
} from "./editor"
import { spawnDecorItem } from "./editor/spawnDecor"
import { formatStoryTime, recordStoryAttempt, recordStoryCarrots, storyTimeRows } from "./storyTimes"
import { baselineDifficulty } from "../../core/difficulty"
import { getInput } from "../../core/input"
import { getSave, persistSave } from "../../core/session"
import { addPantryCarrots } from "../../core/unlocks"
import { awardAchievement, earnsPerfectHearts, KEEPSAKE_TOTAL } from "../../core/achievements"
import { t } from "../../core/i18n"
import { playVoiceCue, playVoiceQueue } from "../../data/voices"
import { getAudio, musicIdForEnv } from "../../core/audio"
import { mountDomShell, requireEl } from "../../ui/DomShell"
import { attachPlayfieldFrame, measureChromeInsets, EDITOR_BOTTOM_CHROME, EDITOR_TOP_CHROME, mountPlayfieldHud, placeBelowStoryChrome, STORY_TOP_CHROME } from "../../ui/playfieldFrame"
import { equippedDashDef, PhaserDashFx } from "../../fx/dash"
import { mountTouchControls } from "../../ui/TouchControls"
import { ControlCoach, CONTROL_COACH_CSS, type CoachAction } from "../../ui/ControlCoach"
import { ITEM_TRAY_CSS, bindItemTray, renderItemTray, type TrayBuff } from "../../ui/ItemTray"
import { STORY_TICKER_CSS, bindStoryTicker, type StoryTicker } from "../../ui/StoryTicker"
import { ensureStoryTextures, syncPlayerPose } from "./shared/storyTextures"
import { getItemLook } from "./shared/itemLooks"
import { paintActiveBuffAura, playPickupFeedback } from "./shared/pickupFeedback"
import {
  blossomTrayLabel,
  DEW_DURATION_S,
  dewPhysicsTimeScale,
  getPickupFeedbackSpec,
  GLOW_DURATION_S,
  GLOW_SPECS,
  isGlowKind,
  JUMP_BOOST_DURATION_S,
  PICKUP_RESPAWN_DELAY_S,
  resetPlayerBuffsOnRespawn,
  SLOW_FALL_DURATION_S,
  tickPickupRespawnQueue,
  type PendingPickupRespawn,
} from "./shared/pickupRules"
import {
  applyContactBody,
  EXIT_CONTACT,
  POOL_CONTACT,
  POOL_AWAKE_TINT,
  POOL_DORMANT_TINT,
  playerInExitHole,
} from "./shared/contactBodies"
import {
  createPlayerState,
  tickPlayerTimers,
  updatePlayerMovement,
  feetOnSlick,
  feetOnSurface,
  type PlayerState,
} from "./shared/playerController"
import {
  spawnEnemy,
  updateEnemies,
  freezeEnemyForEditor,
  constrainCreatureToWorld,
  bindCarpToWater,
  bindHeronToWater,
  bindMothToLantern,
  bindSquirrelToTrunk,
} from "./shared/enemyKit"
import { restCameraLead, stepCameraLead, STORY_ZOOM } from "./shared/cameraLead"
import { restJumpFeel } from "./shared/jumpFeel"
import { isCourtFight, retryFlow, RETRY_FADE, type BossWatch } from "./shared/retryFlow"
import { JUMP, LOW_GRAVITY } from "./shared/jumpModel"
import { advanceGale } from "./shared/galeChase"
import { readableCap } from "../../render/contrast"
import { HAN_WARMTH, HanFight } from "./shared/hanBoss"
import { STILL_HEARTS, STILL_WARMTH, StillFight } from "./shared/stillBoss"
import { PenghouFight, type PenghouCourt } from "./shared/penghouBoss"
import { shareRun } from "../../core/leaderboard/share"
import { OldFaceFight } from "./shared/oldFaceBoss"
import { BreakField, padBreakSpec } from "./shared/breakables"
import { createDustHazards, tickDust, type DustState } from "./shared/dustTides"
import { createDrops, resetDrops, tickDrops, type DropState } from "./shared/drops"
import {
  applyWaterPhysics,
  createMovers,
  createWaterHazards,
  updateMovers,
  type MoverHit,
  type MoverState,
} from "./shared/moversHazards"
import {
  applySky,
  createLanternGlow,
  createNightOverlay,
  createWeather,
  getPalette,
  hexToNum,
  isLunarEnv,
  isWestEnv,
  lookNightAlpha,
  paintStairColumn,
  stairAltitude,
  stairGravityScale,
  stairSkyHex,
  storyEnvForLevel,
  type PaletteHour,
  type WeatherHandle,
  type WeatherPreset,
} from "./shared/themeKit"

type Hud = {
  hearts: HTMLElement
  carrots: HTMLElement
  gravStat: HTMLElement
  objective: HTMLElement
  levelName: HTMLElement
  worldLabel: HTMLElement
  bossHits: HTMLElement
  overlay: HTMLElement
  title: HTMLElement
  message: HTMLElement
  play: HTMLButtonElement
  pausePanel: HTMLElement
  resume: HTMLButtonElement
  quit: HTMLButtonElement
  controlsDock: HTMLElement
  controlsFloat: HTMLElement
  epilogue: HTMLElement
  epilogueBody: HTMLElement
  epilogueContinue: HTMLButtonElement
  ledger: HTMLElement
  ledgerBody: HTMLElement
  ledgerSeeds: HTMLElement
  ledgerContinue: HTMLButtonElement
  itemTray: HTMLElement
  hanHearts: HTMLElement
  ticker: StoryTicker
}


type RideState = {
  sprite: Phaser.Physics.Arcade.Image
  points: { x: number; y: number }[]
  speed: number
  bird: Phaser.GameObjects.Image
  cue: Phaser.GameObjects.Graphics
  clock: number
  ahead: number
  finished: boolean
  pendingLanding: boolean
  cleared: boolean
  leg: number
  mounted: boolean
}

function shellHtml(): string {
  return `
<div class="bm-shell bm-wide story-shell">
  <div class="bm-play-top">
  <header class="meadow-header bm-play-title">
    <div class="bm-eyebrow" data-ui="worldLabel">${t("mode.story")}</div>
    <h1 data-ui="levelName"></h1>
    <p class="bm-tagline" data-ui="objective"></p>
  </header>
  <div class="meadow-bar bm-play-actions">
    <div class="meadow-bar-main">
    ${playIconButton({ icon: "sound", label: t("story.hud.mute"), ui: "muteBtn" })}
    ${playIconButton({ icon: "pause", label: t("story.hud.pause"), ui: "pauseBtn", solid: true })}
    ${playIconButton({ icon: "map", label: t("story.hud.back"), ui: "back" })}
    </div>
  </div>
  </div>
  <div class="bm-playfield-hud" data-ui="playHud">
    <div class="story-controls-dock" data-ui="controlsDock" hidden aria-label="${t("common.controls")}"></div>
    <div class="bm-play-hearts" aria-label="${t("hud.hearts")}">
      <strong data-ui="hearts">♥ ♥ ♥</strong>
      <div class="bm-play-substats">
        <span data-ui="gravStat"></span>
        <span class="bm-play-carrots" data-ui="carrots" aria-label="${t("hud.carrots")}"></span>
      </div>
    </div>
    <div class="bm-play-center">
      <div class="bm-story-ticker" data-ui="ticker" hidden role="status" aria-live="polite">
        <p class="bm-story-ticker-line" data-ui="tickerText"></p>
      </div>
      <div class="bm-play-boss">
        <span data-ui="bossHits" hidden></span>
        <div class="story-han-hearts" data-ui="hanHearts" hidden></div>
      </div>
    </div>
    <div class="bm-item-tray" data-ui="itemTray" hidden></div>
  </div>
  <div class="story-field" data-ui="field"></div>
  <div class="story-controls-float" data-ui="controlsFloat" hidden></div>
  <div class="meadow-overlay" data-ui="overlay" hidden>
    <div class="meadow-card">
      <h2 data-ui="title">${t("common.ready")}</h2>
      <p data-ui="message"></p>
      <button type="button" class="bm-btn warm" data-ui="play">${t("common.continue")}</button>
    </div>
  </div>
  <div class="meadow-overlay bm-ledger-fit" data-ui="ledger" hidden>
    <div class="meadow-card bm-ledger">
      <div class="bm-eyebrow">${t("story.ledger.eyebrow")}</div>
      <h2>${t("story.ledger.title")}</h2>
      <p data-ui="ledgerSeeds"></p>
      <div class="bm-ledger-body" data-ui="ledgerBody"></div>
      <button type="button" class="bm-btn warm" data-ui="ledgerContinue" style="margin-top:8px">${t("story.win.map")}</button>
    </div>
  </div>
  <div class="meadow-overlay" data-ui="epilogue" hidden>
    <div class="meadow-card" style="max-width:520px;text-align:left;font:18px Georgia,serif">
      <div class="bm-eyebrow">${t("story.epilogue.eyebrow")}</div>
      <div data-ui="epilogueBody"></div>
      <button type="button" class="bm-btn warm" data-ui="epilogueContinue" style="margin-top:14px">${t("common.continue")}</button>
    </div>
  </div>
  <div class="meadow-overlay" data-ui="pausePanel" hidden>
    <div class="meadow-card">
      <h2>${t("common.pause")}</h2>
      <p class="story-pause-goal" data-ui="pauseGoal"></p>
      <div class="meadow-pause-actions">
        <button type="button" class="bm-btn warm" data-ui="resume">${t("story.hud.resume")}</button>
        <button type="button" class="bm-btn ghost" data-ui="quit">${t("story.hud.quit")}</button>
      </div>
    </div>
  </div>
</div>
`
}

const CSS = `
.bm-root.bm-story-hud {
  background: transparent;
  pointer-events: none;
  overflow: hidden;
  z-index: 50;
}
.bm-story-hud .bm-shell {
  max-width: none;
  padding: 10px 20px 0;
  pointer-events: none;
}
.bm-playfield-hud .story-controls-dock {
  position: absolute; left: 16px; bottom: 14px; opacity: 0.9;
}
.story-pause-goal { margin: 4px 0 0; color: var(--bm-muted); font-size: 15px; }
@media (max-height: 500px) {
  .bm-story-hud .bm-play-top { display: contents; }
  .bm-playfield-hud .story-controls-dock { display: none; }
}
.bm-story-hud .meadow-header,
.bm-story-hud .meadow-bar,
.bm-story-hud .meadow-overlay,
.bm-story-hud .meadow-overlay *,
.bm-story-hud button {
  pointer-events: auto;
}
.bm-story-hud .meadow-header,
.bm-story-hud .meadow-bar {
  background: linear-gradient(180deg, var(--bm-glass), var(--bm-glass));
  backdrop-filter: blur(6px);
  border-radius: 14px;
  padding: 8px 14px;
  border: 1px solid var(--bm-line);
  box-shadow: 0 8px 18px #2a3d2412;
}
.bm-story-hud .meadow-header {
  display: flex;
  align-items: baseline;
  gap: 14px;
  flex-wrap: wrap;
}
.bm-story-hud .meadow-header .bm-tagline {
  margin: 0;
  flex: 1 1 220px;
}
.bm-story-hud .meadow-bar { margin-top: 8px; }
.story-shell .story-field { display:none; }
.meadow-header h1 { font-size:28px; margin:0; font-family: Georgia, "Times New Roman", serif; }
.meadow-header .bm-eyebrow { margin: 0; }
.meadow-bar { display:flex; flex-direction:column; align-items:stretch; gap:6px; margin:0 0 8px; }
.meadow-bar-main { display:flex; gap:14px; align-items:center; flex-wrap:wrap; width:100%; }
.meadow-bar-main .bm-btn { margin-left:auto; }
.meadow-bar-main .bm-btn.ghost { margin-left:0; }
.meadow-bar-main [data-ui=muteBtn] { margin-left: auto; }
.meadow-overlay { position:fixed; inset:0; display:flex; align-items:center; justify-content:center; background:var(--bm-scrim); z-index:60; pointer-events:auto; }
.meadow-overlay[hidden] { display:none !important; }
.meadow-overlay.bm-ledger-fit { inset: auto; }
.bm-ledger h2 { margin: 0 0 6px; font-size: 22px; }
.bm-ledger-body { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px 18px; overflow: auto; flex: 1 1 auto; min-height: 0; }
.bm-ledger-chapter { margin: 0 0 4px; font: 700 11px var(--bm-font-display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--bm-ink); }
.bm-ledger-row { display: flex; justify-content: space-between; gap: 8px; font: 13px var(--bm-font-display); padding: 0; line-height: 1.35; }
.bm-ledger-time { font-variant-numeric: tabular-nums; }
.meadow-card { background:var(--bm-surface); padding:28px; border-radius:24px; max-width:420px; text-align:center; position:relative; z-index:61; }
.meadow-card.bm-ledger {
  max-width: none;
  width: min(1040px, 94%);
  max-height: calc(100% - 16px);
  padding: 12px 16px 10px;
  overflow: hidden;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.meadow-card.bm-ledger p { margin: 0 0 6px; font-size: 13px; }
.meadow-pause-actions { display:flex; flex-direction:column; gap:10px; margin-top:16px; }
${CONTROL_COACH_CSS}
${ITEM_TRAY_CSS}
${STORY_TICKER_CSS}
${PLAY_BAR_CSS}
.bm-story-hud .bm-playfield-hud {
  display: none;
}
.bm-playfield-hud {
  position: absolute;
  pointer-events: none;
  z-index: 4;
}
.bm-play-hearts {
  position: absolute;
  top: 28px;
  left: 32px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 6px 12px;
  border-radius: 12px;
  background: var(--bm-glass);
  border: 1px solid var(--bm-line);
  box-shadow: 0 8px 16px #15203333;
  font: 800 26px Georgia, "Times New Roman", serif;
  letter-spacing: 0.08em;
  color: #c45c5c;
}
.bm-play-hearts .bm-play-substats {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bm-play-hearts [data-ui=gravStat],
.bm-play-hearts .bm-play-carrots {
  font: 700 13px var(--bm-font-ui);
  letter-spacing: 0;
  color: var(--bm-ink);
}
.bm-play-carrots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
}
.bm-play-carrots::before {
  content: "";
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #ffb85c, #d8681c);
  border: 1px solid #5c280a88;
  flex: 0 0 10px;
}
.bm-hud-pulse {
  animation: bm-hud-pop 240ms ease-out;
}
@keyframes bm-hud-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.22); }
  100% { transform: scale(1); }
}
.bm-play-center {
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: min(640px, 72%);
}
.bm-playfield-hud .bm-story-ticker {
  width: 100%;
  margin: 0;
  padding: 8px 14px;
  border-radius: 12px;
  background: var(--bm-glass);
  border: 1px solid var(--bm-line);
  box-shadow: 0 8px 16px #15203333;
  pointer-events: auto;
}
.bm-playfield-hud .bm-story-ticker-line {
  text-align: center;
  color: var(--bm-ink);
}
.bm-play-boss {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.bm-play-boss [data-ui=bossHits] {
  font: 700 14px var(--bm-font-ui);
  color: var(--bm-ink);
  padding: 4px 10px;
  border-radius: 10px;
  background: var(--bm-glass);
  border: 1px solid var(--bm-line);
}
.bm-playfield-hud .bm-item-tray {
  position: absolute;
  top: 28px;
  right: 32px;
  z-index: 5;
}
.story-han-hearts {
  position: static;
  top: auto;
  left: auto;
  transform: none;
  z-index: auto;
  pointer-events: none;
  padding: 6px 12px;
  border-radius: 12px;
  background: var(--bm-glass);
  border: 1px solid var(--bm-line);
  box-shadow: 0 8px 16px #15203333;
  font: 800 26px Georgia, "Times New Roman", serif;
  letter-spacing: 0.18em;
  color: #c45c5c;
  max-width: min(420px, 72vw);
  white-space: normal;
  word-break: break-word;
  line-height: 1.25;
}
.story-han-hearts[hidden] { display: none; }
.story-han-hearts.is-stamp { color: #b8452e; letter-spacing: 0.18em; }
`

function mixTint(from: number, to: number, t: number): number {
  const u = Math.max(0, Math.min(1, t))
  const fr = (from >> 16) & 0xff
  const fg = (from >> 8) & 0xff
  const fb = from & 0xff
  const tr = (to >> 16) & 0xff
  const tg = (to >> 8) & 0xff
  const tb = to & 0xff
  const r = Math.round(fr + (tr - fr) * u)
  const g = Math.round(fg + (tg - fg) * u)
  const b = Math.round(fb + (tb - fb) * u)
  return (r << 16) | (g << 8) | b
}

const EPILOGUE_VOICE = [
  "yue.epilogue.tree",
  "change.epilogue.stay",
  "mei.epilogue.promise",
  "crane.epilogue.home",
] as const

function storyPadTexture(rect: AssembledRect, stationEnv: string): string {
  if (rect.surface === "slick" || rect.asset === "ice") {
    return "story_ground_ice"
  }
  const lunar = isLunarEnv(rect.env || stationEnv)
  if (rect.asset === "rim") {
    return "story_rim"
  }
  if (rect.asset === "bowl") {
    return "story_bowl"
  }
  if (rect.asset === "chime") {
    return "story_chime"
  }
  if (rect.asset === "raft") {
    return "story_raft"
  }
  if (rect.asset === "skin") {
    return "story_skin"
  }
  if (rect.asset === "reed") {
    return "story_reed"
  }
  if (rect.asset === "pin") {
    return "story_pin"
  }
  if (rect.asset === "cliff") {
    return "story_cliff"
  }
  if (rect.asset === "blossom") {
    return "story_peach_crown"
  }
  if (rect.asset === "branch" || rect.asset === "trunk") {
    return `story_${rect.asset}`
  }
  if (rect.asset === "wound") {
    return "story_wound"
  }
  if (rect.asset === "cave" || rect.kind === "ceiling") {
    return (rect.env || stationEnv).startsWith("ch3_grotto") ? "story_cave_jade" : "story_cave"
  }
  if (isWestEnv(rect.env || stationEnv)) {
    return "story_ground_west"
  }
  return lunar ? "story_ground_moon" : "story_ground"
}

function storyWallTexture(rect: AssembledRect, stationEnv: string): string {
  const lunar = isLunarEnv(rect.env || stationEnv)
  if (rect.kind === "ceiling" || rect.asset === "cave") {
    return (rect.env || stationEnv).startsWith("ch3_grotto") ? "story_cave_jade" : "story_cave"
  }
  if (isWestEnv(rect.env || stationEnv)) {
    return "story_ground_west"
  }
  return lunar ? "story_hedge_moon" : "story_hedge"
}


export class StoryScene extends Phaser.Scene {
  private levelId = "w1_1_soft_paths"
  private level!: StoryLevelDef
  private hud!: Hud
  private style: HTMLStyleElement | null = null
  private platforms!: Phaser.Physics.Arcade.StaticGroup
  private player!: Phaser.Physics.Arcade.Sprite
  private enemies!: Phaser.Physics.Arcade.Group
  private projectiles!: Phaser.Physics.Arcade.Group
  private moonPools: Phaser.GameObjects.Image[] = []
  private exitZone!: Phaser.GameObjects.Image
  private foxHu: Phaser.Physics.Arcade.Sprite | null = null
  private galeWall: Phaser.Physics.Arcade.Sprite | null = null
  private galeStartX = 0
  private galeSpeed = 0
  private galeHoldX: number | undefined = undefined
  private galeCrawl = 0
  private galeClock = 0
  private galeInside = 0
  private galeMotes: {
    sprite: Phaser.GameObjects.Image
    lane: number
    phase: number
    spin: number
    reach: number
    kind: "cloud" | "ice" | "snow"
  }[] = []
  private bossSprite: Phaser.Physics.Arcade.Sprite | null = null
  private crane: CraneBoss | null = null
  private bossHits = 0
  private bossNeeded = 0
  private bossCooldown = 0
  private heronFlyY = 700
  private earthGravity = 1200
  private stairWorldTop = 0
  private worldWidth = 1920
  private galeColumnTop = 0
  private galeColumnHeight = 1200
  private cranePhase: "dive" | "bow" | "done" = "dive"
  private craneDives = 0
  private han: HanFight | null = null
  private hanCourtLeft = 0
  private hanCourtRight = 0
  private stillFight: StillFight | null = null
  private penghou: PenghouFight | null = null
  private penghouSeal: Phaser.GameObjects.Rectangle | null = null
  private oldFace: OldFaceFight | null = null
  private chunkOrigins: number[] = []
  private epilogueStep = 0
  private afterEpilogue: (() => void) | null = null
  /** Guanghan after Han settles: his moon drifts, the gift beat plays, then Mei jumps on. */
  private moonPhase: "none" | "drift" | "cards" | "jump" = "none"
  private lastGround: { x: number; y: number } | null = null
  private stumbled = false
  private epilogueLines: string[] = []
  private finalePhase: "speech" | "spiral" | null = null
  private spiralA = 0
  private spiralR = 0
  private health = 3
  private maxHearts = 3
  private invuln = 0
  private playerState: PlayerState = createPlayerState()
  private weather: WeatherHandle | null = null
  private sparklerAsh: WeatherHandle | null = null
  private lanternGlow: Phaser.GameObjects.Image | null = null
  private lanternGlowAlways = false
  private dewVeil: Phaser.GameObjects.Rectangle | null = null
  private dewFrame: Phaser.GameObjects.Rectangle | null = null
  private buffAuraGfx: Phaser.GameObjects.Graphics | null = null
  private glowKind: string | null = null
  private checkpoint: { x: number; y: number } | null = null
  private won = false
  private lost = false
  private quickRetrying = false
  private camLead = restCameraLead()
  private paused = false
  private invincible = false
  private inDialogue = false
  private coach: ControlCoach | null = null
  private leaving = false
  private movers: MoverState[] = []
  private breaks: BreakField | null = null
  private ride: RideState | null = null
  private exitHintAt = 0
  private waterGrace = 0
  private editorMode: EditorMode | null = null
  private editorCam: { x: number; y: number } | null = null
  private editorSelMode: "pick" | "region" | null = null
  private gravityScale = 1
  private pickups!: Phaser.Physics.Arcade.StaticGroup
  private heartCakeRespawns: PendingPickupRespawn[] = []
  private runCarrots = 0
  private glowTimer = 0
  private dashFx: PhaserDashFx | null = null
  private decorSprites: Phaser.GameObjects.Image[] = []
  private waterRects: Phaser.GameObjects.Rectangle[] = []
  private dust: DustState[] = []
  private drops: DropState[] = []
  private reducedMotion = false
  private poolRipple: Phaser.GameObjects.Ellipse | null = null
  private cartFinishX: number | null = null
  private cartFlagSprite: Phaser.GameObjects.Image | null = null
  private foxResetOnRespawn = false
  private runMs = 0

  constructor() {
    super("Story")
  }

  init(data?: { levelId?: string; stumbled?: boolean; editor?: { mode: EditorMode; scrollX?: number; scrollY?: number; selMode?: "pick" | "region" } }): void {
    this.stumbled = data?.stumbled === true
    this.levelId = data?.levelId ?? "w1_1_soft_paths"
    this.editorMode = /* storyMapEditor hook */ data?.editor && isEditorEnabled() ? data.editor.mode : null
    const scrollX = data?.editor?.scrollX
    const scrollY = data?.editor?.scrollY
    this.editorCam =
      typeof scrollX === "number" && typeof scrollY === "number" ? { x: scrollX, y: scrollY } : null
    this.editorSelMode = data?.editor?.selMode === "region" || data?.editor?.selMode === "pick" ? data.editor.selMode : null
  }

  create(): void {
    const raw = getStoryLevel(this.levelId)
    if (!raw) {
      this.scene.start("WorldMap")
      return
    }
    const def = this.editorMode ? cloneStoryLevel(raw) : raw
    this.level = def
    this.playerState = createPlayerState({
      wallBounce: !!def.wallBounce,
      glide: !!def.glide,
      dashBase: baselineDifficulty().dashCooldown,
    })
    this.won = false
    this.lost = false
    this.quickRetrying = false
    this.paused = false
    this.checkpoint = null
    this.inDialogue = false
    this.foxHu = null
    this.galeWall = null
    this.galeStartX = 0
    this.galeSpeed = 0
    this.galeHoldX = undefined
    this.galeCrawl = 0
    this.galeClock = 0
    this.galeInside = 0
    this.galeMotes = []
    this.moonPools = []
    this.bossSprite = null
    this.crane = null
    this.bossHits = 0
    this.bossNeeded = 0
    this.bossCooldown = 0
    this.heronFlyY = 700
    this.worldWidth = 1920
    this.cranePhase = "dive"
    this.craneDives = 0
    this.han = null
    this.stillFight?.destroy()
    this.stillFight = null
    this.penghou?.destroy()
    this.penghou = null
    this.oldFace?.destroy()
    this.oldFace = null
    this.epilogueStep = 0
    this.leaving = false
    this.movers = []
    this.breaks = null
    this.ride = null
    this.exitHintAt = 0
    this.waterGrace = 0
    this.glowTimer = 0
    this.glowKind = null
    this.heartCakeRespawns = []
    this.runCarrots = 0
    this.buffAuraGfx = null
    this.dewFrame = null
    this.poolRipple = null
    this.cartFinishX = null
    this.cartFlagSprite = null
    this.foxResetOnRespawn = false
    this.runMs = 0
    this.moonPhase = "none"
    this.lastGround = null
    this.afterEpilogue = null
    this.physics.world.isPaused = false
    this.physics.world.timeScale = 1

    this.style = document.createElement("style")
    this.style.textContent = CSS
    document.head.appendChild(this.style)

    const shell = mountDomShell(this, shellHtml(), { keepCanvas: true, rootClass: "bm-story-hud" })
    this.hud = {
      hearts: requireEl(shell.root, "[data-ui=hearts]"),
      carrots: requireEl(shell.root, "[data-ui=carrots]"),
      gravStat: requireEl(shell.root, "[data-ui=gravStat]"),
      objective: requireEl(shell.root, "[data-ui=objective]"),
      levelName: requireEl(shell.root, "[data-ui=levelName]"),
      worldLabel: requireEl(shell.root, "[data-ui=worldLabel]"),
      bossHits: requireEl(shell.root, "[data-ui=bossHits]"),
      overlay: requireEl(shell.root, "[data-ui=overlay]"),
      title: requireEl(shell.root, "[data-ui=title]"),
      message: requireEl(shell.root, "[data-ui=message]"),
      play: requireEl(shell.root, "[data-ui=play]"),
      pausePanel: requireEl(shell.root, "[data-ui=pausePanel]"),
      resume: requireEl(shell.root, "[data-ui=resume]"),
      quit: requireEl(shell.root, "[data-ui=quit]"),
      controlsDock: requireEl(shell.root, "[data-ui=controlsDock]"),
      controlsFloat: requireEl(shell.root, "[data-ui=controlsFloat]"),
      epilogue: requireEl(shell.root, "[data-ui=epilogue]"),
      epilogueBody: requireEl(shell.root, "[data-ui=epilogueBody]"),
      epilogueContinue: requireEl(shell.root, "[data-ui=epilogueContinue]"),
      ledger: requireEl(shell.root, "[data-ui=ledger]"),
      ledgerBody: requireEl(shell.root, "[data-ui=ledgerBody]"),
      ledgerSeeds: requireEl(shell.root, "[data-ui=ledgerSeeds]"),
      ledgerContinue: requireEl(shell.root, "[data-ui=ledgerContinue]"),
      itemTray: bindItemTray(shell.root),
      hanHearts: requireEl(shell.root, "[data-ui=hanHearts]"),
      ticker: bindStoryTicker(shell.root),
    }

    this.hud.levelName.textContent = t(`story.level.${def.id}.name`)
    this.hud.objective.textContent = t(`story.level.${def.id}.objective`)
    this.hud.worldLabel.textContent =
      def.epilogue || def.id.startsWith("moon")
        ? t("story.hud.moon")
        : def.id.startsWith("ch2_")
          ? t(`story.world.${worldIdForLevelId(def.id)}.title`)
          : def.world === 0
            ? t("story.hud.world0")
            : t("story.hud.world", { n: def.world })
    if (this.editorMode) {
      requireEl<HTMLButtonElement>(shell.root, "[data-ui=back]").textContent = t("editor.back")
      this.hud.quit.textContent = t("editor.back")
    }

    requireEl<HTMLButtonElement>(shell.root, "[data-ui=back]").onclick = () => {
      getAudio().playSfx("cancel")
      this.leavePlay()
    }
    const muteBtn = requireEl<HTMLButtonElement>(shell.root, "[data-ui=muteBtn]")
    const syncMute = (): void => {
      const muted = getAudio().isMuted()
      const label = muted ? t("story.hud.unmute") : t("story.hud.mute")
      setPlayIcon(muteBtn, muted ? "muted" : "sound", label)
      muteBtn.setAttribute("aria-pressed", muted ? "true" : "false")
    }
    syncMute()
    muteBtn.onclick = () => {
      const save = getSave()
      const muted = !getAudio().isMuted()
      save.settings.audio.muted = muted
      getAudio().setMuted(muted)
      if (!muted) {
        getAudio().playSfx("confirm")
      }
      syncMute()
      void persistSave()
    }
    requireEl<HTMLButtonElement>(shell.root, "[data-ui=pauseBtn]").onclick = () => this.setPaused(true)
    this.hud.resume.onclick = () => {
      getAudio().playSfx("confirm")
      this.setPaused(false)
    }
    this.hud.quit.onclick = () => {
      getAudio().playSfx("cancel")
      this.leavePlay()
    }
    this.hud.epilogueContinue.onclick = () => {
      getAudio().playSfx("confirm")
      this.advanceEpilogue()
    }
    this.hud.ledgerContinue.onclick = () => {
      getAudio().playSfx("confirm")
      this.won = true
      this.leavePlay()
    }
    const goMap = (event: Event): void => {
      event.preventDefault()
      event.stopPropagation()
      getAudio().playSfx("confirm")
      if (this.won) {
        this.leavePlay()
        return
      }
      if (this.lost) {
        this.retryStation()
        this.hud.overlay.hidden = true
        this.lost = false
      }
    }
    this.hud.play.addEventListener("click", goMap)
    this.hud.play.addEventListener("pointerup", goMap)

    const save = getSave()
    this.reducedMotion = save.settings.accessibility.reducedMotion
    const diff = baselineDifficulty()
    this.maxHearts = diff.hearts
    this.health = this.maxHearts
    this.invincible =
      this.editorMode !== null ? getEditorPlayInvincible() : save.settings.accessibility.invincible
    getInput().setBindings(save.settings.bindings)
    getInput().start()

    const floatIntro = !!def.tutorial && this.editorMode === null
    const learned: CoachAction[] = floatIntro
      ? []
      : ["move", "jump", "dash"]
    this.coach = new ControlCoach(
      this.hud.controlsFloat,
      this.hud.controlsDock,
      save.settings.bindings,
      learned,
      {
        reducedMotion: save.settings.accessibility.reducedMotion,
        floatIntro,
        onLearned: (action) => {
          if (this.editorMode || !floatIntro) {
            return
          }
          const next = getSave()
          if (!next.progress.story.controlHints.includes(action)) {
            next.progress.story.controlHints.push(action)
            void persistSave()
          }
        },
      },
    )

    const assembler = new ChunkAssembler()
    const assembled = assembler.assemble(def.chunks)
    const assembledWidth = assembled.width
    let world = assembled
    if (this.editorMode) {
      world = /* storyMapEditor hook */ applyOverlay(def, world)
    }
    const worldHeight = resolveWorldHeight(def, world.height, this.editorMode ? getOverlay(def.id) : undefined)
    world = { ...world, height: worldHeight }
    const worldTop = 1080 - worldHeight
    this.stairWorldTop = worldTop
    this.galeColumnTop = worldTop
    this.galeColumnHeight = worldHeight
    this.worldWidth = world.width
    this.chunkOrigins = [...world.chunkOrigins]
    ensureStoryTextures(this)

    const look = this.editorMode ? getOverlay(def.id)?.look : undefined
    const env = look?.env ?? def.env ?? storyEnvForLevel(def.world, def.index, def.id)
    getAudio().playMusic(musicIdForEnv(env))
    const palette = { ...getPalette(env) }
    if (look?.sky ?? def.sky) {
      palette.sky = look?.sky ?? def.sky ?? palette.sky
    }
    if (look?.far) {
      palette.far = look.far
    }
    if (look?.fog) {
      palette.fog = look.fog
    }
    if (look?.hour ?? def.hour) {
      palette.hour = (look?.hour ?? def.hour) as PaletteHour
    }
    if (look?.weather ?? def.weather) {
      palette.weather = (look?.weather ?? def.weather) as WeatherPreset
    }
    this.cameras.main.setBounds(0, worldTop, world.width, worldHeight)
    const column = stairAltitude(this.level.id, 1080, worldTop) !== null
    applySky(this, palette, env, column ? { skipFar: true } : undefined)
    if (column) {
      paintStairColumn(this, this.level.id, world.width, worldTop, 1080)
    }
    this.physics.world.setBounds(0, worldTop, world.width, worldHeight + 320, true, true, true, false)
    this.earthGravity = this.physics.world.gravity.y || 1200
    this.playerState.baseGravity = this.earthGravity
    this.gravityScale = (look?.lowGravity ?? def.lowGravity) ? LOW_GRAVITY : 1
    if (look?.lowGravity ?? def.lowGravity) {
      this.physics.world.gravity.y = this.playerState.baseGravity * LOW_GRAVITY
      this.playerState.baseGravity = this.physics.world.gravity.y
    }
    this.syncRunStats()

    const reducedMotion = save.settings.accessibility.reducedMotion
    this.weather = createWeather(this, palette.weather, world.width, reducedMotion)
    this.sparklerAsh =
      env === "lantern" ? createWeather(this, "lanternAsh", world.width, reducedMotion) : null
    const night = lookNightAlpha(palette.hour, look)
    createNightOverlay(this, night)
    this.lanternGlowAlways = look?.lanternGlow ?? env === "lantern"
    this.lanternGlow = createLanternGlow(this)
    this.lanternGlow.setVisible(this.lanternGlowAlways)
    this.lanternGlow.setAlpha(this.lanternGlowAlways ? 0.55 : 1)
    this.dewVeil = this.add.rectangle(960, 540, 1920, 1080, 0x6a88aa, 0.2)
    this.dewVeil.setScrollFactor(0)
    this.dewVeil.setDepth(19)
    this.dewVeil.setVisible(false)
    this.dewFrame = this.add.rectangle(960, 540, 1904, 1064, 0x8ad8f8, 0)
    this.dewFrame.setStrokeStyle(10, 0x8ad8f8, 0.72)
    this.dewFrame.setScrollFactor(0)
    this.dewFrame.setDepth(19.1)
    this.dewFrame.setVisible(false)
    this.buffAuraGfx = this.add.graphics().setDepth(19.2)
    if (look?.fog) {
      this.add
        .rectangle(960, 540, 1920, 1080, hexToNum(palette.fog), 0.16)
        .setScrollFactor(0)
        .setDepth(18)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
    }

    const showHaze =
      !isLunarEnv(env) && (look?.haze === true || (look?.haze !== false && night <= 0))
    if (showHaze) {
      this.add.rectangle(world.width / 2, 200, world.width, 220, 0xeaf3c8, 0.18).setDepth(-2)
      for (let i = 0; i < Math.ceil(world.width / 280); i += 1) {
        const cx = 140 + i * 280
        this.add.ellipse(cx, 130 + (i % 2) * 28, 120, 36, 0xf4f7e8, 0.28).setDepth(-1)
      }
    }

    this.platforms = this.physics.add.staticGroup()
    this.breaks = new BreakField(this, this.reducedMotion)
    if (this.editorMode === "build") {
      this.breaks.pause()
    }
    for (let i = 0; i < world.platforms.length; i += 1) {
      const rect = world.platforms[i]
      if (!rect) {
        continue
      }
      if (rect.kind === "wall" || rect.kind === "ceiling") {
        const hasDecor = (world.decor ?? []).length > 0
        if (this.editorMode !== "build" && (rect.kind === "ceiling" || !hasDecor)) {
          const wallKey = storyWallTexture(rect, env)
          const tiles = Math.max(1, Math.ceil(rect.h / 56))
          for (let n = 0; n < tiles; n += 1) {
            const y = rect.y + 28 + n * 56
            if (y > rect.y + rect.h) {
              break
            }
            this.add
              .image(rect.x + rect.w / 2, Math.min(y, rect.y + rect.h - 18), wallKey)
              .setDisplaySize(rect.w + 14, 58)
              .setDepth(2)
          }
        }
        const block = this.add.rectangle(
          rect.x + rect.w / 2,
          rect.y + rect.h / 2,
          rect.w,
          rect.h,
          hexToNum(palette.ground),
          1,
        )
        block.setVisible(this.editorMode === "build" || rect.kind === "ceiling")
        if (this.editorMode === "build") {
          block.setAlpha(0.45)
        }
        this.physics.add.existing(block, true)
        this.platforms.add(block)
        ;(block.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject()
        block.setData("editKind", "platform")
        block.setData("editIndex", i)
        block.setData("rectKind", rect.kind)
        block.setData("asset", rect.asset ?? "")
        const wallBreak = padBreakSpec(rect.break, { env, kind: rect.kind, h: rect.h })
        if (wallBreak) {
          this.breaks?.register(block, wallBreak)
        }
      } else {
        const block = this.add.tileSprite(
          rect.x + rect.w / 2,
          rect.y + rect.h / 2,
          rect.w,
          rect.h,
          storyPadTexture(rect, env),
        )
        block.setDepth(1)
        if (rect.dim && this.editorMode !== "build") {
          block.setAlpha(def.boss?.kind === "still" ? 0.42 : 0.05)
          block.setData("dim", true)
        }
        const chime = rect.asset === "chime"
        if (chime) {
          // One stretched stone, not a row of small ones.
          block.setTileScale(rect.w / 64, rect.h / 28)
        } else if (rect.asset === "raft") {
          block.setTileScale(1, rect.h / 24)
        }
        this.physics.add.existing(block, true)
        this.platforms.add(block)
        ;(block.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject()
        block.setData("editKind", "platform")
        block.setData("editIndex", i)
        block.setData("rectKind", rect.kind)
        block.setData("asset", rect.asset ?? "")
        const slick = rect.surface === "slick" || rect.asset === "ice"
        block.setData("surface", slick ? "slick" : chime ? "chime" : "default")
        const padBreak = padBreakSpec(rect.break, { env, kind: rect.kind, h: rect.h })
        if (padBreak) {
          this.breaks?.register(block, padBreak)
        }
        if (this.editorMode !== "build" && !chime && rect.asset !== "raft" && rect.asset !== "skin" && rect.asset !== "reed" && rect.asset !== "pin" && rect.asset !== "cliff" && rect.asset !== "blossom" && rect.asset !== "branch" && rect.asset !== "trunk") {
          const cap = this.add
            .rectangle(
              rect.x + rect.w / 2,
              rect.y + 6,
              rect.w,
              12,
              slick ? 0xe8f6ff : hexToNum(readableCap(palette.ground, stairSkyHex(def.id, rect.y, worldTop) ?? palette.sky, night, [palette.far])),
            )
            .setDepth(1.5)
          block.setData("cap", cap)
          if (rect.dim) {
            cap.setAlpha(def.boss?.kind === "still" ? 0.7 : 0.05)
          }
        }
      }
    }

    this.decorSprites = []
    for (let i = 0; i < (world.decor ?? []).length; i += 1) {
      const item = world.decor[i]
      if (!item) {
        continue
      }
      this.decorSprites.push(spawnDecorItem(this, item, i, env))
    }

    const spawnX = def.playerSpawn.x
    const spawnY = def.playerSpawn.y
    this.checkpoint = { x: spawnX, y: spawnY }

    const playerTexture = this.textures.exists("story_player") ? "story_player" : "story_bunny"
    this.player = this.physics.add.sprite(spawnX, spawnY, playerTexture)
    this.player.setDisplaySize(48, 56)
    this.player.setCollideWorldBounds(true)
    this.player.setBounce(0)
    this.player.setMaxVelocity(JUMP.maxVx, JUMP.maxVy)
    this.player.setDepth(5)
    this.player.setData("editKind", "spawn")
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body
    playerBody.setSize(26, 38)
    playerBody.setOffset(7, 8)
    this.dashFx?.destroy()
    this.dashFx = new PhaserDashFx(this, equippedDashDef(), reducedMotion)

    this.physics.add.collider(this.player, this.platforms)

    this.movers = createMovers(this, world.movers, this.player)
    this.movers.forEach((state, index) => {
      state.sprite.setData("editKind", "mover")
      state.sprite.setData("editIndex", index)
      const mover = world.movers[index]
      if (mover?.break) {
        this.breaks?.register(state.sprite, mover.break)
      }
    })

    this.waterRects = createWaterHazards(this, world.hazards, this.player, (water) => {
      this.onWater(water)
    })
    this.dust = createDustHazards(this, world.hazards, this.reducedMotion)
    this.drops = this.editorMode === "build" ? [] : createDrops(this, world.hazards)
    const lunarWater = isLunarEnv(env)
    this.waterRects.forEach((water, index) => {
      if (this.editorMode === "build" && water.getData("kind") !== "water") {
        water.setVisible(true)
      }
      if (lunarWater && water.getData("kind") === "water") {
        // Still moon water: dark with a silver skin, not river blue.
        water.setFillStyle(0x1e3044, 0.78)
        this.add
          .rectangle(water.x, water.y - water.height / 2 + 1.5, water.width, 3, 0xb8cce0, 0.55)
          .setDepth(0.55)
      }
      if (isWestEnv(env) && water.getData("kind") === "water") {
        // West water: still silver-jade under a pale sky line. Not river blue, not moon dark.
        water.setFillStyle(env === "ch3_pool" ? 0x7eb8a8 : 0xa6c8c2, 0.74)
        const surface = water.y - water.height / 2
        this.add.rectangle(water.x, surface + 1.5, water.width, 3, 0xf4f8f2, env === "ch3_pool" ? 0.95 : 0.7).setDepth(0.55)
        if (env === "ch3_pool") {
          // West Pool: a still line, and something pale and old resting under it.
          this.add.rectangle(water.x, surface + 7, water.width * 0.96, 1.5, 0xf4f8f2, 0.35).setDepth(0.55)
          this.add
            .ellipse(water.x, surface + water.height * 0.42, water.width * 0.42, water.height * 0.3, 0xe6efe8, 0.26)
            .setDepth(0.52)
        }
      }
      water.setData("editKind", "hazard")
      water.setData("editIndex", index)
    })

    if (def.ride && def.ride.waypoints.length > 0) {
      const points = def.ride.waypoints.map((point) => assembler.worldPoint(world, point))
      const start = points[0]
      const sprite = this.physics.add.image(start.x, start.y, "story_tiger")
      sprite.setDisplaySize(def.ride.w, def.ride.h)
      sprite.setDepth(4)
      sprite.setImmovable(true)
      sprite.setData("editKind", "ride")
      const rideBody = sprite.body as Phaser.Physics.Arcade.Body
      rideBody.setAllowGravity(false)
      rideBody.setGravity(0, 0)
      rideBody.setSize(sprite.frame.width, sprite.frame.height)
      rideBody.updateFromGameObject()
      // A missed landing can be retried from the bank below.
      rideBody.checkCollision.down = rideBody.checkCollision.left = rideBody.checkCollision.right = false
      this.physics.add.collider(this.player, sprite)
      this.ride = {
        sprite,
        points,
        speed: def.ride.speed,
        bird: this.add.image(0, 0, "story_heron_sweep").setDepth(6).setVisible(false),
        cue: this.add.graphics().setDepth(6),
        clock: 0,
        ahead: 0,
        finished: false,
        pendingLanding: false,
        cleared: false,
        leg: 0,
        mounted: false,
      }
    }

    this.enemies = this.physics.add.group()
    this.projectiles = this.physics.add.group({ allowGravity: false })

    for (let i = 0; i < world.enemies.length; i += 1) {
      const e = world.enemies[i]
      if (!e || e.id === "still") {
        continue
      }
      const sprite = spawnEnemy(this, e.id, e.worldX, e.worldY, this.platforms, this.enemies, {
        pin: this.editorMode === "build",
      })
      sprite.setData("editKind", "enemy")
      sprite.setData("editIndex", i)
      if (e.id === "carp" || e.id === "silver_carp") {
        bindCarpToWater(sprite, world.hazards, this.platforms)
      }
      if (e.id === "heron") {
        bindHeronToWater(sprite, world.hazards)
      }
      if (e.id === "lantern_moth") {
        bindMothToLantern(sprite, world.decor)
      }
      if (e.id === "squirrel") {
        bindSquirrelToTrunk(sprite, this.platforms, world.decor ?? [])
      }
      if (this.editorMode === "build" && (e.id === "carp" || e.id === "silver_carp" || e.id === "heron" || e.id === "lantern_moth")) {
        e.worldX = sprite.x
        e.worldY = sprite.y
        e.y = sprite.y
      }
      if (this.editorMode === "build") {
        freezeEnemyForEditor(sprite)
      }
    }

    this.pickups = this.physics.add.staticGroup()
    const overlay = this.editorMode ? getOverlay(def.id) : undefined
    const shippedPickups = [
      ...(world.items ?? []).map((item) => ({
        id: item.id,
        x: item.x,
        y: item.y,
        worldX: item.worldX,
        worldY: item.worldY,
      })),
      ...world.carrots.map((carrot) => ({
        id: "carrot",
        x: carrot.x,
        y: carrot.y,
        worldX: carrot.worldX,
        worldY: carrot.worldY,
      })),
    ]
    const pickupList = overlay?.pickups ?? shippedPickups
    const keepsakes = new Set(getSave().progress.story.keepsakes ?? [])
    for (let i = 0; i < pickupList.length; i += 1) {
      const item = pickupList[i]
      if (!item) {
        continue
      }
      if (this.editorMode === null && item.id === "osmanthus_seed" && keepsakes.has(this.level.id)) {
        continue
      }
      const look = getItemLook(item.id)
      const sprite = this.add.image(item.worldX, item.worldY, look.texture).setDepth(2)
      this.physics.add.existing(sprite, true)
      this.pickups.add(sprite)
      sprite.setData("editKind", "pickup")
      sprite.setData("editIndex", i)
      sprite.setData("itemId", item.id)
      this.attachPickupGlint(sprite, item.id)
    }
    this.physics.add.overlap(this.player, this.pickups, (_p, obj) => {
      this.collectPickup(obj as Phaser.GameObjects.Image)
    })

    this.moonPools = []
    if (!def.noCheckpoint) {
      const poolDefs = poolsOf(def)
      for (let i = 0; i < poolDefs.length; i += 1) {
        const poolDef = poolDefs[i]
        if (!poolDef) {
          continue
        }
        const at = assembler.worldPoint(world, poolDef)
        const pool = this.add.image(at.x, at.y, "story_pool").setDepth(1)
        pool.setData("editKind", "pool")
        pool.setData("editIndex", i)
        pool.setData("poolLine", def.id === "ch3_ridges_2_sentries" ? t(`story.level.${def.id}.moon`) : poolDef.line ?? "")
        pool.setTint(POOL_DORMANT_TINT)
        this.physics.add.existing(pool, true)
        applyContactBody(pool, POOL_CONTACT)
        this.physics.add.overlap(this.player, pool, (_p, obj) => {
          this.onMoonPool(obj as Phaser.GameObjects.Image)
        })
        this.moonPools.push(pool)
      }
    }

    const exit = assembler.worldPoint(world, def.exit)
    this.exitZone = this.add.image(exit.x, exit.y, "story_exit").setDepth(1)
    this.exitZone.setData("editKind", "exit")
    this.physics.add.existing(this.exitZone, true)
    applyContactBody(this.exitZone, EXIT_CONTACT)
    if (def.boss?.kind === "still" && this.editorMode !== "build") {
      this.setExitEnabled(false)
    }
    if (def.boss?.kind === "old_face" && this.editorMode !== "build") {
      this.setExitEnabled(false)
    }

    this.physics.add.overlap(this.player, this.exitZone, () => {
      if (this.editorMode === "build") {
        return
      }
      if (this.level.boss?.kind === "still") {
        return
      }
      if (!playerInExitHole(this.player, this.exitZone)) {
        return
      }
      void this.onExit()
    })
    this.physics.add.overlap(this.player, this.enemies, (_p, enemy) => {
      if (this.editorMode === "build") {
        return
      }
      const body = enemy as Phaser.Physics.Arcade.Sprite
      if (body.getData("dug") === true) {
        return
      }
      const arch = body.getData("archetype") as string
      if (arch === "heron_boss") {
        this.tryHitHeron()
        return
      }
      if (arch === "still_boss") {
        this.tryHitStill()
        return
      }
      if (arch === "han_boss") {
        this.tryHitHan()
        return
      }
      if (arch === "crane_boss" || arch === "heron_done" || arch === "still_done") {
        return
      }
      if (arch === "foxhu") {
        if (this.playerState.dashTime > 0) {
          this.tipFoxCart(body)
          return
        }
        this.hurt()
        return
      }
      if (arch === "gale") {
        return
      }
      if (arch === "swarm" || body.getData("dashThrough") === true) {
        if (this.playerState.dashTime > 0) {
          return
        }
        this.hurt()
        return
      }
      const field = body.getData("field")
      if (field?.stomped) return
      const pBody = this.player.body as Phaser.Physics.Arcade.Body
      const eBody = body.body as Phaser.Physics.Arcade.Body | null
      if (
        body.getData("safeFromAbove") === true &&
        eBody &&
        pBody.velocity.y > 80 &&
        pBody.bottom <= eBody.center.y + 10
      ) {
        if (field?.kind === "ford_crab") field.stomped = true
        this.player.setVelocityY(-260)
        this.playerState.jumpRise = -1
        return
      }
      if (String(body.getData("id") || "") === "goat") {
        const push = this.player.x >= body.x ? 1 : -1
        this.player.setVelocity(push * 480, -240)
        // The goat throws her, not the button: letting go must not cut it.
        this.playerState.jumpRise = -1
        this.hurt()
        return
      }
      if (String(body.getData("id") || "") === "boar" && Number(body.getData("contactDamage")) >= 2) {
        const push = this.player.x >= body.x ? 1 : -1
        this.player.setVelocity(push * 360, -160)
        this.playerState.jumpRise = -1
        this.hurt({ amount: 2 })
        return
      }
      if (String(body.getData("id") || "") === "heron" && Number(body.getData("contactDamage")) > 0) {
        if (this.playerState.dashTime > 0) {
          return
        }
        const vx = Number(body.getData("sweepVx")) || 0
        const vy = Number(body.getData("sweepVy")) || 400
        const n = Math.hypot(vx, vy) || 1
        this.player.setVelocity((vx / n) * 420, Math.max(220, (vy / n) * 360))
        this.hurt({ amount: 2 })
        return
      }
      const raw = Number(body.getData("contactDamage"))
      const amount = Number.isFinite(raw) ? raw : 1
      if (amount <= 0) {
        return
      }
      this.hurt({ amount })
    })
    this.physics.add.overlap(this.player, this.projectiles, (_p, shot) => {
      ;(shot as Phaser.Physics.Arcade.Image).destroy()
      this.hurt()
    })
    this.physics.add.overlap(this.projectiles, this.platforms, (shot) => {
      const obj = shot as Phaser.GameObjects.GameObject
      if (obj.getData("passPlatforms") === true) {
        return
      }
      obj.destroy()
    })

    if (def.foxHu) {
      this.foxHu = this.physics.add.sprite(def.foxHu.startX, def.foxHu.y, "story_cart")
      this.foxHu.setDisplaySize(88, 48)
      this.foxHu.setData("archetype", "foxhu")
      this.foxHu.setData("speed", def.foxHu.speed)
      this.foxHu.setData("fly", false)
      this.enemies.add(this.foxHu)
      if (this.editorMode === "build") {
        freezeEnemyForEditor(this.foxHu)
      } else {
        constrainCreatureToWorld(this, this.foxHu, this.platforms)
      }
      this.seatCart(this.foxHu)
      const cartBody = this.foxHu.body as Phaser.Physics.Arcade.Body
      cartBody.setAllowGravity(false)
      this.foxHu.setImmovable(true)
      const flagAt = def.cartFlag ?? { x: this.exitZone.x + 120, y: this.exitZone.y }
      this.cartFinishX = flagAt.x
      this.cartFlagSprite = this.add.image(flagAt.x, flagAt.y, "story_flag")
      this.cartFlagSprite.setDepth(2)
      this.cartFlagSprite.setData("editKind", "flag")
    }

    if (def.leftChase?.kind === "gale") {
      this.galeHoldX = def.leftChase.holdX
      this.galeCrawl = def.leftChase.crawl ?? 0
      this.spawnGaleWall(def.leftChase.startX, def.leftChase.speed)
    }

    if (def.boss?.kind === "heron") {
      this.bossNeeded = def.boss.hitsNeeded ?? 3
      const hx = def.boss.x ?? 700
      const hy = def.boss.y ?? 700
      this.heronFlyY = hy
      this.bossSprite = this.physics.add.sprite(hx, hy, "story_heron")
      this.bossSprite.setDisplaySize(64, 72)
      this.bossSprite.setData("archetype", "heron_boss")
      this.bossSprite.setImmovable(true)
      this.bossSprite.setDepth(6)
      const heronBody = this.bossSprite.body as Phaser.Physics.Arcade.Body
      heronBody.setAllowGravity(false)
      heronBody.setGravity(0, 0)
      heronBody.setSize(this.bossSprite.frame.width, this.bossSprite.frame.height)
      heronBody.updateFromGameObject()
      this.enemies.add(this.bossSprite)
      this.hud.bossHits.hidden = false
      this.syncBossHits()
    }

    if (def.boss?.kind === "still") {
      this.bossNeeded = def.boss.hitsNeeded ?? STILL_HEARTS
      this.hud.bossHits.hidden = true
      this.hud.hanHearts.hidden = true
      this.startStillFight()
    }

    if (def.boss?.kind === "crane") {
      this.bossNeeded = def.boss.divesNeeded ?? 3
      this.bossSprite = this.physics.add.sprite(def.boss.x ?? 1400, def.boss.y ?? 400, "story_crane")
      this.bossSprite.setData("archetype", "crane_boss")
      this.bossSprite.setImmovable(true)
      this.enemies.add(this.bossSprite)
      this.crane = new CraneBoss(this, this.bossSprite, world.platforms, this.worldWidth)
      this.hud.bossHits.hidden = false
      this.syncBossHits()
    }

    if (def.boss?.kind === "han") {
      this.bossNeeded = def.boss.hitsNeeded ?? 5
      const bossX = Math.min(Math.max(80, def.boss.x ?? this.worldWidth - 480), this.worldWidth - 80)
      this.hanCourtLeft = Math.max(0, bossX - 960)
      this.hanCourtRight = this.worldWidth
      this.hud.bossHits.hidden = true
      this.hud.hanHearts.hidden = true
      if (this.editorMode === "build") {
        this.startHanFight()
      }
    }

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12)
    this.cameras.main.setDeadzone(90, 60)
    this.cameras.main.setZoom(STORY_ZOOM)
    this.camLead = restCameraLead()
    if (this.editorMode) {
      if (this.editorMode === "build") {
        this.cameras.main.stopFollow()
        this.cameras.main.setZoom(1)
        if (this.editorCam) {
          this.cameras.main.scrollX = this.editorCam.x
          this.cameras.main.scrollY = this.editorCam.y
        } else {
          this.cameras.main.centerOn(spawnX, spawnY)
        }
        const body = this.player.body as Phaser.Physics.Arcade.Body
        body.setAllowGravity(false)
        this.player.setImmovable(true)
        this.player.setVelocity(0, 0)
      }
      mountBuildHud({
        scene: this,
        level: this.level,
        world,
        player: this.player,
        moonPools: this.moonPools,
        exitZone: this.exitZone,
        platforms: this.platforms,
        movers: this.movers,
        enemies: this.enemies,
        pickups: this.pickups,
        decor: this.decorSprites,
        waters: this.waterRects,
        cartFlag: this.cartFlagSprite,
        rideSprite: this.ride?.sprite ?? null,
        bossSprite: this.bossSprite,
        assembledWidth,
        env,
        mode: this.editorMode,
        selMode: this.editorSelMode ?? undefined,
        onInvincibleChange: (on) => {
          this.invincible = on
        },
      })
    }
    attachPlayfieldFrame(
      this,
      () =>
        measureChromeInsets({
          topSelectors: [...STORY_TOP_CHROME, ...EDITOR_TOP_CHROME],
          bottomSelectors: [...EDITOR_BOTTOM_CHROME],
          padTop: 10,
          padBottom: 12,
          side: 20,
        }),
      {
        observeSelectors: [...STORY_TOP_CHROME, ...EDITOR_TOP_CHROME],
        beforeMeasure: () => {
          const bar = document.querySelector(".bm-editor-top") as HTMLElement | null
          if (bar) {
            placeBelowStoryChrome(bar)
          }
        },
      },
    )
    const playHud = requireEl<HTMLElement>(shell.root, "[data-ui=playHud]")
    mountPlayfieldHud(this, playHud)
    mountTouchControls(this, {
      jump: true,
      active: () =>
        this.editorMode !== "build" &&
        !this.paused && !this.won && !this.inDialogue && !this.finalePhase &&
        // Keep pointer capture through a quick fade so a held direction or a lift survives.
        (!this.lost || this.quickRetrying),
      pause: () => this.setPaused(true),
    })
    this.syncHearts()
    this.syncCarrots()
    ;(window as unknown as { __bmStory?: () => Record<string, number | boolean | string> }).__bmStory = () => ({
      x: this.player?.x ?? 0,
      y: this.player?.y ?? 0,
      paused: !!this.physics.world?.isPaused,
      won: this.won,
      lost: this.lost,
      health: this.health,
      hanHearts: this.han?.hearts ?? -1,
      hanX: this.han?.sprite.x ?? -1,
      hanY: this.han?.sprite.y ?? -1,
      hanTex: this.han?.sprite.texture.key ?? "",
      warmth: this.han?.warmth ?? 0,
      cakeX: this.han?.cakePos()?.x ?? -1,
      cakeY: this.han?.cakePos()?.y ?? -1,
      settled: this.han?.settled ? 1 : 0,
      inDialogue: this.inDialogue ? 1 : 0,
      objective: this.hud.objective.textContent ?? "",
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      getAudio().stopMusic()
      if (this.physics?.world) {
        this.physics.world.timeScale = 1
      }
      delete (window as unknown as { __bmStory?: unknown }).__bmStory
      this.cleanupInput()
      this.buffAuraGfx?.destroy()
      this.buffAuraGfx = null
      this.dewFrame = null
      this.heartCakeRespawns = []
      this.dashFx?.destroy()
      this.dashFx = null
      this.han?.destroy()
      this.han = null
      this.stillFight?.destroy()
      this.stillFight = null
      this.penghou?.destroy()
      this.penghou = null
      this.oldFace?.destroy()
      this.oldFace = null
      this.poolRipple?.destroy()
      this.poolRipple = null
      this.style?.remove()
      this.style = null
    })
  }

  private attachPickupGlint(sprite: Phaser.GameObjects.Image, id: string): void {
    if (this.editorMode === "build" || id !== "osmanthus_seed") {
      return
    }
    const halo = this.add
      .circle(sprite.x, sprite.y, 15, 0xffe490, 0.16)
      .setStrokeStyle(1.8, 0xffe490, 0.72)
      .setDepth(1.9)
    let tween: Phaser.Tweens.Tween | null = null
    if (!this.reducedMotion) {
      tween = this.tweens.add({
        targets: halo,
        scaleX: 1.24,
        scaleY: 1.24,
        alpha: 0.35,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      })
    }
    sprite.once(Phaser.GameObjects.Events.DESTROY, () => {
      tween?.stop()
      if (halo.scene) {
        halo.destroy()
      }
    })
  }

  private pulseHudEl(el: HTMLElement): void {
    if (this.reducedMotion) {
      return
    }
    el.classList.remove("bm-hud-pulse")
    void el.offsetWidth
    el.classList.add("bm-hud-pulse")
  }

  private syncCarrots(pulse = false): void {
    this.hud.carrots.textContent = String(this.runCarrots)
    this.hud.carrots.setAttribute("aria-label", `${t("hud.carrots")}: ${this.runCarrots}`)
    if (pulse) {
      this.pulseHudEl(this.hud.carrots)
    }
  }

  private syncGlowVisual(): void {
    if (!this.lanternGlow) {
      return
    }
    if (this.glowTimer > 0 && isGlowKind(this.glowKind)) {
      const spec = GLOW_SPECS[this.glowKind]
      const fade = Math.min(1, this.glowTimer / 0.3)
      const alpha = this.lanternGlowAlways
        ? Math.max(0.55, spec.alpha * fade)
        : spec.alpha * fade
      this.lanternGlow.setVisible(true)
      this.lanternGlow.setTint(spec.tint)
      this.lanternGlow.setAlpha(alpha)
      this.lanternGlow.setScale(1 + (spec.scale - 1) * fade)
      return
    }
    this.glowKind = null
    this.lanternGlow.clearTint()
    this.lanternGlow.setScale(1)
    this.lanternGlow.setVisible(this.lanternGlowAlways)
    this.lanternGlow.setAlpha(this.lanternGlowAlways ? 0.55 : 1)
  }

  private collectPickup(sprite: Phaser.GameObjects.Image): void {
    if (this.editorMode === "build" || !sprite.active) {
      return
    }
    const id = String(sprite.getData("itemId") || "carrot")
    const atX = sprite.x
    const atY = sprite.y
    sprite.destroy()
    getAudio().playSfx(getPickupFeedbackSpec(id).sfx)

    if (id === "mooncake" || id === "heart_cake") {
      const healed = this.health < this.maxHearts
      this.health = Math.min(this.maxHearts, this.health + 1)
      this.syncHearts()
      this.pulseHudEl(this.hud.hearts)
      playPickupFeedback(this, atX, atY, id, {
        label: healed ? t("hud.pickup.heal") : t("hud.pickup.full"),
        reducedMotion: this.reducedMotion,
      })
      const delay = PICKUP_RESPAWN_DELAY_S[id]
      if (delay) {
        this.heartCakeRespawns.push({ id, x: atX, y: atY, remaining: delay })
      }
      return
    }
    if (id === "dew") {
      this.playerState.dewSlow = DEW_DURATION_S
      this.physics.world.timeScale = dewPhysicsTimeScale(this.playerState.dewSlow)
      this.dewVeil?.setVisible(true)
      this.dewFrame?.setVisible(true)
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.buff.dew"),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    if (id === "osmanthus_blossom") {
      this.playerState.glideCharges += 1
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.pickup.glide_charge"),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    if (id === "lantern" || id === "sparkler") {
      this.glowTimer = GLOW_DURATION_S
      this.glowKind = id
      this.syncGlowVisual()
      playPickupFeedback(this, atX, atY, id, {
        label: t(`hud.buff.${id}`),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    // Buff pickups come back so a fall never strands a gap that needs one.
    if (id === "star_grit") {
      this.playerState.jumpBoost = JUMP_BOOST_DURATION_S
      this.heartCakeRespawns.push({
        id,
        x: atX,
        y: atY,
        remaining: PICKUP_RESPAWN_DELAY_S.star_grit ?? 5,
      })
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.buff.star_grit"),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    if (id === "elixir_crumb") {
      this.playerState.slowFall = SLOW_FALL_DURATION_S
      this.heartCakeRespawns.push({
        id,
        x: atX,
        y: atY,
        remaining: PICKUP_RESPAWN_DELAY_S.elixir_crumb ?? 5,
      })
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.buff.elixir_crumb"),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    if (id === "well_silver") {
      this.glowTimer = GLOW_DURATION_S
      this.glowKind = "well_silver"
      this.syncGlowVisual()
      this.revealWellLight(atX, atY, 460)
      this.heartCakeRespawns.push({
        id,
        x: atX,
        y: atY,
        remaining: PICKUP_RESPAWN_DELAY_S.well_silver ?? 5,
      })
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.buff.well_silver"),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    if (id === "glide") {
      this.playerState.glide = true
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.pickup.glide"),
        reducedMotion: this.reducedMotion,
      })
      this.syncItemTray()
      return
    }
    if (id === "osmanthus_seed") {
      if (this.editorMode) {
        playPickupFeedback(this, atX, atY, id, {
          label: t("hud.pickup.seed", { n: 1, total: KEEPSAKE_TOTAL }),
          reducedMotion: this.reducedMotion,
        })
        return
      }
      const save = getSave()
      if (!Array.isArray(save.progress.story.keepsakes)) {
        save.progress.story.keepsakes = []
      }
      const fresh = !save.progress.story.keepsakes.includes(this.level.id)
      if (fresh) {
        save.progress.story.keepsakes.push(this.level.id)
      }
      const n = save.progress.story.keepsakes.length
      playPickupFeedback(this, atX, atY, id, {
        label: t("hud.pickup.seed", { n, total: KEEPSAKE_TOTAL }),
        reducedMotion: this.reducedMotion,
      })
      this.hud.ticker.show(t("story.seed.count", { n, total: KEEPSAKE_TOTAL }))
      if (fresh && n === 1) {
        this.hud.ticker.show(t("story.seed.blossom"))
      }
      if (fresh && n === 8) {
        this.hud.ticker.show(t("story.seed.eight"))
      }
      if (fresh && n === KEEPSAKE_TOTAL) {
        this.hud.ticker.show(t("story.seed.set"))
      }
      void persistSave()
      return
    }
    if (id !== "carrot") {
      return
    }
    this.runCarrots += 1
    this.syncCarrots(true)
    playPickupFeedback(this, atX, atY, "carrot", {
      label: t("hud.pickup.carrot"),
      reducedMotion: this.reducedMotion,
    })
    if (this.editorMode) {
      return
    }
    const save = getSave()
    addPantryCarrots(save, 1)
    void persistSave()
  }

  private spawnRespawnedPickup(spot: { id: string; x: number; y: number }): void {
    const look = getItemLook(spot.id)
    const sprite = this.add.image(spot.x, spot.y, look.texture).setDepth(2)
    this.physics.add.existing(sprite, true)
    this.pickups.add(sprite)
    sprite.setData("itemId", spot.id)
    if (!this.reducedMotion) {
      sprite.setScale(0.4).setAlpha(0.5)
      this.tweens.add({
        targets: sprite,
        scaleX: 1,
        scaleY: 1,
        alpha: 1,
        duration: 240,
        ease: "Back.easeOut",
      })
    }
  }

  private tickHeartCakeRespawns(dt: number): void {
    if (this.heartCakeRespawns.length === 0 || this.editorMode === "build") {
      return
    }
    const { due, pending } = tickPickupRespawnQueue(this.heartCakeRespawns, dt)
    this.heartCakeRespawns = pending
    for (const spot of due) {
      this.spawnRespawnedPickup(spot)
    }
  }

  private flushPickupRespawns(): void {
    if (this.heartCakeRespawns.length === 0) {
      return
    }
    const pending = this.heartCakeRespawns
    this.heartCakeRespawns = []
    for (const spot of pending) {
      this.spawnRespawnedPickup(spot)
    }
  }

  private leavePlay(): void {
    if (this.editorMode) {
      this.leaveToSettings()
      return
    }
    this.leaveToWorldMap()
  }

  private leaveToSettings(): void {
    if (this.leaving) {
      return
    }
    this.leaving = true
    if (this.scene.isActive("DialogueOverlay")) {
      this.scene.stop("DialogueOverlay")
    }
    this.inDialogue = false
    this.paused = false
    if (this.physics.world) {
      this.physics.world.isPaused = false
    }
    getInput().stop()
    this.coach = null
    this.style?.remove()
    this.style = null
    this.scene.start("Settings")
  }

  private leaveToWorldMap(): void {
    if (this.leaving) {
      return
    }
    this.leaving = true
    if (this.scene.isActive("DialogueOverlay")) {
      this.scene.stop("DialogueOverlay")
    }
    this.inDialogue = false
    this.paused = false
    if (this.physics.world) {
      this.physics.world.isPaused = false
    }
    getInput().stop()
    this.coach = null
    this.style?.remove()
    this.style = null
    this.scene.start("WorldMap")
  }

  private cleanupInput = (): void => {
    if (this.physics?.world) {
      this.physics.world.isPaused = false
    }
    getInput().stop()
    this.coach = null
    this.style?.remove()
    this.style = null
  }

  private updateTigerRide(dt: number): void {
    const ride = this.ride
    if (!ride) return
    const { sprite, bird, cue, leg } = ride
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const back = sprite.y - sprite.displayHeight / 2
    ride.mounted = body.touching.down && Math.abs(body.bottom - back) < 4 &&
      Math.abs(body.center.x - sprite.x) < sprite.displayWidth / 2 + body.halfWidth
    const target = ride.points[leg + 1]
    if (!target) return

    // A long jump can reach a bridge too low to jump back from. Point back
    // to the saddle, then return Mei there without losing hearts or passes.
    if (!ride.finished && body.center.x > sprite.x + 200 && !ride.mounted) {
      ride.ahead += dt
      const x = body.center.x - 42
      const y = body.center.y - 42
      cue.clear().lineStyle(7, 0xffe890)
      cue.lineBetween(x + 36, y, x, y).lineBetween(x, y, x + 15, y - 15).lineBetween(x, y, x + 15, y + 15)
      bird.setVisible(false)
      ride.clock = 0
      if (ride.ahead >= 4) this.returnToTiger(ride)
      return
    }
    if (ride.ahead > 0) {
      ride.ahead = 0
      cue.clear()
    }

    // At alternate bends a fishing bird skims the saddle. The tiger waits
    // through early and late hops. Only an airborne pass AND a landing release it.
    if (leg % 2 === 1 && !ride.cleared && !ride.pendingLanding) {
      if (!ride.mounted && ride.clock === 0) return
      const lead = leg === 1 ? 1.65 : 1.25
      const side = leg === 3 ? -1 : 1
      const height = leg === 5 ? 34 : 12
      const before = ride.clock
      ride.clock += dt
      const remaining = lead - ride.clock
      const x = sprite.x
      bird.setVisible(true).setFlipX(side > 0).setPosition(x + side * remaining * 260, back - height)
      cue.clear()
      if (remaining > 0) {
        cue.lineStyle(4, 0xffe890).lineBetween(x, back - height, bird.x, back - height)
        const y = back - height - 44
        cue.lineStyle(8, remaining < 0.35 ? 0xffffff : 0xffce56)
        cue.lineBetween(x - 21, y, x, y - 22).lineBetween(x, y - 22, x + 21, y)
      }
      if (before < lead && remaining <= 0) {
        ride.pendingLanding = Math.abs(body.center.x - x) <= 80 && body.bottom < back - height - 13
      }
      if (remaining < -0.5) {
        ride.clock = 0
        bird.setVisible(false)
      }
      if (!ride.pendingLanding) return
    }
    if (bird.visible) {
      bird.x += (leg === 3 ? 1 : -1) * 260 * dt
      if (Math.abs(bird.x - sprite.x) > 160) bird.setVisible(false)
    }
    if (!ride.mounted) return
    if (ride.pendingLanding) {
      ride.pendingLanding = false
      ride.cleared = true
      // An earned final remount allows a dismount before the dock.
      if (leg === ride.points.length - 2) ride.finished = true
    }
    const dx = target.x - sprite.x
    const dy = target.y - sprite.y
    const portion = Math.min(1, ride.speed * dt / Math.hypot(dx, dy))
    // Arcade syncs the body at the next preUpdate. Syncing it here too
    // doubles the mount's displacement in postUpdate and loses the rider.
    sprite.x += dx * portion
    sprite.y += dy * portion
    this.player.x += dx * portion
    this.player.y += dy * portion
    if (portion === 1) {
      bird.setVisible(false)
      ride.leg++
      ride.clock = 0
      ride.cleared = false
    }
  }

  private returnToTiger(ride: RideState): void {
    // A forced placement cannot finish a hop. Keep any earlier real landing.
    ride.pendingLanding = false
    ride.ahead = 0
    ride.clock = 0
    ride.cue.clear()
    ride.bird.setVisible(false)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.reset(ride.sprite.x, ride.sprite.y - ride.sprite.displayHeight / 2 - this.player.displayHeight / 2)
    Object.assign(this.playerState, restJumpFeel())
    this.playerState.dashTime = 0
    this.cameras.main.fadeIn(200, 16, 20, 34)
  }

  private recallTiger(at: { x: number; y: number }): void {
    const ride = this.ride
    if (!ride) return
    // A pool reached on foot must never advance the ride past a bird.
    ride.ahead = 0
    ride.pendingLanding = false
    ride.finished = false
    const nearest = ride.points.reduce((best, point, i) =>
      Math.abs(point.x - at.x) < Math.abs(ride.points[best]!.x - at.x) ? i : best, 0)
    ride.leg = Math.min(ride.leg, nearest)
    const dock = ride.points[ride.leg]!
    ;(ride.sprite.body as Phaser.Physics.Arcade.Body).reset(dock.x, dock.y)
    ride.mounted = false
    ride.clock = 0
    ride.cleared = false
    ride.cue.clear()
    ride.bird.setVisible(false)
  }

  private syncHearts(): void {
    const empty = Math.max(0, this.maxHearts - this.health)
    this.hud.hearts.textContent = `${"♥ ".repeat(this.health)}${"♡ ".repeat(empty)}`.trim()
  }

  private syncRunStats(): void {
    const pct = Math.round(this.gravityScale * 100)
    this.hud.gravStat.textContent = t("hud.gravity", { n: pct })
  }

  private applyStairGravity(): void {
    const t = stairAltitude(this.level.id, this.player.y, this.stairWorldTop)
    if (t === null) {
      return
    }
    const scale = stairGravityScale(t)
    this.gravityScale = scale
    const g = this.earthGravity * scale
    this.physics.world.gravity.y = g
    this.playerState.baseGravity = g
    const sky = stairSkyHex(this.level.id, this.player.y, this.stairWorldTop)
    if (sky) {
      this.cameras.main.setBackgroundColor(hexToNum(sky))
    }
  }

  private setPaused(value: boolean): void {
    this.paused = value
    if (this.physics.world) {
      this.physics.world.isPaused = value
    }
    this.hud.pausePanel.hidden = !value
    if (value) {
      const goal = this.hud.pausePanel.querySelector<HTMLElement>("[data-ui=pauseGoal]")
      if (goal) {
        goal.textContent = this.hud.objective.textContent ?? ""
      }
      getInput().clearKeys()
    }
  }

  private hurt(opts?: { ignoreDash?: boolean; amount?: number }): void {
    if (this.invuln > 0 || this.invincible || this.won || this.lost) {
      return
    }
    if (!opts?.ignoreDash && this.playerState.dashTime > 0) {
      return
    }
    this.stumbled = true
    this.health -= opts?.amount ?? 1
    if (this.health < 0) {
      this.health = 0
    }
    this.invuln = 1.2
    this.syncHearts()
    this.player.setTint(0xffcccc)
    this.time.delayedCall(200, () => this.player.clearTint())
    getAudio().playSfx("hurt")
    getAudio().playSfx("heart")
    if (this.health <= 0) {
      this.enterDeadState(this.restartCopy("hearts"))
    }
  }

  /**
   * A pestle slam or a rolling wheel bumps Mei clear of its column, then costs a heart.
   * A guest screen only keeps her on her side of the door. No heart.
   */
  private onMoverHit(hit: MoverHit): void {
    const away = this.player.x >= hit.fromX ? 1 : -1
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const clearX = hit.fromX + away * (hit.halfWidth + body.width * 0.5 + 6)
    if (hit.kind === "screen") {
      this.player.x = clearX
      if (body.velocity.y < -40) {
        body.velocity.y = -40
      }
      return
    }
    if (this.invuln > 0 || this.invincible || this.won || this.lost) {
      return
    }
    this.player.x = clearX
    this.player.setVelocityY(hit.kind === "pestle" ? -340 : -260)
    // The bump throws her, not the button: letting go must not cut it.
    this.playerState.jumpRise = -1
    this.hurt({ ignoreDash: true })
  }

  /**
   * Well silver light. Dim ledges it touches come up for good. Reflection ledges it
   * touches show what they are: ripples on still water, not stone.
   */
  private revealWellLight(x: number, y: number, radius: number): void {
    const near = (bx: number, by: number, w: number, h: number): boolean => {
      const nx = Math.max(bx - w / 2, Math.min(x, bx + w / 2))
      const ny = Math.max(by - h / 2, Math.min(y, by + h / 2))
      return Math.hypot(nx - x, ny - y) <= radius
    }
    for (const obj of this.platforms.getChildren()) {
      const pad = obj as Phaser.GameObjects.TileSprite
      if (pad.getData("dim") !== true || pad.getData("lit") === true) {
        continue
      }
      if (!near(pad.x, pad.y, pad.displayWidth, pad.displayHeight)) {
        continue
      }
      pad.setData("lit", true)
      const cap = pad.getData("cap") as Phaser.GameObjects.Rectangle | undefined
      const targets = cap ? [pad, cap] : [pad]
      if (this.reducedMotion) {
        for (const target of targets) {
          target.setAlpha(1)
        }
      } else {
        this.tweens.add({ targets, alpha: 1, duration: 420, ease: "Sine.easeOut" })
        this.silverGlint(pad.x, pad.y - pad.displayHeight / 2)
      }
    }
    for (const sprite of this.decorSprites) {
      if (sprite.getData("reflection") !== true || sprite.getData("lit") === true) {
        continue
      }
      if (!near(sprite.x, sprite.y, sprite.displayWidth, sprite.displayHeight)) {
        continue
      }
      sprite.setData("lit", true)
      sprite.setTint(0xb8d0e8)
      if (this.reducedMotion) {
        sprite.setAlpha(0.3)
      } else {
        this.tweens.add({ targets: sprite, alpha: 0.3, duration: 420 })
        this.tweens.add({ targets: sprite, scaleX: sprite.scaleX * 1.04, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
      }
    }
  }

  private silverGlint(x: number, y: number): void {
    for (let i = 0; i < 5; i += 1) {
      const mote = this.add.circle(x + (i - 2) * 16, y, 2.4, 0xe8f2fc, 0.9).setDepth(2.6)
      this.tweens.add({
        targets: mote,
        y: y - 18 - (i % 2) * 8,
        alpha: 0,
        duration: 520,
        onComplete: () => mote.destroy(),
      })
    }
  }

  /**
   * Chime stones throw Mei up (about 330 px at 0.42 g) and hand back her air jump.
   * Max fall speed caps any stronger launch, so jumping on one gives the same ring.
   */
  private tickChime(): void {
    const stone = feetOnSurface(this.player, this.platforms, "chime") as Phaser.GameObjects.TileSprite | null
    if (!stone) {
      return
    }
    this.player.setVelocityY(-JUMP.chime)
    // The stone throws her, not the button: letting go must not cut it.
    this.playerState.jumpRise = -1
    this.playerState.airJumps = this.playerState.maxAirJumps
    getAudio().playSfx("jump")
    const ring = this.add
      .ellipse(stone.x, stone.y - stone.displayHeight * 0.5, stone.displayWidth * 0.8, 14)
      .setStrokeStyle(2, 0xd8ecf8, 0.9)
      .setDepth(2.6)
    this.tweens.add({
      targets: ring,
      scaleX: this.reducedMotion ? 1.1 : 1.8,
      scaleY: this.reducedMotion ? 1.1 : 2.4,
      alpha: 0,
      duration: 460,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    })
    if (!this.reducedMotion) {
      this.tweens.add({ targets: stone, y: stone.y + 6, duration: 70, yoyo: true, ease: "Sine.easeOut" })
    }
  }

  private restartCopy(kind: "hearts" | "fall" | "water"): string {
    if (this.stillFight) {
      return t(this.stillFight.splitReached ? "story.still.retry" : "story.dead.start")
    }
    if (this.level.noCheckpoint) {
      return t("story.dead.cloud")
    }
    const fromPool =
      !!this.checkpoint &&
      (this.checkpoint.x !== this.level.playerSpawn.x ||
        this.checkpoint.y !== this.level.playerSpawn.y)
    if (kind === "fall") {
      return fromPool ? t("story.dead.fallPool") : t("story.dead.fallStart")
    }
    if (kind === "water") {
      return fromPool ? t("story.dead.waterPool") : t("story.dead.waterStart")
    }
    return fromPool ? t("story.dead.pool") : t("story.dead.start")
  }

  private enterDeadState(message: string): void {
    if (this.editorMode === "build") {
      return
    }
    if (this.editorMode === "play") {
      this.retryStation()
      return
    }
    if (this.lost || this.won) {
      return
    }
    this.lost = true
    this.stumbled = true
    this.player.setVelocity(0, 0)
    if (this.physics.world) {
      this.physics.world.isPaused = true
      this.physics.world.timeScale = 1
    }
    if (retryFlow(this.bossWatch()) === "quick") {
      this.quickRetry()
      return
    }
    this.hud.title.textContent = t("story.dead.title")
    this.hud.message.textContent = message
    this.hud.play.textContent = t("story.dead.retry")
    this.hud.overlay.hidden = false
  }

  /** Where the station's boss stands, or null on a station without one. */
  private bossWatch(): BossWatch | null {
    const kind = this.level.boss?.kind
    if (!kind) {
      return null
    }
    if (kind === "han") {
      return { kind, begun: !!this.han, settled: !!this.han?.settled }
    }
    if (kind === "penghou") {
      return { kind, begun: !!this.penghou, settled: !!this.penghou?.settled }
    }
    if (kind === "old_face") {
      return { kind, begun: !!this.oldFace, settled: !!this.oldFace?.settled }
    }
    if (kind === "crane") {
      return { kind, begun: true, settled: this.cranePhase !== "dive" }
    }
    if (kind === "heron") {
      return { kind, begun: true, settled: this.bossSprite?.getData("archetype") === "heron_done" }
    }
    // Still Silver, the cart and the gale: the whole station is the fight.
    return { kind, begun: true, settled: false }
  }

  /** A slip on the path: fade, and Mei is back at the last Moon Pool. No button. */
  private quickRetry(): void {
    this.quickRetrying = true
    const cam = this.cameras.main
    cam.fadeOut(RETRY_FADE.outMs, 16, 20, 34)
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.quickRetrying = false
      if (!this.lost) {
        return
      }
      // A jump or dash mashed on the way down is not meant for the Moon Pool.
      getInput().forgetMoves()
      if (!this.retryStation()) {
        return
      }
      this.lost = false
      if (this.paused && this.physics.world) {
        this.physics.world.isPaused = true
      }
      cam.centerOn(this.player.x, this.player.y)
      cam.fadeIn(RETRY_FADE.inMs, 16, 20, 34)
    })
  }

  /** Looks a little ahead of Mei, up on a climb and down on a long fall. A boss court stays centred. */
  private tickCamera(dt: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    stepCameraLead(this.camLead, {
      dt,
      vx: body.velocity.x,
      vy: body.velocity.y,
      ahead: !this.reducedMotion && !isCourtFight(this.bossWatch()),
    })
    // Phaser centres the view on Mei minus this offset, and y grows downward: a view that
    // is ahead of her on x and above her on y takes -x and +y.
    this.cameras.main.setFollowOffset(-this.camLead.x, this.camLead.y)
  }

  /** True when Mei is back in place; false when the whole station starts over. */
  private retryStation(): boolean {
    // Han stays settled: a fall on the way to his moon is not a new fight.
    if (this.level.boss?.kind === "han" && this.han?.settled) {
      this.respawn()
      return true
    }
    // Keep collected carrots and use the normal pad/buff reset. The old fight
    // alone owns the milestone, so leaving the scene always loses it.
    if (this.stillFight?.splitReached) {
      this.respawn()
      return true
    }
    if (this.level.boss?.kind === "han" || this.level.boss?.kind === "still") {
      this.scene.restart({
        levelId: this.levelId,
        stumbled: this.stumbled,
        editor: this.editorMode ? { mode: this.editorMode } : undefined,
      })
      return false
    }
    this.respawn()
    return true
  }

  private respawn(): void {
    if (this.physics.world) {
      this.physics.world.isPaused = false
      this.physics.world.timeScale = 1
    }
    const point = this.checkpoint ?? this.level.playerSpawn
    this.player.setPosition(point.x, point.y)
    this.player.setVelocity(0, 0)
    this.recallTiger(point)
    this.health = this.maxHearts
    this.invuln = 1.2
    this.syncHearts()
    this.player.clearTint()
    resetPlayerBuffsOnRespawn(this.playerState)
    Object.assign(this.playerState, restJumpFeel())
    this.camLead = restCameraLead()
    this.cameras.main.setFollowOffset(0, 0)
    this.dewVeil?.setVisible(false)
    this.dewFrame?.setVisible(false)
    this.glowTimer = 0
    this.glowKind = null
    this.syncGlowVisual()
    this.buffAuraGfx?.clear()
    this.flushPickupRespawns()
    this.syncItemTray()
    this.breaks?.restore()
    resetDrops(this.drops)
    this.runMs = 0
    if (this.crane && this.cranePhase === "dive") {
      this.crane.reset()
      this.craneDives = 0
      this.bossCooldown = 0
      this.syncBossHits()
      this.hud.objective.textContent = t(`story.level.${this.level.id}.objective`)
    }
    if (this.level.boss?.kind === "still") {
      this.resetStillFight()
    }
    if (this.level.boss?.kind === "penghou" && this.penghou && !this.penghou.settled) {
      this.penghou.destroy()
      this.penghou = null
      const court = this.penghouCourt()
      if (court) {
        this.sealPenghouCourt(court, false)
      }
      this.syncBossHits()
    }
    if (this.level.boss?.kind === "old_face" && this.oldFace && !this.oldFace.settled) {
      this.oldFace.destroy()
      this.oldFace = null
      this.setExitEnabled(false)
      this.syncBossHits()
    }
    if (this.level.boss?.kind === "han" && this.han && !this.han.settled) {
      this.resetHanFight()
    }
    if (this.galeWall) {
      this.galeWall.x = this.galeStartX
      this.galeClock = 0
      this.galeInside = 0
      this.tickGale(0)
    }
    if (this.foxResetOnRespawn && this.foxHu && this.level.foxHu) {
      this.foxHu.setX(this.level.foxHu.startX)
      this.foxHu.setVelocity(0, 0)
      this.seatCart(this.foxHu)
      this.foxHu.setData("speed", this.level.foxHu.speed)
      this.foxResetOnRespawn = false
    }
  }

  private spawnGaleWall(x: number, speed: number): void {
    this.galeStartX = x
    this.galeSpeed = speed
    this.galeClock = 0
    this.galeMotes = []
    const wall = this.physics.add.sprite(x, this.galeColumnTop + this.galeColumnHeight * 0.5, "story_gale")
    wall.setDisplaySize(220, this.galeColumnHeight)
    wall.setData("archetype", "gale")
    wall.setImmovable(true)
    wall.setDepth(7)
    wall.setAlpha(0.55)
    wall.setCollideWorldBounds(false)
    this.enemies.add(wall)
    const body = wall.body as Phaser.Physics.Arcade.Body
    body.setAllowGravity(false)
    body.setGravity(0, 0)
    body.setVelocity(0, 0)
    body.moves = false
    body.setSize(wall.width, wall.height)
    body.updateFromGameObject()
    this.galeWall = wall
    const kinds = ["cloud", "ice", "snow"] as const
    const keys = {
      cloud: "story_gale_cloud",
      ice: "story_gale_ice",
      snow: "story_gale_snow",
    }
    const count = this.reducedMotion ? 16 : 40
    for (let i = 0; i < count; i += 1) {
      const kind = kinds[i % kinds.length] ?? "cloud"
      const sprite = this.add.image(x, 0, keys[kind])
      sprite.setDepth(8)
      this.galeMotes.push({
        sprite,
        lane: this.galeColumnTop + (i / count) * this.galeColumnHeight,
        phase: Math.random() * Math.PI * 2,
        spin: kind === "ice" ? 1.6 : 0.55 + Math.random() * 0.7,
        reach: kind === "cloud" ? 50 + Math.random() * 40 : 18 + Math.random() * 36,
        kind,
      })
    }
    this.tickGale(0)
  }

  private tickGale(dt: number): void {
    const wall = this.galeWall
    if (!wall) {
      return
    }
    const body = wall.body as Phaser.Physics.Arcade.Body
    body.setAllowGravity(false)
    body.setGravity(0, 0)
    body.setVelocity(0, 0)
    body.moves = false
    wall.x = advanceGale(wall.x, this.galeSpeed, dt, this.galeHoldX, this.galeCrawl)
    wall.y = this.galeColumnTop + this.galeColumnHeight * 0.5
    this.galeClock += dt
    const traveled = Math.max(0, wall.x - this.galeStartX)
    const close = Phaser.Math.Clamp(traveled / Math.max(640, this.worldWidth * 0.55), 0, 1)
    const width = 280 + close * 220
    wall.setDisplaySize(width, this.galeColumnHeight)
    wall.setAlpha(0.55 + close * 0.4)
    body.setSize(wall.width, wall.height)
    body.updateFromGameObject()
    for (const mote of this.galeMotes) {
      const swirl = this.galeClock * mote.spin + mote.phase
      const rad = mote.reach * (0.5 + close * 1.05)
      mote.sprite.x = wall.x - width * 0.12 + Math.cos(swirl) * rad
      mote.sprite.y = Phaser.Math.Wrap(
        mote.lane + Math.sin(swirl * 0.8) * (mote.kind === "cloud" ? 22 : 48),
        this.galeColumnTop,
        1080,
      )
      const base = mote.kind === "cloud" ? 0.85 : mote.kind === "snow" ? 0.95 : 1
      mote.sprite.setAlpha(base * (0.65 + close * 0.35))
      const scale = mote.kind === "ice" ? 1.4 + close * 0.8 : mote.kind === "cloud" ? 1.8 + close * 1.4 : 1.2 + close * 0.6
      mote.sprite.setScale(scale)
    }
  }

  private applyGale(dt: number): void {
    const wall = this.galeWall
    if (!wall || dt <= 0) {
      return
    }
    const radius = Math.max(140, wall.displayWidth * 0.78)
    const dx = this.player.x - wall.x
    const abs = Math.abs(dx)
    if (abs > radius) {
      this.galeInside = Math.max(0, this.galeInside - dt)
      return
    }
    const closeness = 1 - abs / radius
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const spin = this.galeClock * (1.7 + closeness * 3.6)
    const orbit = Math.cos(spin) * radius * (0.22 + (1 - closeness) * 0.42)
    const wantX = wall.x + orbit
    body.velocity.x += (wantX - this.player.x) * (2.2 + closeness * 9) * dt
    const lift = -(140 + closeness * 860)
    const rise = Math.min(1, dt * (3.5 + closeness * 11))
    body.velocity.y += (lift - body.velocity.y) * rise
    this.galeInside += dt * (0.4 + closeness * 1.15)
    if (this.galeInside >= 1.65) {
      this.galeInside = 0
      this.hurt()
    }
  }

  private floorUnderCart(x: number, feet: number): number | null {
    let best: number | null = null
    for (const obj of this.platforms.getChildren()) {
      const go = obj as Phaser.GameObjects.GameObject & {
        getData: (key: string) => unknown
        body?: Phaser.Physics.Arcade.StaticBody | Phaser.Physics.Arcade.Body | null
      }
      const kind = go.getData("rectKind")
      if (kind === "wall" || kind === "ceiling" || go.getData("broken") === true) {
        continue
      }
      const body = go.body
      if (!body || x < body.left || x > body.right) {
        continue
      }
      if (body.top < feet - 24) {
        continue
      }
      if (best === null || body.top < best) {
        best = body.top
      }
    }
    return best
  }

  private seatCart(cart: Phaser.Physics.Arcade.Sprite): void {
    const half = Math.max(16, cart.displayHeight * 0.5)
    const floor = this.floorUnderCart(cart.x, cart.y + half)
    if (floor !== null) {
      cart.setY(floor - half)
    }
    const body = cart.body as Phaser.Physics.Arcade.Body | null
    if (!body) {
      return
    }
    body.setAllowGravity(false)
    body.setVelocityY(0)
    body.updateFromGameObject()
  }

  private onCartFinished(): void {
    if (this.won || this.lost || this.editorMode === "build") {
      return
    }
    if (this.foxHu) {
      this.foxHu.setData("speed", 0)
      this.foxHu.setVelocity(0, 0)
      if (this.cartFinishX !== null) {
        this.foxHu.x = Math.min(this.foxHu.x, this.cartFinishX - 44)
      }
    }
    this.checkpoint = { x: this.level.playerSpawn.x, y: this.level.playerSpawn.y }
    this.foxResetOnRespawn = true
    if (this.editorMode === "play") {
      this.lost = true
      this.player.setVelocity(0, 0)
      this.hud.title.textContent = t("story.dead.title")
      this.hud.message.textContent = t("story.dead.fox")
      this.hud.play.textContent = t("story.dead.retry")
      this.hud.overlay.hidden = false
      return
    }
    this.enterDeadState(t("story.dead.fox"))
  }

  private cartReachedBasket(): boolean {
    if (!this.foxHu || this.cartFinishX === null) {
      return false
    }
    const front = this.foxHu.x + this.foxHu.displayWidth * 0.5
    if (front >= this.cartFinishX - 16) {
      return true
    }
    const body = this.foxHu.body as Phaser.Physics.Arcade.Body
    return body.blocked.right && this.cartFinishX - front < 64
  }

  private onMoonPool(pool: Phaser.GameObjects.Image): void {
    if (this.editorMode === "build") {
      return
    }
    if (this.level.noCheckpoint) {
      return
    }
    if (this.won || this.lost || this.inDialogue) {
      return
    }
    if (pool.getData("awakened") === true) {
      return
    }
    pool.setData("awakened", true)
    this.checkpoint = { x: pool.x, y: pool.y - 40 }
    this.awakenMoonPool(pool)
    const custom = String(pool.getData("poolLine") ?? "").trim()
    const line = custom || t(`story.level.${this.level.id}.moon`)
    this.hud.ticker.show(line, custom ? undefined : `change.pool.${this.level.id}`)
  }

  private awakenMoonPool(pool: Phaser.GameObjects.Image): void {
    this.poolRipple?.destroy()
    this.poolRipple = null
    if (this.reducedMotion) {
      pool.setTint(POOL_AWAKE_TINT)
      pool.setScale(1)
      return
    }
    const from = POOL_DORMANT_TINT
    const to = POOL_AWAKE_TINT
    this.tweens.add({
      targets: pool,
      scaleX: 1.06,
      scaleY: 1.12,
      duration: 260,
      yoyo: true,
      ease: "Sine.easeOut",
    })
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 420,
      onUpdate: (tween) => {
        const u = tween.getValue() ?? 0
        pool.setTint(mixTint(from, to, u))
      },
      onComplete: () => {
        pool.setTint(to)
      },
    })
    const ring = this.add.ellipse(pool.x, pool.y, 74, 30, 0xffffff, 0.4).setDepth(2)
    this.poolRipple = ring
    this.tweens.add({
      targets: ring,
      scaleX: 1.45,
      scaleY: 1.55,
      alpha: 0,
      duration: 520,
      ease: "Sine.easeOut",
      onComplete: () => {
        ring.destroy()
        if (this.poolRipple === ring) {
          this.poolRipple = null
        }
      },
    })
    const glint = this.add.ellipse(pool.x - 12, pool.y - 6, 18, 8, 0xffffff, 0.55).setDepth(3)
    glint.setBlendMode(Phaser.BlendModes.ADD)
    this.tweens.add({
      targets: glint,
      alpha: 0,
      duration: 640,
      onComplete: () => {
        glint.destroy()
      },
    })
  }

  private onWater(water: Phaser.GameObjects.Rectangle): void {
    if (this.won || this.lost) {
      return
    }
    const belowSurface = applyWaterPhysics(this.player, water)
    if (belowSurface) {
      this.waterGrace += 0.016
      if (this.waterGrace > 0.35) {
        this.waterGrace = 0
        this.enterDeadState(this.restartCopy("water"))
      }
    }
  }

  private tipFoxCart(cart: Phaser.Physics.Arcade.Sprite): void {
    if (this.bossCooldown > 0) {
      return
    }
    this.bossCooldown = 0.45
    const slowed = Math.max(40, Number(cart.getData("speed") || 150) * 0.35)
    cart.setData("speed", slowed)
    cart.setVelocityX(slowed * 0.2)
    cart.setTint(0xffd0a0)
    this.time.delayedCall(500, () => {
      cart.clearTint()
      cart.setData("speed", this.level.foxHu?.speed ?? 150)
    })
  }

  private syncBossHits(): void {
    if (!this.level.boss) {
      this.hud.bossHits.hidden = true
      this.hud.hanHearts.hidden = true
      return
    }
    if (this.level.boss.kind === "han") {
      this.hud.bossHits.hidden = true
      if (!this.han || this.han.settled || !this.inHanCourt()) {
        this.hud.hanHearts.hidden = true
        return
      }
      this.hud.hanHearts.hidden = false
      const full = this.han.hearts
      const empty = Math.max(0, this.han.needed - this.han.hearts)
      this.hud.hanHearts.textContent = `${"♥".repeat(full)}${"♡".repeat(empty)}`
      this.hud.hanHearts.setAttribute("aria-label", t("story.boss.han", {
        hearts: this.han.hearts,
        need: this.han.needed,
      }))
      return
    }
    if (this.level.boss.kind === "penghou") {
      this.hud.bossHits.hidden = true
      if (!this.penghou || this.penghou.settled) {
        this.hud.hanHearts.hidden = true
        return
      }
      this.hud.hanHearts.hidden = false
      const open = this.penghou.hearts
      this.hud.hanHearts.textContent = `${"♥".repeat(open)}${"♡".repeat(Math.max(0, this.penghou.needed - open))}`
      this.hud.hanHearts.setAttribute("aria-label", t("story.boss.penghou", { hearts: open, need: this.penghou.needed }))
      return
    }
    if (this.level.boss.kind === "old_face") {
      this.hud.bossHits.hidden = true
      if (!this.oldFace || this.oldFace.settled) {
        this.hud.hanHearts.hidden = true
        return
      }
      this.hud.hanHearts.hidden = false
      const open = this.oldFace.hearts
      // Stamp marks, not a second heart bar: one square per quarter of the stamp still holding.
      this.hud.hanHearts.textContent = `${"■".repeat(open)}${"□".repeat(Math.max(0, this.oldFace.needed - open))}`
      this.hud.hanHearts.classList.add("is-stamp")
      this.hud.hanHearts.setAttribute("aria-label", t("story.boss.old_face", { hearts: open, need: this.oldFace.needed }))
      return
    }
    if (this.level.boss.kind === "still") {
      this.hud.bossHits.hidden = true
      if (!this.stillFight) {
        this.hud.hanHearts.hidden = true
        return
      }
      this.hud.hanHearts.hidden = false
      const full = this.stillFight.hearts
      const empty = Math.max(0, this.stillFight.needed - this.stillFight.hearts)
      this.hud.hanHearts.textContent = `${"♥".repeat(full)}${"♡".repeat(empty)}`
      this.hud.hanHearts.setAttribute("aria-label", t("story.boss.still", {
        hearts: this.stillFight.hearts,
        need: this.stillFight.needed,
      }))
      return
    }
    if (this.level.boss.kind === "gale") {
      this.hud.bossHits.hidden = true
      this.hud.hanHearts.hidden = true
      return
    }
    this.hud.hanHearts.hidden = true
    this.hud.bossHits.hidden = false
    if (this.level.boss.kind === "heron") {
      this.hud.bossHits.textContent = t("story.boss.heron", {
        hits: this.bossHits,
        need: this.bossNeeded,
      })
      return
    }
    if (this.level.boss.kind === "crane") {
      this.hud.bossHits.textContent =
        this.cranePhase === "bow" || this.cranePhase === "done"
          ? t("story.boss.craneBow")
          : t("story.boss.dives", { hits: this.craneDives, need: this.bossNeeded })
      return
    }
  }

  private tryHitHeron(): void {
    if (!this.bossSprite || this.won) {
      return
    }
    if (this.bossSprite.getData("archetype") === "heron_done") {
      return
    }
    if (this.playerState.dashTime <= 0) {
      if (this.bossCooldown <= 0) {
        this.bossCooldown = 0.85
        this.hurt()
      }
      return
    }
    if (this.bossCooldown > 0) {
      return
    }
    this.bossHits += 1
    this.bossCooldown = 0.55
    this.bossSprite.setTint(0xffffff)
    this.time.delayedCall(120, () => this.bossSprite?.clearTint())
    this.syncBossHits()
    if (this.bossHits >= this.bossNeeded) {
      this.bossSprite.setAlpha(0.45)
      this.bossSprite.setData("archetype", "heron_done")
      this.bossSprite.setVelocity(0, 0)
      this.hud.objective.textContent = t("story.exit.open")
    }
  }

  private tryHitStill(): void {
    if (!this.stillFight || this.won) {
      return
    }
    const result = this.stillFight.tryDashHit(this.playerState.dashTime)
    if (result === "hurt") {
      this.hurt({ ignoreDash: true })
      return
    }
    if (result === "hit") {
      this.syncBossHits()
    }
  }

  private tryHitHan(): void {
    if (!this.han || this.won) {
      return
    }
    const result = this.han.tryDashHit(this.playerState.dashTime)
    if (result === "hurt") {
      this.hurt({ ignoreDash: true })
      return
    }
    if (result === "hit") {
      this.syncBossHits()
    }
  }

  private syncItemTray(): void {
    const buffs: TrayBuff[] = []
    if (this.han && this.han.warmth > 0) {
      buffs.push({ id: "mooncake", name: t("hud.buff.warmth"), remaining: this.han.warmth, duration: HAN_WARMTH })
    }
    if (this.stillFight && this.stillFight.warmth > 0) {
      buffs.push({ id: "mooncake", name: t("hud.buff.warmth"), remaining: this.stillFight.warmth, duration: STILL_WARMTH })
    }
    if (this.playerState.jumpBoost > 0) {
      buffs.push({
        id: "star_grit",
        name: t("hud.buff.star_grit"),
        remaining: this.playerState.jumpBoost,
        duration: JUMP_BOOST_DURATION_S,
      })
    }
    if (this.playerState.slowFall > 0) {
      buffs.push({
        id: "elixir_crumb",
        name: t("hud.buff.elixir_crumb"),
        remaining: this.playerState.slowFall,
        duration: SLOW_FALL_DURATION_S,
      })
    }
    if (this.playerState.dewSlow > 0) {
      buffs.push({
        id: "dew",
        name: t("hud.buff.dew"),
        remaining: this.playerState.dewSlow,
        duration: DEW_DURATION_S,
      })
    }
    if (this.glowTimer > 0 && isGlowKind(this.glowKind)) {
      buffs.push({
        id: this.glowKind,
        name: t(`hud.buff.${this.glowKind}`),
        remaining: this.glowTimer,
        duration: GLOW_DURATION_S,
      })
    }
    if (this.playerState.glideCharges > 0) {
      buffs.push({
        id: "osmanthus_blossom",
        remaining: this.playerState.glideCharges,
        duration: this.playerState.glideCharges,
        label: blossomTrayLabel(this.playerState.glideCharges, this.playerState.glide, t),
      })
    }
    if (this.playerState.glide) {
      buffs.push({ id: "glide", remaining: 1, duration: 1, label: t("hud.glide.on") })
    }
    renderItemTray(this.hud.itemTray, buffs)
  }

  private inHanCourt(): boolean {
    const x = this.editorMode === "build"
      ? this.cameras.main.scrollX + this.cameras.main.width * 0.5
      : this.player.x
    return x >= this.hanCourtLeft && x <= this.hanCourtRight
  }

  private tickHanCourt(): void {
    if (this.level.boss?.kind !== "han" || this.editorMode === "build") {
      return
    }
    const inCourt = this.inHanCourt()
    if (inCourt && !this.han) {
      this.startHanFight()
      return
    }
    if (!inCourt && this.han && !this.han.settled) {
      this.resetHanFight()
    }
  }

  private startStillFight(resumeSplit = false): void {
    const boss = this.level.boss
    if (!boss || boss.kind !== "still" || this.stillFight) {
      return
    }
    const overlay = this.editorMode ? getOverlay(this.level.id) : undefined
    if (overlay?.boss) {
      boss.x = overlay.boss.x
      boss.y = overlay.boss.y
    }
    const sx = typeof boss.x === "number" ? boss.x : 980
    const sy = typeof boss.y === "number" ? boss.y : 780
    const pool = this.stillPoolCenter()
    const cakeSpots = this.stillCakeSpots()
    const shoreRail = this.stillShoreRail(sx, sy)
    this.invuln = 0
    this.stillFight = new StillFight(this, sx, sy, this.player, this.worldWidth, {
      reducedMotion: this.reducedMotion,
      speak: this.editorMode === "build"
        ? undefined
        : (line) => {
          this.hud.ticker.show(t(`story.still.line.${line}`), `still.${line}`)
        },
      platforms: this.platforms,
      clipExtras: this.movers.map((row) => row.sprite),
      poolCenterX: pool.x,
      poolCenterY: pool.y,
      shoreRail,
      cakeSpots,
      resumeSplit,
      onLightShore: () => this.revealWellLight(pool.x, pool.y, 300),
      frozen: this.editorMode === "build",
      onStreamHurt: () => {
        this.hurt()
      },
      onTsunamiPush: (dir) => {
        this.player.setVelocity(dir * 520, -80)
        this.playerState.jumpRise = -1
        if (this.bossCooldown <= 0) {
          this.bossCooldown = 0.4
          this.hurt()
        }
      },
      onPortalReady: () => {
        this.hud.objective.textContent = t("story.exit.portal")
        this.syncBossHits()
        getAudio().playMusic("moon")
      },
      onEatCake: (cx, cy) => {
        playPickupFeedback(this, cx, cy, "boss_mooncake", {
          label: t("hud.buff.warmth"),
          reducedMotion: this.reducedMotion,
        })
        this.syncItemTray()
      },
    })
    const primary = this.stillFight.primarySprite
    if (primary) {
      this.enemies.add(primary)
      this.bossSprite = primary
    }
    this.hud.bossHits.hidden = true
    this.syncBossHits()
    if (this.editorMode !== "build") {
      getAudio().playMusic("boss")
    }
  }

  private stillShoreRail(hintX: number, hintY: number): { left: number; right: number; standY: number } {
    type Seg = { left: number; right: number; top: number; w: number }
    const segs: Seg[] = []
    for (const child of this.platforms.getChildren()) {
      const body = (child as Phaser.GameObjects.GameObject).body as Phaser.Physics.Arcade.StaticBody | undefined
      if (!body || body.width < 200) {
        continue
      }
      segs.push({
        left: body.x,
        right: body.x + body.width,
        top: body.y,
        w: body.width,
      })
    }
    if (segs.length === 0) {
      return {
        left: Math.max(80, hintX - 420),
        right: Math.min(this.worldWidth - 80, hintX + 420),
        standY: hintY,
      }
    }
    segs.sort((a, b) => a.top - b.top || b.w - a.w)
    const bandTop = segs[0].top
    const band = segs.filter((seg) => Math.abs(seg.top - bandTop) <= 28)
    band.sort((a, b) => a.left - b.left)
    let left = band[0].left
    let right = band[0].right
    for (const seg of band.slice(1)) {
      if (seg.left <= right + 48) {
        left = Math.min(left, seg.left)
        right = Math.max(right, seg.right)
      }
    }
    return {
      left,
      right,
      standY: bandTop - 60,
    }
  }

  private stillCakeSpots(): { x: number; y: number }[] {
    const pads: { x: number; y: number; w: number; top: number }[] = []
    let groundTop = 0
    for (const child of this.platforms.getChildren()) {
      const body = (child as Phaser.GameObjects.GameObject).body as Phaser.Physics.Arcade.StaticBody | undefined
      if (!body) {
        continue
      }
      if (body.width >= 280) {
        groundTop = Math.max(groundTop, body.y)
      }
    }
    for (const child of this.platforms.getChildren()) {
      const body = (child as Phaser.GameObjects.GameObject).body as Phaser.Physics.Arcade.StaticBody | undefined
      if (!body) {
        continue
      }
      if (body.width < 48 || body.width > 220 || body.height > 36) {
        continue
      }
      if (groundTop > 0 && body.y > groundTop - 160) {
        continue
      }
      pads.push({
        x: body.x + body.width * 0.5,
        y: body.y - 18,
        w: body.width,
        top: body.y,
      })
    }
    pads.sort((a, b) => a.top - b.top || a.x - b.x)
    if (pads.length === 0) {
      return [
        { x: 200, y: 622 },
        { x: 1680, y: 622 },
      ]
    }
    const highTop = pads[0].top
    const high = pads.filter((pad) => pad.top <= highTop + 48).sort((a, b) => a.x - b.x)
    if (high.length >= 2) {
      return [
        { x: high[0].x, y: high[0].y },
        { x: high[high.length - 1].x, y: high[high.length - 1].y },
      ]
    }
    if (pads.length >= 2) {
      const byX = [...pads].sort((a, b) => a.x - b.x)
      return [
        { x: byX[0].x, y: byX[0].y },
        { x: byX[byX.length - 1].x, y: byX[byX.length - 1].y },
      ]
    }
    return [
      { x: 200, y: 622 },
      { x: 1680, y: 622 },
    ]
  }

  private stillPoolCenter(): { x: number; y: number } {
    const poolDef = poolsOf(this.level)[0]
    if (poolDef) {
      const origin = this.chunkOrigins[poolDef.chunk] ?? poolDef.chunk * 960
      return { x: origin + poolDef.x, y: poolDef.y }
    }
    if (this.moonPools[0]) {
      return { x: this.moonPools[0].x, y: this.moonPools[0].y }
    }
    const water = this.waterRects[0]
    if (water) {
      return { x: water.x, y: water.y }
    }
    return { x: this.worldWidth * 0.45, y: 900 }
  }

  private startHanFight(): void {
    const boss = this.level.boss
    if (!boss || this.han) {
      return
    }
    this.han = new HanFight(
      this,
      boss.x ?? this.hanCourtLeft + 660,
      boss.y ?? 380,
      this.player,
      this.projectiles,
      this.worldWidth,
      {
        reducedMotion: this.reducedMotion,
        speak: this.editorMode === "build"
          ? undefined
          : (line) => {
            this.hud.ticker.show(t(`story.han.line.${line}`), `han.${line}`)
          },
        platforms: this.platforms,
        clipExtras: this.movers.map((row) => row.sprite),
        courtLeft: this.hanCourtLeft,
        courtRight: this.hanCourtRight,
        onBeamHurt: (info) => {
          this.breaks?.hurtRay(info.ox, info.oy, info.ux, info.uy, info.len, info.dt, "beam")
        },
        onEatCake: (cx, cy) => {
          playPickupFeedback(this, cx, cy, "boss_mooncake", {
            label: t("hud.buff.warmth"),
            reducedMotion: this.reducedMotion,
          })
          this.syncItemTray()
        },
      },
    )
    this.enemies.add(this.han.sprite)
    this.hud.bossHits.hidden = true
    this.syncBossHits()
    if (this.editorMode !== "build") {
      getAudio().playMusic("boss")
    }
  }

  private resetHanFight(): void {
    if (!this.han || this.han.settled) {
      return
    }
    this.han.destroy()
    this.han = null
    this.hud.hanHearts.hidden = true
    this.syncBossHits()
    getAudio().playMusic("moon")
  }

  /** Heartwood room rect in world space, from the level's boss court. */
  private penghouCourt(): PenghouCourt | null {
    const court = this.level.boss?.court
    if (!court) {
      return null
    }
    const origin = this.chunkOrigins[court.chunk] ?? court.chunk * 960
    return { left: origin + court.x, right: origin + court.x + court.w, top: court.y, bottom: court.y + court.h }
  }

  /**
   * Bark cuts in the room floor stay shut while the spirit is awake. An unseen strip
   * over the shut cut keeps the spirit (which only meets platforms) on the floor too.
   */
  private sealPenghouCourt(court: PenghouCourt, held: boolean): void {
    let left = Number.POSITIVE_INFINITY
    let right = Number.NEGATIVE_INFINITY
    let top = 0
    for (const mover of this.movers) {
      if (mover.kind !== "bark") {
        continue
      }
      if (mover.baseX >= court.left && mover.baseX <= court.right && Math.abs(mover.baseY - court.bottom) < 80) {
        mover.held = held
        const half = mover.sprite.displayWidth * 0.5
        left = Math.min(left, mover.baseX - half)
        right = Math.max(right, mover.baseX + half)
        top = mover.baseY - mover.sprite.displayHeight * 0.5
      }
    }
    if (!held) {
      if (this.penghouSeal) {
        this.platforms.remove(this.penghouSeal, true, true)
        this.penghouSeal = null
      }
      return
    }
    if (this.penghouSeal || !Number.isFinite(left)) {
      return
    }
    const seal = this.add.rectangle((left + right) / 2, top + 12, right - left, 24, 0x000000, 0)
    this.physics.add.existing(seal, true)
    this.platforms.add(seal)
    this.penghouSeal = seal
  }

  private setExitEnabled(on: boolean): void {
    if (!this.exitZone) {
      return
    }
    this.exitZone.setVisible(on)
    this.exitZone.setActive(on)
    const exitBody = this.exitZone.body as Phaser.Physics.Arcade.StaticBody | null
    if (exitBody) {
      exitBody.enable = on
    }
  }

  private tickOldFace(dt: number): void {
    const boss = this.level.boss
    const court = this.penghouCourt()
    if (!boss || !court || this.editorMode === "build") {
      return
    }
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const inCourt = this.player.x >= court.left
    if (!this.oldFace && inCourt) {
      const lips = (boss.cuts ?? []).map((cut) => ({
        x: (this.chunkOrigins[cut.chunk] ?? cut.chunk * 960) + cut.x,
        y: cut.y,
      }))
      const origin = this.chunkOrigins[0] ?? 0
      this.oldFace = new OldFaceFight(this, origin + (boss.x ?? 990), boss.y ?? 820, this.player, {
        lips,
        platforms: this.platforms,
        speak: (line) => this.hud.ticker.show(t(`story.old_face.line.${line}`), `old_face.${line}`),
      })
      this.syncBossHits()
      return
    }
    if (!this.oldFace) {
      return
    }
    const backOnTerrace = body.blocked.down && this.player.x < court.left
    if (backOnTerrace && !this.oldFace.settled) {
      this.oldFace.destroy()
      this.oldFace = null
      this.setExitEnabled(false)
      this.syncBossHits()
      return
    }
    this.oldFace.update(dt)
    if (this.oldFace.takeLanding()) {
      this.beginSealFinale()
    }
    if (this.oldFace.takeHurt(this.playerState.dashTime)) {
      this.hurt()
    }
    this.syncBossHits()
  }

  private tickPenghou(dt: number): void {
    const boss = this.level.boss
    const court = this.penghouCourt()
    if (!boss || !court || this.editorMode === "build") {
      return
    }
    const inCourt =
      this.player.x >= court.left && this.player.x <= court.right && this.player.y >= court.top && this.player.y <= court.bottom
    if (!this.penghou && inCourt) {
      const cuts = (boss.cuts ?? []).map((cut) => ({
        x: (this.chunkOrigins[cut.chunk] ?? cut.chunk * 960) + cut.x,
        y: cut.y,
      }))
      const origin = this.chunkOrigins[0] ?? 0
      this.sealPenghouCourt(court, true)
      this.penghou = new PenghouFight(this, origin + (boss.x ?? 960), boss.y ?? court.bottom - 60, this.player, {
        reducedMotion: this.reducedMotion,
        platforms: this.platforms,
        court,
        cuts,
        speak: (line) => this.hud.ticker.show(t(`story.penghou.line.${line}`), `penghou.${line}`),
      })
      this.syncBossHits()
      return
    }
    if (!this.penghou) {
      return
    }
    if (!inCourt && !this.penghou.settled) {
      this.penghou.destroy()
      this.penghou = null
      this.sealPenghouCourt(court, false)
      this.syncBossHits()
      return
    }
    this.penghou.update(dt)
    if (this.penghou.settled) {
      this.sealPenghouCourt(court, false)
    }
    if (this.penghou.takeHurt(this.playerState.dashTime)) {
      this.hurt()
    }
    this.syncBossHits()
  }

  private resetStillFight(): void {
    if (!this.stillFight || this.stillFight.portalReady) {
      return
    }
    const resumeSplit = this.stillFight.splitReached
    this.bossCooldown = 0
    this.playerState.dashTime = 0
    this.playerState.dashCooldown = 0
    this.stillFight.destroy()
    this.stillFight = null
    this.bossSprite = null
    this.hud.hanHearts.hidden = true
    this.startStillFight(resumeSplit)
    this.syncBossHits()
  }

  private updateBoss(dt: number): void {
    this.bossCooldown = Math.max(0, this.bossCooldown - dt)
    if (this.level.boss?.kind === "penghou") {
      this.tickPenghou(dt)
      return
    }
    if (this.level.boss?.kind === "old_face") {
      this.tickOldFace(dt)
      return
    }
    if (this.stillFight && this.level.boss?.kind === "still") {
      this.stillFight.update(dt)
      if (this.playerState.dashTime > 0) {
        this.tryHitStill()
      }
      if (this.stillFight.takeContactHurt(this.playerState.dashTime)) {
        this.hurt({ ignoreDash: true })
      }
      if (this.stillFight.tryTouchPortal()) {
        void this.onExit()
        return
      }
      this.syncBossHits()
      return
    }
    if (this.han && this.level.boss?.kind === "han") {
      const wasSettled = this.han.settled
      this.han.update(dt)
      if (this.han.takeBeamHit()) {
        this.hurt({ amount: 2 })
      }
      if (!wasSettled && this.han.settled) {
        this.hud.objective.textContent = t("story.han.moonObjective")
        getAudio().playMusic("moon")
        this.syncBossHits()
      }
      if (
        this.playerState.dashTime > 0 &&
        Math.abs(this.player.x - this.han.sprite.x) < 110 &&
        Math.abs(this.player.y - this.han.sprite.y) < 150
      ) {
        this.tryHitHan()
      }
      return
    }
    if (!this.bossSprite || !this.level.boss) {
      return
    }
    if (this.level.boss.kind === "heron") {
      const body = this.bossSprite.body as Phaser.Physics.Arcade.Body
      body.setAllowGravity(false)
      body.setGravity(0, 0)
      if (this.bossSprite.getData("archetype") === "heron_done") {
        this.bossSprite.setVelocity(0, 0)
        return
      }
      const bob = Math.sin(this.time.now / 380) * 36
      const targetY = this.heronFlyY + bob
      const dx = this.player.x - this.bossSprite.x
      const dy = targetY - this.bossSprite.y
      const chaseX = Math.abs(dx) > 20 ? Math.sign(dx) * 140 : 0
      const chaseY = Math.abs(dy) > 8 ? Math.sign(dy) * 55 : 0
      this.bossSprite.setVelocity(chaseX, chaseY)
      this.bossSprite.x = Phaser.Math.Clamp(this.bossSprite.x, 80, this.worldWidth - 80)
      this.bossSprite.y = Phaser.Math.Clamp(this.bossSprite.y, 520, 920)
      body.updateFromGameObject()
      if (
        this.playerState.dashTime > 0 &&
        this.bossCooldown <= 0 &&
        Math.abs(this.player.x - this.bossSprite.x) < 90 &&
        Math.abs(this.player.y - this.bossSprite.y) < 100
      ) {
        this.tryHitHeron()
      }
      return
    }
    if (this.level.boss.kind === "still") {
      return
    }
    if (this.level.boss.kind !== "crane") {
      return
    }
    if (!this.crane || this.cranePhase !== "dive") return
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (!this.crane.update(dt, body, this.craneDives, () => this.hurt())) return
    this.craneDives++
    this.syncBossHits()
    if (this.craneDives < this.bossNeeded) return
    this.bossSprite.setPosition(this.worldWidth - 200, 540)
    this.cranePhase = "bow"
    this.bossSprite.setTint(0xfff0d0)
    this.syncBossHits()
    this.inDialogue = true
    this.physics.world.isPaused = true
    this.scene.launch("DialogueOverlay", {
      lines: [t("story.crane.line0"), t("story.crane.line1")],
      onDone: () => {
        this.inDialogue = false
        if (!this.paused && !this.won && !this.lost) {
          this.physics.world.isPaused = false
        }
      },
    })
    playVoiceQueue(["crane.bow.0", "crane.bow.1"])
  }

  private beginSealFinale(): void {
    if (this.finalePhase || this.won) {
      return
    }
    this.finalePhase = "speech"
    this.player.setVelocity(0, 0)
    this.hud.ticker.show(t("story.seal.line.0"))
    this.hud.ticker.show(t("story.seal.line.1"))
    this.time.delayedCall(this.reducedMotion ? 1800 : 8800, () => {
      if (this.finalePhase === "speech") {
        this.finalePhase = "spiral"
        this.spiralA = 0
        const seal = this.oldFace?.sealImage
        if (!seal) {
          this.showLedger()
          return
        }
        this.spiralR = Math.max(48, Phaser.Math.Distance.Between(this.player.x, this.player.y, seal.x, seal.y) * 0.5)
        if (this.reducedMotion) {
          this.showLedger()
        }
      }
    })
  }

  private tickSealSpiral(dt: number): void {
    const seal = this.oldFace?.sealImage
    if (!seal) {
      this.showLedger()
      return
    }
    this.spiralA += dt * 7
    this.spiralR = Math.max(0, this.spiralR - dt * 70)
    const mx = (this.player.x + seal.x) / 2
    const my = (this.player.y + seal.y) / 2
    this.player.setVelocity(0, 0)
    this.player.setPosition(mx + Math.cos(this.spiralA) * this.spiralR, my + Math.sin(this.spiralA) * this.spiralR)
    seal.setPosition(mx + Math.cos(this.spiralA + Math.PI) * this.spiralR, my + Math.sin(this.spiralA + Math.PI) * this.spiralR)
    this.player.setAngle(this.spiralA * 80)
    seal.setAngle(-this.spiralA * 80)
    const shrink = Phaser.Math.Clamp(this.spiralR / 80, 0.2, 1)
    this.player.setScale(shrink)
    seal.setScale(shrink)
    if (this.spiralR <= 1) {
      this.showLedger()
    }
  }

  private async awardPerfectHearts(): Promise<void> {
    if (earnsPerfectHearts({ world: this.level.world, stumbled: this.stumbled, invincible: this.invincible })) {
      await awardAchievement(getSave(), "PERFECT_HEARTS")
    }
  }

  private showLedger(): void {
    if (this.won) {
      return
    }
    this.won = true
    this.finalePhase = null
    this.player.setVelocity(0, 0)
    this.physics.world.isPaused = true
    this.physics.world.timeScale = 1
    this.dewVeil?.setVisible(false)
    this.dewFrame?.setVisible(false)
    this.buffAuraGfx?.clear()
    const runMs = this.runMs
    if (!this.editorMode) {
      try {
        const save = getSave()
        if (!save.progress.story.cleared.includes(this.level.id)) {
          save.progress.story.cleared.push(this.level.id)
        }
        recordStoryAttempt(save, this.level.id, runMs)
        recordStoryCarrots(save, this.level.id, this.runCarrots)
        void shareRun(save, { kind: "story", station: this.level.id, ms: Math.round(runMs) })
        void this.awardPerfectHearts().then(() => persistSave())
      } catch {
        // The ledger still opens if the save fails.
      }
    }
    const save = getSave()
    const rows = storyTimeRows(save)
    const seeds = save.progress.story.keepsakes ?? []
    const seedNames = seeds
      .map((id) => getStation(id)?.title ?? id)
      .join(", ")
    this.hud.ledgerSeeds.textContent = t("story.ledger.seeds", {
      n: seeds.length,
      total: KEEPSAKE_TOTAL,
      names: seedNames || t("story.ledger.none"),
    })
    const blocks: string[] = []
    for (const chapter of rows.chapters) {
      if (chapter.stations.length === 0) {
        continue
      }
      const rowsHtml: string[] = [
        `<div class="bm-ledger-chapter">${t(`story.chapter.${chapter.id}.title`)}</div>`,
      ]
      for (const station of chapter.stations) {
        const best = station.id === this.level.id && station.best === null ? runMs : station.best
        const time = best === null ? t("story.ledger.none") : formatStoryTime(best)
        rowsHtml.push(
          `<div class="bm-ledger-row"><span>${station.title}</span><span class="bm-ledger-time">${time}</span></div>`,
        )
      }
      if (chapter.sum !== null) {
        rowsHtml.push(
          `<div class="bm-ledger-row"><span>${t("story.ledger.sum")}</span><span class="bm-ledger-time">${formatStoryTime(chapter.sum)}</span></div>`,
        )
      }
      blocks.push(`<div class="bm-ledger-col">${rowsHtml.join("")}</div>`)
    }
    this.hud.ledgerBody.innerHTML = blocks.join("")
    this.hud.ledgerBody.classList.add("bm-ledger-body")
    this.hud.ledgerContinue.textContent = this.editorMode ? t("editor.back") : t("story.win.map")
    const canvasBox = this.game.canvas.getBoundingClientRect()
    this.hud.ledger.style.top = `${canvasBox.top}px`
    this.hud.ledger.style.left = `${canvasBox.left}px`
    this.hud.ledger.style.width = `${canvasBox.width}px`
    this.hud.ledger.style.height = `${canvasBox.height}px`
    this.hud.ledger.hidden = false
    this.hud.ledgerContinue.focus()
  }

  private tickHanMoon(): void {
    if (!this.han || this.editorMode === "build") {
      return
    }
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (body.blocked.down && this.inHanCourt()) {
      this.lastGround = { x: this.player.x, y: this.player.y }
      // On the way to the moon, a fall comes back to the last footing in the court.
      if (this.moonPhase === "jump") {
        this.checkpoint = { ...this.lastGround }
      }
    }
    if (this.han.settled && this.moonPhase === "none") {
      this.beginMoonBeat(this.han)
    }
    if (this.moonPhase === "jump" && this.han.takeLanding()) {
      void this.finishStation()
    }
  }

  private beginMoonBeat(han: HanFight): void {
    this.moonPhase = "drift"
    this.setExitEnabled(false)
    const pad = this.level.boss?.moonPad
    const x = pad ? (this.chunkOrigins[pad.chunk] ?? pad.chunk * 960) + pad.x : han.sprite.x
    const y = pad ? pad.y : han.sprite.y
    han.restMoon(x, y, () => {
      if (this.won || this.leaving) {
        return
      }
      this.moonPhase = "cards"
      this.inDialogue = true
      this.player.setVelocity(0, 0)
      this.physics.world.isPaused = true
      this.showEpilogue(() => {
        this.inDialogue = false
        this.physics.world.isPaused = false
        this.moonPhase = "jump"
        this.checkpoint = this.lastGround ? { ...this.lastGround } : { x: this.player.x, y: this.player.y }
        this.hud.objective.textContent = t("story.han.moonObjective")
      })
    })
  }

  private showEpilogue(after?: () => void): void {
    this.afterEpilogue = after ?? null
    this.epilogueLines = [
      t("story.epilogue.0"),
      t("story.epilogue.1"),
      t("story.epilogue.2"),
      t("story.epilogue.3"),
    ]
    this.epilogueStep = 0
    this.hud.overlay.hidden = true
    this.hud.epilogue.hidden = false
    this.hud.epilogueBody.innerHTML = `<p>${this.epilogueLines[0]}</p>`
    playVoiceCue(EPILOGUE_VOICE[0])
  }

  private advanceEpilogue(): void {
    this.epilogueStep += 1
    if (this.epilogueStep >= this.epilogueLines.length) {
      this.hud.epilogue.hidden = true
      const after = this.afterEpilogue
      this.afterEpilogue = null
      if (after) {
        after()
        return
      }
      this.leaveToWorldMap()
      return
    }
    this.hud.epilogueBody.innerHTML = `<p>${this.epilogueLines[this.epilogueStep]}</p>`
    const voiceId = EPILOGUE_VOICE[this.epilogueStep]
    if (voiceId) {
      playVoiceCue(voiceId)
    }
  }

  private exitBlockedReason(): string | null {
    if (this.level.boss?.kind === "crane" && this.cranePhase === "dive") {
      return t("story.exit.crane")
    }
    if (this.level.boss?.kind === "han" && this.han && !this.han.settled) {
      return t("story.exit.han")
    }
    if (this.level.boss?.kind === "still" && this.stillFight && !this.stillFight.portalReady) {
      return t("story.exit.still")
    }
    if (this.level.boss?.kind === "penghou" && !this.penghou?.settled) {
      return t("story.exit.penghou")
    }
    if (this.level.boss?.kind === "old_face" && !this.oldFace?.settled) {
      return t("story.exit.old_face")
    }
    return null
  }

  private async onExit(): Promise<void> {
    if (this.won || this.lost || this.leaving) {
      return
    }
    if (this.ride && !this.ride.finished) {
      this.returnToTiger(this.ride)
      return
    }
    const blocked = this.exitBlockedReason()
    if (blocked) {
      const now = this.time.now
      if (now - this.exitHintAt > 1600) {
        this.exitHintAt = now
        this.hud.objective.textContent = blocked
      }
      return
    }
    await this.finishStation()
  }

  private async finishStation(): Promise<void> {
    if (this.won || this.lost || this.leaving) {
      return
    }
    this.won = true
    if (this.level.boss?.kind === "old_face") {
      this.oldFace?.speakRefused()
    }
    this.inDialogue = false
    if (this.scene.isActive("DialogueOverlay")) {
      this.scene.stop("DialogueOverlay")
    }
    this.player.setVelocity(0, 0)
    this.physics.world.isPaused = true
    this.physics.world.timeScale = 1
    this.dewVeil?.setVisible(false)
    this.dewFrame?.setVisible(false)
    this.buffAuraGfx?.clear()
    this.hud.controlsFloat.hidden = true
    this.hud.pausePanel.hidden = true

    if (/* storyMapEditor hook */ this.editorMode) {
      this.hud.title.textContent = t("editor.done.title")
      this.hud.message.textContent = t("editor.done.body")
      this.hud.play.textContent = t("editor.back")
      this.hud.overlay.hidden = false
      this.hud.overlay.style.display = "flex"
      this.hud.play.focus()
      return
    }

    try {
      const save = getSave()
      if (!save.progress.story.cleared.includes(this.level.id)) {
        save.progress.story.cleared.push(this.level.id)
      }
      save.progress.story.level = Math.max(save.progress.story.level, this.level.index + 1)
      addPantryCarrots(save, 12)
      await this.awardPerfectHearts()
      recordStoryAttempt(save, this.level.id, this.runMs)
      recordStoryCarrots(save, this.level.id, this.runCarrots)
      await persistSave()
    } catch {
      // Keep the win overlay available even if save fails.
    }

    if (this.level.epilogue && this.moonPhase === "none") {
      this.showEpilogue()
      return
    }

    this.hud.title.textContent = t("story.win.title")
    this.hud.message.textContent =
      this.moonPhase === "jump"
        ? t("story.win.moon")
        : this.level.id === "w0_controls"
        ? t("story.win.w0")
        : this.level.id === "w1_3_cart_chase"
          ? t("story.win.w1")
          : this.level.id === "w2_3_raft_gauntlet"
            ? t("story.win.w2")
            : this.level.id === "w3_3_crane_summit"
              ? t("story.win.w3")
              : this.level.id === "w4_3_closing_gale"
                ? t("story.win.w4")
                : t("story.win.generic", { name: t(`story.level.${this.level.id}.name`) })
    this.hud.play.textContent = t("story.win.map")
    this.hud.overlay.hidden = false
    this.hud.overlay.style.display = "flex"
    this.hud.play.focus()
  }

  update(_time: number, delta: number): void {
    if (this.paused || this.won || this.lost || this.inDialogue || !this.player?.body) {
      return
    }
    const rawDt = delta / 1000
    const dewActive = this.playerState.dewSlow > 0
    const dt = dewActive ? rawDt * 0.45 : rawDt
    this.physics.world.timeScale = dewPhysicsTimeScale(this.playerState.dewSlow)
    const input = getInput().snapshot()
    if (this.editorMode !== "build") {
      this.hud.ticker.tick(rawDt, this.reducedMotion, input.confirmPressed)
    }
    this.dewVeil?.setVisible(dewActive)
    this.dewFrame?.setVisible(dewActive)
    this.playerState.dewSlow = Math.max(0, this.playerState.dewSlow - rawDt)
    if (this.playerState.dewSlow <= 0) {
      this.physics.world.timeScale = 1
    }
    this.applyStairGravity()
    this.syncRunStats()
    if (!this.editorMode) {
      this.runMs += rawDt * 1000
    }
    if (this.finalePhase === "speech") {
      this.player.setVelocity(0, 0)
      return
    }
    if (this.finalePhase === "spiral") {
      this.tickSealSpiral(rawDt)
      return
    }
    if (this.editorMode === "build") {
      this.player.setVelocity(0, 0)
      for (const obj of this.enemies.getChildren()) {
        freezeEnemyForEditor(obj as Phaser.Physics.Arcade.Sprite)
      }
      this.weather?.update(dt, this.cameras.main.scrollX)
      this.sparklerAsh?.update(dt, this.cameras.main.scrollX)
      this.syncBossHits()
      return
    }
    this.invuln = Math.max(0, this.invuln - dt)
    tickPlayerTimers(this.playerState, dt)
    this.waterGrace = Math.max(0, this.waterGrace - dt * 0.5)
    this.tickHanCourt()
    this.updateBoss(dt)
    this.tickHeartCakeRespawns(dt)
    this.syncItemTray()
    this.han?.tryEatCake()
    this.tickHanMoon()
    this.stillFight?.tryEatCake()

    for (const hit of updateMovers(this.movers, this.player, dt)) {
      this.onMoverHit(hit)
    }
    this.breaks?.tickStand(this.player, dt)

    if (this.galeWall) {
      this.tickGale(dt)
    }

    if (this.ride) {
      this.updateTigerRide(dt)
    }

    if (input.pausePressed) {
      this.setPaused(true)
      return
    }

    this.coach?.noteInput(input.moveX, input.jumpPressed, input.dashPressed)
    this.coach?.followPlayer(this, this.player.x, this.player.y - 28)

    if (this.player.y > 1120) {
      this.enterDeadState(this.restartCopy("fall"))
      return
    }

    this.player.setData(
      "slick",
      feetOnSlick(
        this.player,
        this.platforms,
        this.movers.map((row) => row.sprite),
      ),
    )
    updatePlayerMovement(this.player, input, this.playerState)
    this.tickCamera(dt)
    this.tickChime()
    if (tickDust(this.dust, this.player, this.playerState, dt, this.reducedMotion)) {
      this.enterDeadState(this.restartCopy("fall"))
      return
    }
    if (tickDrops(this.drops, this.player, dt, this.reducedMotion)) {
      this.hurt()
    }
    this.applyGale(dt)
    const pBody = this.player.body as Phaser.Physics.Arcade.Body
    const pFloor = pBody.blocked.down || pBody.touching.down
    syncPlayerPose(this.player, {
      vx: pBody.velocity.x,
      vy: pBody.velocity.y,
      onFloor: pFloor,
      dashing: this.playerState.dashTime > 0,
      gliding:
        (this.playerState.glide || this.playerState.glideCharges > 0) &&
        !pFloor &&
        input.jumpHeld &&
        pBody.velocity.y > 0,
      facing: this.playerState.facing,
      timeSec: this.time.now / 1000,
      reducedMotion: this.reducedMotion,
    })
    this.dashFx?.tick(this.player, this.playerState.dashTime, this.playerState.facing, dt)

    updateEnemies(this, this.enemies, this.projectiles, this.platforms, this.player, dt)
    if (this.foxHu && !this.lost && !this.won) {
      const drive = Number(this.foxHu.getData("speed") || 0)
      if (drive > 0) {
        this.foxHu.setVelocityX(drive)
      }
    }

    if (this.cartReachedBasket()) {
      this.onCartFinished()
      return
    }

    this.weather?.update(dt, this.cameras.main.scrollX)
    this.sparklerAsh?.update(dt, this.cameras.main.scrollX)
    if (this.glowTimer > 0 && this.glowKind === "well_silver") {
      this.revealWellLight(this.player.x, this.player.y, 300)
    }
    if (this.glowTimer > 0) {
      this.glowTimer = Math.max(0, this.glowTimer - dt)
      this.syncGlowVisual()
    }
    if (this.lanternGlow && (this.lanternGlowAlways || this.lanternGlow.visible || this.glowTimer > 0)) {
      this.lanternGlow.setPosition(this.player.x, this.player.y)
    }
    if (this.buffAuraGfx) {
      paintActiveBuffAura(
        this.buffAuraGfx,
        this.player.x,
        this.player.y,
        {
          jumpBoost: this.playerState.jumpBoost,
          slowFall: this.playerState.slowFall,
          glowTimer: this.glowTimer,
          glowKind: this.glowKind,
        },
        this.time.now,
        this.reducedMotion,
      )
    }
  }
}
