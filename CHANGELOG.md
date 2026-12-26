# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) (pre-1.0 during development).

## [Unreleased]

### Added

- Far Silver now has two carp crossings and a high bank to climb. In One Moon Pool,
  ride the updraft or spring from fragile silver to reach the mooncakes. Retry returns
  to four pieces once Still Silver splits.

- Tiger Road now asks Mei to hop over three passing birds and land back on the tiger.
  A missed hop repeats safely. At Crane Summit, dodge five marked dives and low sweeps
  by moving between pads and climbing to the bridges.

- Jump feel, Story and Endless, on keyboard, gamepad and touch (`docs/story/feel.md`): a jump pressed
  up to 0.1 s after walking off an edge is still the ground jump and keeps the air jump; a jump
  pressed up to 0.1 s before landing happens on landing; letting go early makes a short hop. A held
  jump is unchanged (same 720 px/s and the same apex).
- The Story camera looks ahead of the way Mei is going, lifts on a climb and drops on a long fall.
  It stays centred in boss courts and under Reduced motion. Zoom stays at 1.
- Quick retry: a fall or a last heart on the path fades and returns Mei to the last Moon Pool with no
  button. Boss fights and the two chases keep the Retry card.
- Story map, part 1 of 4 (plan: `docs/superpowers/plans/2026-12-12-story-map.md`): round world pins
  replace the text cards; locked and Soon worlds sit under clouds that part once when a world opens,
  and a locked pin says which world opens it; the Chapter 1 sky darkens toward night as worlds
  clear; each cleared level shows a bronze, silver or gold lantern (cleared, every carrot, the seed),
  its best time, carrots and seed. Saves now keep the most carrots per level.
- Story map, part 2: a quiet living layer over each painting. Chapter 1 has lantern flicker,
  fireflies, river glints, waterfalls, a breathing moon and a rare Crane Envoy pass. Chapter 2 has
  star twinkle, gold petals from Wu Gang's tree and silver pool shimmer. Chapter 3 has waterfalls,
  rapids, lake shimmer and peach petals. It runs at about 30 fps, pauses in a hidden tab, and is off
  under Reduced motion.
- Story map, part 3: tap Fox Hu, the burrow and the stars in Chapter 1, Wu Gang's tree, Yutu's
  mortar and the pool lamp in Chapter 2, and the peach rows, jade caves and western sun in Chapter 3
  for a line of lore. Tapping each chapter's water plays a silver Moon Pool ripple and names the next
  world. Every found osmanthus seed blooms on the painting. One faint blossom hides in each painting;
  finding all three earns Hidden Blossoms and unlocks the osmanthus dash trail. German and Chinese
  lines need native review.
- Story map, part 4: starting a level zooms the painting toward its world before the level loads,
  and switching chapters sends a Crane Envoy across the map. Both are skipped under Reduced motion.

### Changed

- The mode menu now offers exactly three modes on one page: Story, Bunny Jump and Endless. The
  Moon Tasks layer is gone from the menu flow (Meadow free-play, Night Watch and Hide and Seek are
  hidden for now; their scenes still exist), and Bunny Jump returns to the mode menu.

### Fixed

- Closing Gale (World 4-3) is beatable again: the gale wall runs at full speed to a hold line
  (`leftChase.holdX`, x 1760) at the foot of the final stair, then creeps on at `crawl` (14 px/s),
  so it covers the stair's right column after about 60 seconds instead of about 30.

- Story Mode collectible effects and feedback: `dew` now slows Arcade Physics (`world.timeScale`)
  alongside scene timers; death respawn clears expired timed buffs and in-flight glide spend
  without losing permanent `glide` or unused `osmanthus_blossom` charges, and immediately
  restores pending respawning buffs; pending buff respawns clear cleanly on station switch/restart;
  `lantern` and `sparkler` visibly boost glow on always-lit lantern stations; `well_silver` tints
  silver; `StillFight` preserves Mei's hurt flash and boss fights clear warmth tints on teardown;
  `KEEPSAKE_TOTAL` matches all 16 shipped `osmanthus_seed` stations; Story HUD adds a pulsing
  carrot counter, contrast-safe pickup pops/floating labels on light and dark skies, distinct
  category pickup tones, and labeled in-place `ItemTray` buff chips.

### Added

- Squishy Mochi Bun rendering (`drawBunny.ts`, `storyTextures.ts`): Mei renders as a soft
  shaded round mochi ball with glossy chestnut eyes, airbrushed blush, pom-pom tail, Holland
  lop ears framing her cheeks, and dynamic ear/squash/scarf/lantern motion across Story,
  Endless, Bunny Jump, Meadow, Moon Tasks, and Customize, plus subtle breeze whiskers and
  breathing on the startup screen painting.
- Animated startup painting (`titleArt.ts`): stars arc into place on startup and twinkle,
  glowing osmanthus blossoms drift from the moon to awaken silver Moon Pool ripples on the
  pond (also on click/tap), lanterns/sunbeams/moon/windows emit organic light with pollen
  and fireflies, and a rare Crane Envoy silhouette crosses the moon. Skipped under Reduced
  motion, with zero extra asset bytes.
- Moon Tasks tabs. Meadow, Night Watch and Hide and Seek sit under a Meadow tab, Bunny
  Jump and Endless under Climbs. Leaving a task returns to its tab.
- Han's moon (I12). After Han settles, his moon drifts to rest above the court, the four
  cards play, and Mei jumps onto it to clear Guanghan and open Chapter 2. The burrow exit is
  gone. The last card sends Yue and the kits home while Mei stays.
- Touch controls for Story, Endless and Bunny Jump, a compact phone layout, and a
  turn-your-phone card (I11).
- Readable pad tops (I13). Caps that vanished into a similar sky shift lighter or darker
  until they read at 3:1. 37 of 46 stations do, up from 6. A contrast test guards them.
- West Pool: stamp marks instead of a second heart bar, and a still pool surface.
- A save that cannot be read is copied to `bunnymeadow.backup.<slot>.<time>` (newest
  three) before the game starts fresh, and the title screen says so. If no copy can be
  made, the slot is left alone for that visit.
- Achievements `CH2_CLEAR` and `CH3_CLEAR`. `PANTRY_5`, `ALL_MAPS`, and `PERFECT_HEARTS`
  can now be earned. Achievements the save proves are granted on load, so old saves
  catch up.
- Unit tests (`npm test`, Vitest), part of `npm run build`.
- Reach check (`npm run check:reach`, part of `npm test`): plays hops with the game's own
  numbers and proves a path from spawn to exit for every station and across every Endless
  chunk. Exceptions with reasons: `src/data/reach-exceptions.json`.
- Smoke test (`npm run test:smoke`, Playwright, own CI job): opens every menu and all 46
  stations and fails on page, console, or HTTP errors.

- Chapter 3 West of Silver: Other Shore, Weak Water, Hanging Ridges, Grotto Heaven,
  Peach Rows, and West Pool (Court). Old Face (`oldFaceBoss.ts`) holds the pool seal.
  Stamp marks, wisps, a pool lunge, then the seal emerge, jump-on-seal close, spiral,
  and a story ledger. Xiwangmu is speech only. New wildlife, pads, and far layers for
  the chapter. Lore: [docs/universe/environments/west-pool.md](docs/universe/environments/west-pool.md),
  [docs/creatures/folk/old-face.md](docs/creatures/folk/old-face.md).
- Far Silver approach rework: Quiet Basin (three chunks) and Silver Steps (four).
  The One Moon Pool station is unchanged. Silver skin pads (`asset: "skin"`, break
  source `still`, profile `silver`) hold Mei only while she moves. Silver carp
  (water_patrol, high leap). Bronze dew-plate immortal landmark (`dewPlate`). Far
  layer `story_far_silver`. Lore: Han Wudi's dew-plate immortal and Li He's poem,
  the carp and the Dragon Gate.
  [docs/universe/environments/far-silver.md](docs/universe/environments/far-silver.md).
- Quiet Wells rework. Cave Mouths (three chunks), False Lip and Well Silver (four
  each). Dim lips (`dim: true`) and reflection lips (decor `reflection`) lit by well
  silver, which now respawns. Silver bat wildlife (diver with a longer swoop).
  Stalactite, well head, and moon toad decor. Far layer `story_far_wells`. Lunar water
  is dark with a silver skin. Lore: the monkeys and the moon in the well, Zhuangzi's
  frog in the well, bats as 福.
  [docs/universe/environments/quiet-wells.md](docs/universe/environments/quiet-wells.md).
- Cassia Wound rework. Grove Cut keeps its layout and gains `height` 1900 (its top
  and exit were above the world before). Closing Gap rebuilt inside the trunk: healing
  bark (`break.regrow`) and bark cut movers (`kind: "bark"`). Gold Core ends in the
  heartwood room with a new boss, Penghou (彭侯, `penghouBoss.ts`): close four gold
  cuts to calm the tree's spirit. Stamps `story_penghou`, `story_cut`, `story_bark`,
  `story_barkchip`, `story_heartwood`, far layer `story_far_cassia` with Wu Gang.
  Lore: [docs/creatures/folk/penghou.md](docs/creatures/folk/penghou.md).
- Dust Sea rework. Rim Walk (three chunks), Lip Gap and Raft Wreck (four each).
  Hazards `tide` (sideways dust current, or a vent with `lift`, `period`, `phase`)
  and `dust` (sinking pool with a hop-out window). Raft plank mover
  (`kind: "raft"`), raft deck pads (`asset: "raft"`), crater and mast decor, far
  layer `story_far_dust` with the Silver River. Wildlife crater crab (digs in).
  The star raft wreck from the Bowuzhi tale. Copy JSON keeps hazard kinds.
  Lore: [docs/universe/environments/dust-sea.md](docs/universe/environments/dust-sea.md).
- Outer Cold rework. Frost Courtyard (three chunks), Column Walk and Guest Gate (four
  each). Guest screen mover (`kind: "screen"`) that holds Mei back on a beat
  without costing a heart. Chime stone pads (`asset: "chime"`) that bounce Mei and
  refresh the air jump. Moon door and chime frame decor, far layer
  `story_far_outer`, hidden wall lintels. Frost tiles on the `ice` break profile.
  Breakables restore on respawn. Star grit and elixir crumb come back 5 s after
  pickup. Lore: [docs/universe/environments/outer-cold.md](docs/universe/environments/outer-cold.md).
- Mortar Yard rework. Stone Bowls (three chunks), Pestle Beat and Cake Rounds (four
  each). New movers: yard pestle (`kind: "pestle"`, lift/hold/slam beat with a
  shadow telegraph and thump dust) and cake round (`kind: "roller"`). Both are
  one-way rides whose slam or rolling side costs a heart. Optional mover `phase`.
  Decor `mortar`, `trough`, `rack`. Far layer `story_far_mortar` with Yutu
  pounding on the great mortar. Wildlife cassia grub (桂蠹). Lore:
  [docs/universe/environments/mortar-yard.md](docs/universe/environments/mortar-yard.md).
- Guanghan palace walk (I10). Seven walk chunks in front of the two-chunk Han court.
  Court AABB starts the fight. Leave resets unless settled. Frost wisps, lantern
  moths, one star wisp. Stamp `story_far_guanghan`. Fifteenth seed. `KEEPSAKE_SET`.
  Iteration:
  [docs/iterations/i10-guanghan-palace.md](docs/iterations/i10-guanghan-palace.md).
- Festival and Cloud Stair density (I9). Longer Paper Lights, First Steps, and
  No Return. Cat, owl, lantern moth, frost hare, sparkler. Fourteen keepsakes.
  Painted world map only. Iteration:
  [docs/iterations/i9-festival-cloud-stair.md](docs/iterations/i9-festival-cloud-stair.md).
- Meadow through river density (I8). Longer Soft Paths, Hedge Maze, Green Corridor,
  and Floating Logs. Dew, Earth mooncakes, carp water-patrol, eight keepsakes.
  `KEEPSAKE_EIGHT`. Iteration:
  [docs/iterations/i8-w1-w2-density.md](docs/iterations/i8-w1-w2-density.md).
- Moon in the Pool playable (I7). Tunnel lead-in, one Moon Pool, tutorial chips,
  dusk fireflies. Soft Paws creature intro with bees. First osmanthus seed.
  `progress.story.keepsakes`. Achievement `KEEPSAKE_FIRST`. Iteration:
  [docs/iterations/i7-w0-pool.md](docs/iterations/i7-w0-pool.md).
- Chapter 1 overhaul docs lock (I6). Lore gates, station briefs, keep/skip, Guanghan
  palace walk versus Han court. Hub:
  [docs/story/chapter1-overhaul.md](docs/story/chapter1-overhaul.md). Iteration:
  [docs/iterations/i6-chapter1-docs.md](docs/iterations/i6-chapter1-docs.md). No
  playable JSON in this pass.
- Bunny Jump under Moon Tasks. Scene `BunnyJump`: one-way auto-bounce climb,
  height bands, moon disc, local best `progress.bunnyJumpBest`. Perch fox and
  hedgehog. Crumble `land`, lantern boost, slide, ice slick. Design:
  [docs/modes/tasks/bunny-jump.md](docs/modes/tasks/bunny-jump.md). Iteration:
  [docs/iterations/i5-bunny-jump.md](docs/iterations/i5-bunny-jump.md).
- Lunar kit for Journey on Moon. Grey `moon` palette plus six Chapter 2 accent kits
  (`ch2_outer` through `ch2_silver`). Weather `starDrift`, `dustMotes`, `none`.
  Stamps: lunar ground, rim, bowl, wound, cave, stone column, sky/far moon.
  Fauna: dust mite, star wisp, pestle sentry. Pickups: star grit, elixir crumb,
  well silver. Editor ceiling and false mouth. Caves:
  [docs/platforms/caves.md](docs/platforms/caves.md).
- Chapter 2 first stations (Frost Courtyard, Grove Cut, Stone Bowls, Rim Walk,
  Cave Mouths, Quiet Basin). Unlock after Guanghan. Painting:
  `public/Story-Background-ch2.png`. Han's moon stays visual.
- Chapter 3 West of Silver map. Painting `public/Story-Background-ch3.png`. Six
  world cards on Soon. Chip unlocks after Guanghan. Stations unbuilt. Hub:
  [docs/story/chapters.md](docs/story/chapters.md).
- Story chapters as a layer above Worlds. Chapter 1 is the live Burrow-to-Moon
  path. Chapter 2 Journey on Moon first stations are live. Chapter 3 West of Silver
  is on the map with Soon worlds. Hub: [docs/story/chapters.md](docs/story/chapters.md).
- Shared pad catalog under [docs/platforms/](docs/platforms/README.md): collision,
  motion (including slide), surface, and break as stacked axes for Story, Endless,
  and Bunny Jump.
- Creature voice catalog at [docs/creatures/voices.md](docs/creatures/voices.md) and
  `src/data/voices.json`. Cue ids match later wavs under `public/voices/{lang}/`.

### Removed

- `public/Chapter3.png` (a copy of the Chapter 3 painting) and `public/Story-Background-ch2-1.png`
  (unused). The README picture moved to `docs/`.
- `check:jumps`. It assumed less than half of the real gravity. The reach check replaces it.
- `.cursor/` auto-push rule. Work goes through pull requests.
- Achievements no longer lists Daily Moon until the mode exists. Its id stays.
- World Map no longer shows a "Dev: clear story DONEs" control. "Dev: unlock all"
  is back. It only toggles the path lock. It does not wipe clears.

### Changed

- Chapter 1 map polish: rebuilt the sparse/duplicate stations (`w1_3_cart_chase`,
  `w2_2_floating_logs`, `w2_3_raft_gauntlet`, `w3_2_tiger_road`, `w3_3_crane_summit`,
  `w4_1_first_steps`, `w4_2_no_return`) with layered shortcuts, distinct two-act raft
  rapids, bonus jump-off piers, shrine/riverbank decor, pickups, and carrot trails across
  Chapter 1.
- Chapter 2 map overhaul: rebuilt all three Cassia Wound stations from scratch to remove
  copy-pasted layouts (restoring real healing bark and closing bark gates in Closing Gap,
  plus cassia grubs and heartwood framing), and upgraded all 15 other Journey on Moon
  stations with upper low-gravity balconies, branching rewards, carrot arcs, and biome decor.
  All 18 Chapter 2 stations now pass the pad-top contrast check.
- Chapter 3 map overhaul: redesigned all 13 West of Silver stations with distinct multi-tier
  layouts, optional high-road rewards, carrot trails, pickups, and biome decor. Removed the
  copy-paste between Blossom Rows and Green Fruit, gave Jade Mouths and Mass Above separate
  cavern geometries, and resolved Feather Line's reach exception (0 exceptions across all maps).
- The one-button touch setting is hidden. It did nothing.
- Map paintings are WebP (9.3 MB to 1.1 MB). The title waits for Chapter 1's painting only,
  the others load when it is idle. The built site goes from 23 MB to 4 MB.
- "Dev: unlock all" shows only in `npm run dev` and with `?dev=1` in the URL. Elsewhere a
  leftover `devUnlockAll` save flag is ignored. Clears are kept.
- Node 22.12+ to develop, Node 24 in CI. Vite 6.4.6 and patched transitive packages.
- `npm run dev` listens on localhost. Use `npm run dev -- --host` for other devices.
- West Pool ledger sits inside the playfield height, in three chapter columns.
- Story map editor Play has an Invulnerable checkbox (on by default) so damage
  can be tested.
- Achievements that unlock a dash or accessory show a small preview on the right
  of the row.
- Asset Workshop Creatures includes the pool seal. The seal recenters between
  the two highest court pads and rises above them.
- West Pool Court: the second lip is lower and closer so a grounded hop from the
  first pad reaches it.
- Blossom Rows and Green Fruit: the first crown sits lower, with a short branch
  step under it.
- Copper sentry pebbles pass the pin they stand on and fall toward Mei below.
- Story play drops a browser map overlay when the shipped station width or chunk
  list no longer matches. Guanghan is not replaced by an old Set active copy of
  the two-chunk court.
- Editor Play on Guanghan no longer dies in Han teardown. Frost wisp, star wisp,
  and lantern moth read on night sky. Seed pickup shows `{n}/15` and Customize
  unlock lines (blossom at 1, osmanthus fleck at 8, full set at 15).
- The frog hops between nearby pads. When Mei is close it flicks a tongue for one heart.
- Heron holds high, spreads its wings, then sweeps the locked line. A dash as it arrives is the escape. Wing frames follow hover, lock, and sweep.
- Editor boxes resize from the outline. Edge and corner handles keep the opposite side fixed.
- Cart Chase seats the cart on the floor after a fail. The finish flag is its own marker, past the burrow, and the hole can be entered before the cart arrives.
- Boar contact costs two hearts. A landing from above does not.
- Herons circle the water and stoop for two hearts. Raft Gauntlet has two, and the burrow does not require a kill.
- Frost wisp fires a three-spear frost fan. Star wisp pulses a short radial energy
  wave when Mei is close. Dash still passes each cloud body.
- Han last-heart fans rest about 1.3x longer than the opening cadence so the dual
  frost and star streams still leave a gap.
- Guanghan mooncakes sit on live green pads. A cake whose ledge is gone does not
  hang in the air.
- Han frost and star fans fire in short bursts with about 3x longer rests so the
  volley is avoidable.
- Story editor Copy and Ctrl/Cmd+C store a clipboard. Ctrl/Cmd+V pastes at camera
  center. Ctrl/Cmd+D still duplicates in place. Backspace and Delete remove the
  selection.
- Ice spit, pestle sentry, and Han frost/star fans fire no-gravity shots along the
  aim ray. Crow and squirrel stay a gravity lob.
- Editor Environment and Creatures are collapsible Chapter 1-3 trees. Themes and
  Path / Cloud Stair groups sit inside the chapter. Placed objects store `env`
  so a meadow pad can sit on Guanghan.
- Bunny Jump pads chain from the last landing. Random offsets stay inside one
  bounce of run speed so hops stay reachable without a dash.
- Bunny Jump HUD no longer covers the playfield. The bar sits above the canvas
  the same way Endless does.
- Guanghan and Chapter 2 pads use lunar ground instead of meadow grass. Walls use
  palette ground and stone columns, not `#3f5a32` leaf hedges. Moon weather is no
  longer blossom fall.
- World Map paintings decode in Preload. Story Path mounts the cached image so the
  frame does not sit empty while `Story-Background.png`, `Story-Background-ch2.png`,
  or `Story-Background-ch3.png` fetches.
- Guanghan exit (docs): Yue and the kits take the crane home. Mei jumps Han's grown
  moon as the inner gate into Chapter 2. Live epilogue i18n is unchanged until the
  moon pad ships.
- Last-heart Han beam damages every registered ledge the hot slab crosses. Thin
  Guanghan ledges take stone even if an editor overlay omitted `break`. Cracks
  darken the tile from the first contact.
- Han ticker lines stay on screen until `public/voices/en/han/*.wav` finishes.

- Editor Build pins critters where they were placed. Refresh no longer snaps them onto
  the nearest floor.
- Beating Han unlocks Mei's moon helmet in Customize (`MOON_RETURN`). Cosmetic only.
- Han's lunar beam leaves from the half-moon on his helmet.
- Objects can carry a `break` profile. Last-heart beam (5.5 s) breaks Guanghan green
  ledges after 5 s of focus with three crack stages. Soft River logs break after 5 s
  of standing. Map: [docs/editor/destructibility.md](docs/editor/destructibility.md).
- Story map editor Copy duplicates the selection (platforms, walls, items, critters,
  hedges, water, Moon Pools) and offsets it by 40 px. Spawn and exit stay unique.
- Han's mooncakes spawn on the top-center of remaining green platforms. Resize or delete
  a ledge and the next cake follows that center. Walls and the wide floor are skipped.
- Han's lunar beam stops on platforms and walls. Mei can duck behind them. The impact
  leaves a scorch trail and a spark on the surface.
- Playfield HUD is `position: fixed` on the canvas bounds, not a child of the letterboxed
  `#app` parent, so Mei hearts stay top-left of the water and Han hearts stay top-center.
- Guanghan Han stamp is a helmeted mist with a half-moon standard and clearer growth when
  spirit hearts drop. The lunar beam is a tracking slab that starts shortly after stage 2.
- Dying as Mei on Guanghan restarts the station (Han hearts included). Retry on the tumble
  card does the same.
- Playfield HUD no longer writes CSS `inset` after canvas sync, which had cleared top and
  left and clipped Mei hearts, the ticker, and Han hearts off the letterboxed canvas.
- Guanghan Han uses an armored mist stamp (`story_han`) with a helmet half-moon. Asset
  Workshop Creatures can paint that key. Rage skins stay darker copies. He is not a
  map-editor wildlife token.
- Han speaks four ticker lines (full health, 3 hearts, 1 heart, beaten) on the Moon Pool
  HUD. Roam speed steps by stage (96 / 168 / 248). From 3 hearts he may charge a tracking
  lunar beam (2 s then 4 s, 1 s charge at 1 heart, 10 s cooldown, 2 hearts on contact).
  Frost and star fans keep their old timing. On the last hit he spirals inward at his last
  position and a moon grows outward there before the exit opens.
- Playfield HUD (`mountPlayfieldHud`) sizes to the FIT canvas rect, so Mei hearts sit on
  the water instead of the green letterbox gutter.
- Story wildlife and pickups share canvas stamps (`src/render/stamps.ts`) with Asset
  Workshop. Fox, hedgehog, squirrel, frog, cat, owl, goat, boar, tortoise, bees, heron,
  crow, magpie, wisp, and ice have dedicated silhouettes. Items use carrot, mooncake,
  blossom, and lantern stamps instead of tinted carrots.
- Dash particles match the named dash: outlined grass motes, small carrots, gale commas,
  and full small moons. A trail emits about every 28 ms while Mei is dashing. Reduced
  motion skips the stream. Afterimages stay.
- Burrow exit and Moon Pool win/checkpoint on contact with the visible ellipse. The extra
  proximity box around the hole is gone. Moon Pool awakens on first touch (silver
  reflection, no pause, no DialogueOverlay). Chang'e's line runs in a HUD ticker at the
  top center of the playfield. Trigger map: `docs/story/proximity.md`.
- Story ticker, Mei hearts, and boss hearts sit on the playfield overlay
  (`mountPlayfieldHud`). Header and pause stay as chrome. Editor top chrome docks under
  that chrome (`placeBelowStoryChrome`).
- Stations may hold several Moon Pools. Delete and Environment place work in the editor.
  Each pool has its own Chang'e line. First contact on that puddle awakens it and sets
  the checkpoint. Spawn and burrow exit stay undeletable.
- Asset Workshop uses tabs for Dash look, Props, Creatures, and Items. Creature and item
  brushes save per-id overlays (`story_critter_*`, `story_item_*`) so a fox paint does not
  recolor every wildlife stamp.
- Floating move/jump/dash intro is Soft Paws only. Other stations keep the chips docked
  in the top bar.
- Burrow win uses the inner hole ellipse, not the dirt rim.
- Cart Chase plants a finish flag before the burrow. If Fox Hu's cart reaches it first,
  the station retries from the start.
- Customize preview is still by default. Stop animations starts on. Play cycles bound
  clips at random (dash today).
- Settings map editor card is Open only. World and station switching live in the
  editor. Environment and Creatures are white select bars grouped by world.
  Selection Mode Region drag-selects every object in a rectangle, with shared
  fields. Build-mode critters stay selectable (no gravity/AI). Map editor tools sit
  in one compact bar above the playfield. Play / Build / Set active stay on the
  bottom bar. Night overlay can darken Burrow Eve independently of hour. Look also
  edits far, fog, day haze, night amount, and low gravity.
- Story and Endless letterbox the Phaser canvas between HUD chrome (and the map-editor dock)
  so fullscreen FIT no longer stretches under the bars. Camera zoom is 1.

### Fixed

- Story creatures stay inside their walkable ground, water band, and clear of solid geometry:
  removed the upward teleport (`enemy.y -= 6`) in `keepRoamerOnLedge` that pulled airborne
  roamers (such as frost hares and airborne hedgehogs) up through the map; replaced ledge
  kickback with shared contiguous floor-span bounds (`creatureBounds.ts`) so foxes, goats,
  boars, and patrol critters stop or turn cleanly without edge jitter; fixed squirrel trunk
  clearance, point-to-rect water binding and breach headroom for carp/silver carp, and
  solid-platform collision/clearance for flying divers, swarms, herons, and perched sentries.
  Guarded by `e2e/creatures.spec.ts` and `creatureBounds.test.ts` in CI.
- Endless bamboo tier 3 and osmanthus tier 5 held a gap no jump clears. The middle pad moved
  closer.
- The dev map writer (`/__bm/write`) accepts requests from the dev server's own page on
  this machine only. Any website could post to it before.
- The commitlint config is `commitlint.config.mjs`, which the pull request check requires.
- Cart Chase Fox Hu and other grounded creatures no longer fall through the floor on
  map start. `constrainCreatureToWorld` seats them after physics-group add.

### Added

- Dash cosmetic on Customize next to fur, ears, and accessory (`meadow`, `carrot`, `gale`,
  `moon`). Looks are visual only (stretch, afterimages, particles) and unlock with
  achievements. `WORLD4_CLEAR` on Closing Gale. Story map editor Phase A slice: selectable
  hedges, palette/weather/water/sky, meadow-native critters. Dash look editor and asset
  workshop on the Asset Workshop page from Settings. Local Vite write-back to `src/data`
  while `npm run dev` is running. Editor contract: `docs/editor/README.md`.

- Guanghan boss Han: duck under roofs, eat a mooncake for a timed warmth buff, dash to
  clear five spirit hearts. Han roams the sky and aims frost/star fans at Mei. Shared
  top-right item tray for timed buffs (Story warmth, Endless lantern glow). Boss loop
  `boss` on the audio bus. Spirit hearts at top center. Silhouette shifts with enrage.
- World 4 Cloud Stair between Crane Summit and Guanghan: three stations, hanging
  bridges, frost wisps, ice spit, gale magpies. 4-2 and 4-3 have no Moon Pool. 4-3 is
  a left-closing gale. Moon unlocks after Closing Gale.
- Settings Story map editor (`contentFlags.storyMapEditor`): Play with fail-off, Build
  drag/inspector for platforms, bridges, critters, spawn, Moon Pool, and exit. Edits live
  in `localStorage` (`bunnymeadow.editor.overlay.v1`). Set active makes that overlay
  the live Story station in this browser. Map width, biome critter/item pickers.
  No Story progress writes. Removable via the flag and `src/modes/story/editor/`.
- Story map editor Undo: one restore per selected object, back to the first snapshot
  taken when that object was selected.
- Story HUD Mute next to Pause. Cuts master output without changing the volume sliders.
  Stored as `settings.audio.muted`.

## [0.2.0] - 2026-09-16

Web iterations I1-I4. Closes the last M5 leftovers (audio assets and i18n fill).

### Added

- Seeded biome-graph route walker with per-difficulty `bandMeters` so water and dusk can
  appear before 400 m.
- Plus or minus one tier jitter on streamed chunks.
- Enemy and item slots filled from biome rosters (`enemies.json` homeBiomes/minTier) and
  `items.json` tables.
- Mooncake (restore a heart), osmanthus blossom (one extra glide), lantern (push mist 80 m).
- Goat blocker on bamboo and osmanthus.
- `palettes.json` six-token kits plus hour and weather for the live rungs and moon.
- Weather specks, multiply night overlay, and lantern glow on Story and Endless.
- Ten Endless bridge chunks with sky and night lerp. Layered fog-coloured mist bands.
- Procedural Web Audio on the existing bus: pentatonic loops for menu, meadow, dusk,
  night, and moon, plus jump, dash, pickup, hurt, heart, mist, confirm, and cancel.
- DE and ZH-Hans copy for menus, HUD, World Map, Story overlay and epilogue, Endless
  lobby and results, and on-screen item hints, with `{name}` interpolation in `t()`.

### Changed

- Endless sky and HUD follow the chunk the player is in, not a metre cutoff.
- Seeds from the original 0.1.0 Endless build do not replay (walker, jitter, slot rolls,
  and queued bridges consume extra rng draws).
- Story and Endless platform grass tints come from the palette ground token.

## [0.1.0] - 2026-09-16

First tagged release. Story milestones M0-M5 complete; the game is web-playable on
GitHub Pages.

### Added

- Meadow arcade mode: data-driven maps, difficulty presets, enemy roster, cosmetics,
  pantry unlocks (M0-M2).
- Moon Tasks: Night Watch and Hide and Seek (M2).
- Story mode through the moon finale: World 0-3 stations, bosses (Fox Hu, Heron Fisher,
  Crane Envoy), Moon Pool checkpoints, and the Guanghan epilogue (M3-M4).
- Endless mode: seeded chunk-streamed runner with a difficulty-scaled mist chase wall,
  hearts and respawn, lantern glide, carrots to the pantry, and a local per-difficulty
  leaderboard (M5).
- Meta shell: Title, Mode Select, Settings, Customize, Achievements; save schema with
  migration; shared input action map; audio and i18n buses; content flags.
- Documentation tree under `docs/` covering the universe, bestiary, items, Endless
  design, and rendering language, plus the web iteration track.
- Repo hygiene: proprietary LICENSE, CONTRIBUTING guide, this changelog, a CI workflow,
  and Conventional Commits enforcement.

[Unreleased]: https://github.com/HJNWorks/BunnyMeadow/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/HJNWorks/BunnyMeadow/releases/tag/v0.2.0
[0.1.0]: https://github.com/HJNWorks/BunnyMeadow/releases/tag/v0.1.0
