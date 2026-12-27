# Web Edition Checkpoint — 2026-12-27
Base: remote main 124ecdd (docs/web-edition read: README, ARCHITECTURE, TECH_STACK,
ASSET_POLICY, MISSION_DESIGN, VERCEL_DEPLOYMENT, TESTING_AND_PERFORMANCE, ROADMAP).
Local worktree base was an older clone; web/ is new and additive, Godot untouched.
No commit, no push, no deploy (per owner instruction).

Implemented (IMPLEMENTED): menu/mission-select/briefing/settings/pause/complete/death/credits,
pointer-lock FPS controller (WASD/sprint/crouch/jump/gravity/AABB collision),
Mosin (bolt cadence) + PPSh (full-auto) with reload/ammo/recoil/ADS/muzzle light/tracers/impacts,
enemy AI (patrol/alert/combat strafe/shooting with LOS + cover respect/death),
6 missions x 3 objectives with markers, HUD (health/ammo/objective/enemies/FPS/hitmark/damage),
localStorage save/unlocks/settings, synthesized audio, quality presets (pixel ratio/shadows).
Tested (TESTED): vitest 3/3, `npm run build` pass (dist JS 798 kB, gzip 216 kB),
headless Chromium screenshots menu + Mission 1 + Mission 4, HUD FPS readout 60 (SwiftShader, not UHD 620).
Not verified: owner PC playthrough, real UHD 620 frame rate, pointer-lock/audio feel, full campaign completion.
Remaining: licensed GLB assets after provenance check, skeletal animation, Rapier if physics props needed,
per-mission authored layouts (current: themed procedural streets), owner review, then commit/push/deploy decision.

## Phase 2A-B Rapier Physics (2026-12-27, local only — no commit/push/deploy)
- Audit: this clone had no docs/web-edition/ (remote newer), no Rapier, custom AABB collision, speeds walk4.8/sprint7.4/crouch2.2, gravity14, jump5.2.
- Rapier: @dimforge/rapier3d-compat 0.21.0, lazy dynamic import chunk (gzip 1.65MB; main chunk gzip 216kB), RAPIER.init() awaited, gameplay updates gated on physicsReady.
- World: gravity 9.81, fixed 1/60 timestep, accumulator, 0.25s spike clamp, max 5 substeps.
- Player: dynamic rigid body, rotations locked, CCD, capsule radius0.3, stand1.8m (halfHeight0.6), crouch1.6m (halfHeight0.5), collider recreated on crouch toggle with headroom raycast refusing stand under obstruction.
- Speeds: walk3.2 sprint5.2 crouch1.8 jump4.5. Ground: downward Rapier raycast excluding player + |vy| check.
- Static colliders built from existing mission AABB colliders + ground; enemy/missions/weapons preserved (reserve kept as existing 40/175, not prompt's 20/210 — existing stats preserved).
- Weapon obstruction: Rapier castRay environment distance compared with Three.js enemy hit; wall closer = no damage.
- Test arena: TEST_ARENA in src/game/physics.ts (boundary/internal walls, doorway, low obstacle, platform, overhead obstruction).
- Tests: vitest 12/12 (9 physics: init/ground, wall, doorway, jump, crouch+ceiling, 30vs60fps, obstruction, cleanup, capsule math). tsc+vite build pass.
- Browser: headless Chromium SwiftShader, ?mission=1, console RAPIER_READY, screenshot render OK. Pointer-lock needs user gesture (expected headless error).
- Performance: NOT MEASURED — TARGET HARDWARE UNAVAILABLE (UHD 620). Physics chunk gzip 1.65MB is a load cost to optimize later (non-compat WASM needs vite-plugin-wasm; tried, breaks vitest node loading).
- Acceptance: 1 VERIFIED, 2 VERIFIED, 3 VERIFIED, 4 VERIFIED, 5 VERIFIED, 6 VERIFIED, 7 VERIFIED, 8 IMPLEMENTED — NOT RUNTIME VERIFIED (speed constant + movement tests), 9 VERIFIED, 10 VERIFIED (automated arena), 11 VERIFIED (automated), 12 VERIFIED, 13 VERIFIED, 14 VERIFIED, 15 TESTED — PARTIAL (headless, no pointer lock/manual), 16 VERIFIED.

## Visual production — real asset integration (2026-12-27, local only)
- Audit: repo license audit (docs/ASSET_LICENSE_AUDIT.md) verified CC-BY-4.0
  Sketchfab models with license.txt + Poly Haven CC0 textures/props.
  Unknown-provenance assets (Mosin, arms, recorded audio, tank/aircraft
  downloads, Vefects/Pyrolux) remain HOLD, not used.
- Integrated via GLTFLoader (async, placeholder fallback until loaded):
  Wehrmacht soldier enemy (all missions), city ruins facades, Panzer I wreck,
  crashed Hs 129, Poly Haven CC0 props (barrier/cannon/crate/barrel/ammo/
  jerrycan). Poly Haven CC0 textures (512px derivatives) on buildings,
  ground, street, rubble. Attribution added to Credits screen.
- Asset payload: models 5.7 MB + textures 836 KB in public/assets.
- Register: public/assets/ASSET_MANIFEST.md. Rapier/gameplay/Godot preserved.
- Limits: soldier static/unrigged (no skeletal animation), viewmodels still
  procedural (Mosin license unknown; PPSh CC-BY but source buffer absent in
  sparse clone), UHD 620 FPS NOT MEASURED.

## MapLibre Phase 3 — OSM AOI data pipeline (2026-12-27, local only)
- Phase 1+2 map-reference preserved. AOI bbox 48.698-48.718/44.498-44.528
  (~2.2x2.2 km) via one Overpass API query (no tile scraping).
- GeoJSON: buildings 1162, roads 2368, railways 182, waterways 6,
  landuse 679 features; total ~1.75 MB in public/assets/osm + manifest.json.
- Scripts: npm run osm:fetch / osm:validate. Map overlay toggle added.
- Licence: ODbL 1.0, attribution + share-alike for derived database.

## MapLibre Phase 5 — historical georeferencing (2026-12-27, local only)
- PD candidates rights-checked per file (Commons API): Pappenheim sketches
  PD; city-1942 CC BY-SA not bundled; Ziemke PD regional.
- Factories + Univermag located (OSM/GEM + sketch labels), Grain Elevator null.
- GCP dataset + PARTIAL status; no overlay/RMSE claim (schematic sketches,
  Innenstadt 2 GCPs, Industrie 3 GCPs no check point).
- Tests 28/28, build pass (see report). No commit/push/deploy.

## MapLibre Phase 6 — historical spatial validation (2026-12-27, local only)
- spatialValidation.ts: CRS EPSG:4326 [lng,lat] contract + axis-swap
  detector (OSM manifest centre is [lat,lng] — documented, pinned, not
  changed), per-feature uncertainty (buildings ±75m, factory sites
  ±500-600m, Grain Elevator null), rights audit (0 errors, CC BY-SA
  flagged not bundled), factory ordering/spacing sanity.
- GCP audit: Innenstadt 2 GCPs INSUFFICIENT (affine underdetermined);
  Industrie 3 GCPs PARTIAL zero redundancy (exact fit, RMSE must not be
  claimed); check points 0 on both — error unmeasured, no overlay, no 3D.
- Legend preview in map panel (uncertainty list + PARTIAL note); sandbox
  tile fetch blocked so ready-state legend NOT runtime verified here.
- Tests 37/37 (9 new), build pass. Report:
  docs/web-edition/historical-spatial-validation.md. No commit/push/deploy.

## Phase 7 — Pavlov vicinity vertical slice (2026-12-27, local only)
- Separate always-unlocked slice (mission 7 / ?mission=7); campaign 1-6 and
  map-reference preserved. Evidence DOCUMENTED/INSPIRED/FICTIONAL in briefing,
  data.ts PAVLOV_SLICE, docs/web-edition/phase7-pavlov-vertical-slice.md.
- Detailed apartment block/square/annex/rubble/props/lighting, Rapier
  colliders, ammo pickups, quality-scaled instanced detail + fire lights.
- Licensed assets only (existing CC0/CC-BY set), no new downloads.
- Tests 41/41, build pass, headless screenshot web_pavlov_slice.png,
  RAPIER_READY + ASSETS_READY. UHD 620 FPS NOT MEASURED.

## Phase 8 — gameplay runtime QA, Pavlov slice (2026-12-27, local only)
- qa.ts pure logic shared by App/Game + qa.test.ts 19 tests: routing
  (trailing slash, mission clamp, bench flag), unlock, ammo/reload/switch,
  weapon obstruction, objective readiness, jump edge-trigger, enemy
  AABB push-out, frame stats; physics speed/corner/lifecycle/spike tests.
- Bugs fixed: pause panel did not pause loop; enemies clipped through
  walls (spawn/patrol/combat push-out); physics-init-after-dispose leak
  + idempotent dispose + audio close; /map-reference/ route; Pavlov
  completion text/unlock; Space auto-bhop; bench first-frame dt.
- Bench harness /?mission=7&bench=1 (&benchSec=N): auto-walk, BENCH JSON
  console/window.__bench/title. Headless SwiftShader: RAPIER_READY,
  ASSETS_READY 10/10, draw calls 740, triangles 269k. UHD 620 NOT MEASURED.
- Tests 60/60, build pass. Doc: docs/web-edition/phase8-gameplay-runtime-qa.md
  (incl. manual UHD 620 checklist). No commit/push/deploy.

## Phase 9 — Mission 01 Across the Volga campaign (2026-12-28, local only)
- Riverbank landing: Volga water/far bank, jetty, 2 barges, reeds,
  cratered bank, trench/sandbag lines, hedgehogs, ruined city edge.
- 4 objectives (2/3/4/4 enemies), deterministic spawn anchors, pickups,
  evidence DOCUMENTED/INSPIRED/FICTIONAL, completion unlocks Mission 2,
  Replay/Retry/Restart. Pavlov/missions 2-6/map preserved.
- Tests 64/64, build pass, headless bench drawCalls 560 / triangles
  246870 (SwiftShader, UHD 620 NOT MEASURED). Doc:
  docs/web-edition/phase9-mission01-across-volga.md. No commit/push/deploy.

## Phase 10 — Mission 02 Ruined Streets campaign (2026-12-28, local only)
- Urban street: ruined blocks both sides, east side alley alternate route
  (x 8.5-12, z -24..-56, cover + PPSh pickup), tram crossing with burnt tram
  car cover, courtyard U-walls + well, far sandbag barricade, lamp posts,
  craters/puddles, quality-scaled instanced rubble/bricks + fire lights.
- 4 objectives (3/4/4/5 enemies), deterministic spawn anchors, pickups,
  evidence DOCUMENTED/INSPIRED/FICTIONAL, completion unlocks Mission 3,
  Replay/Retry/Restart. Mission 1/Pavlov/missions 3-6/map preserved.
- Tests 69/69, build pass, headless screenshot web_mission02_streets.png
  (SwiftShader; bench title not captured this run, UHD 620 NOT MEASURED).
  Doc: docs/web-edition/phase10-mission02-ruined-streets.md. No commit/push/deploy.

## Phase 11 — Mission 03 House of Resistance multi-level (2026-12-28, local only)
- Three-storey interior (floors y0/3.2/6.4, partial roof), east stair
  ground->level2 and west stair level2->level3 (visual steps + Rapier
  rotated-cuboid ramp colliders, BoxDef.rx), slab stairwell openings,
  door-gap partitions, furniture/posters/lamps, quality-scaled detail.
- Y-aware objectives/marker/HUD distance, enemy spawns/movement/headshot/
  corpse/push-out (feetY), pickups per floor. 4 objectives (3/4/4/5),
  completion unlocks Mission 4. Evidence DOCUMENTED/INSPIRED/FICTIONAL.
- Tests 77/77 (8 new incl. Rapier ramp walk-up), build pass, headless
  screenshot web_mission03_house.png, RAPIER_READY + ASSETS_READY.
- Bench captured (CDP, SwiftShader, dt clamp 100ms): frames 30,
  avgMs 86.49, p95 100, avgFps 11.6, drawCalls 420, triangles 72153.
  UHD 620 NOT MEASURED. Doc:
  docs/web-edition/phase11-mission03-house-resistance.md.
  No commit/push/deploy.

## Phase 12 — Mission 04 Factory District + uploaded assets + map metadata (2026-12-28, local only)
- Factory gate yard -> production hall (trusses/gantry/machinery/conveyor)
  -> railway siding (wagons) -> furnace barricade. 4 objectives (3/4/5/5),
  deterministic spawns, pickups, completion unlocks Mission 5.
- Owner-uploaded assets integrated at owner instruction in every outdoor
  mission: T-34, Panzer IV, pillbox, car wreck, rubble pile, brick wall,
  lamppost, burning barrel, Red Star Sentinel guard; Panzergrenadier =
  alternate enemy model. Optimized derivatives copied to
  web/public/assets/models (~4.3 MB added). LICENCE WARNING recorded:
  all UNKNOWN except panzergrenadier CC0 — verify/replace before
  commercial release (ASSET_MANIFEST.md).
- Map mission metadata: MISSION_MAP_METADATA (M1/2/3/4/7 reference points,
  evidence + feature ids); /map-reference mission-marker toggle with
  Play links. M4 reference = Red October verified site point.
- Tests 83/83 (6 new), build pass, screenshot web_mission04_factory.png.
  Bench CDP SwiftShader: frames 49, avgMs 96.79, drawCalls 580,
  triangles 345913. UHD 620 NOT MEASURED.
  Doc: docs/web-edition/phase12-mission04-factory-district.md.
  No commit/push/deploy.

## Phase 13 — Mission 05 Encirclement + map status + env quality (2026-12-28, local only)
- Uranus steppe: snow field/track, 3 trench lines with gaps, wire,
  AT ditch + hedgehogs, dugouts, izba village rally, signal mast,
  dead trees/haystacks/craters/hills, falling snow. 4 objectives
  (4/4/5/5), deterministic spawns, pickups, unlocks Mission 6.
- Uploaded assets via existing outdoor loader (licence UNKNOWN
  warning unchanged, panzergrenadier CC0).
- Map metadata: status + pointKind on all markers; M5 approximate
  NW-flank point [44.4200,48.8000], popup/list show status.
- Env quality audit: ACES tone mapping 1.08, anisotropy up to 8,
  snow/track/tuft screenshot fixes.
- Bench: FrameStats p50Ms + medianFps/p5Fps/p1Fps percentiles,
  unit-tested; headless bench numbers NOT captured this run,
  UHD 620 NOT MEASURED.
- Tests 90/90, build pass, screenshot web_mission05_encirclement.png.
  Doc: docs/web-edition/phase13-mission05-encirclement.md.
  No commit/push/deploy.

## Phase 14 — Mission 06 Final Stand + campaign ending (2026-12-28, local only)
- Mamayev-inspired summit, 4 objectives (4/5/5/6), campaign ending screen,
  campaign-done persistence, map M6 verified-site marker (all 7 present).
- Campaign audit test. Tests 94/94, build pass, screenshot
  web_mission06_final.png. Bench numbers NOT captured; UHD 620 NOT MEASURED.
  Doc: docs/web-edition/phase14-mission06-final-stand.md. No commit/push/deploy.

## Phase 15 — final release readiness (2026-12-28, local only)
- Campaign simulation M1-M6 (campaign.ts + tests): objective gate,
  unlock chain, ending, save persistence/sanitize/legacy migration.
  App fixes: save ref (stale unlock closure), New Campaign = Mission 1,
  credits map + uploaded-asset licence lines.
- Release audit script `npm run audit:release`: all 20 models in licence
  register, CC-BY/CC0 attribution, OSM ODbL, vercel SPA rewrite;
  0 FAIL, 1 WARN (9 UNKNOWN-licence owner uploads = public-release gate).
- Bench fix: harness recorded frames=0 on slow hardware; now 2s warmup +
  real frame ms. HUD FPS from raw dt. Bench all missions captured
  (SwiftShader sandbox ~1fps CPU-bound, drawCalls 220-526; UHD 620
  NOT MEASURED), screenshots your_files/stalingrad-web/phase15/.
- Tests 100/100, build pass, dist 19MB. Gate: CONDITIONAL — licence
  UNKNOWN + owner PC playthrough/bench + push/deploy still pending.
  Doc: docs/web-edition/phase15-release-readiness.md.
  No commit/push/deploy.

## Phase 16 — release blocker closure (2026-12-28, local only)
- Release-safe build config: `npm run build:release` (Vite mode
  release, .env.release) excludes 9 UNKNOWN-licence models from
  runtime + dist, original procedural replacements same positions;
  credits text switches; audit:release-safe 0 FAIL 0 WARN.
  Default build unchanged (0 FAIL, 1 WARN gate).
- Draw-call merge: static boxes by material+z-band, GLB/soldier
  meshes by material. Bench drawCalls M3 416->187, Pavlov 507->189,
  M1 release-safe 122 (SwiftShader; triangles slightly up).
- SwiftShader ~1fps investigated: CPU software raster bound
  (1600x900 medium, shadow pass), Low vs Medium barely differs;
  HUD FPS stuck-at-60 comment bug fixed. UHD 620 NOT MEASURED.
- Manual playtest checklist: docs/web-edition/manual-playtest-checklist.md
- Tests 103/103, both builds pass, headless M3/Pavlov default +
  M1/Pavlov release-safe, 0 console errors.
  Doc: docs/web-edition/phase16-release-blocker-closure.md.
  No commit/push/deploy.

## Phase 18 combat overhaul (local, not pushed)
Uploaded Mosin/MP40 viewmodels, recorded weapon audio, Red Army squad
(Volkov male CC0 + Zorynka female sentinel) follow/fire, enemy MP40,
Bf 109 encounter + playable AA gun (E), threefx CC0 fire/explosion
sprites. Tests 111/111. Release-safe excludes UNKNOWN models/audio.

## Phase 19 combat polish (local, not pushed)
- Weapon feel/recoil spring/reload stages/switch anim; enemy collider LOS + cover + burst/reload + flinch; squad visible-target + wall steering + floor follow; AA state machine (heat/ammo/lead marker/engine audio, movement locked); spatial audio; per-theme fire VFX; HUD crosshair/bearing/slots/reload/AA/plane bars.
- Tests 122/122, both builds pass, audits 0/1 and 0/0, headless M1+M4 screenshots. Manual/UHD pending owner PC. Doc docs/web-edition/phase19-combat-polish.md

## Phase 20 professional experience (local, not pushed)
Menu/continue/campaign status, mission cards, briefing dossier, skippable
intros, enemy roles (rifleman/assault/marksman/officer+aura), E interactables
(dressing/ammo/radio artillery/phone regroup), per-mission ambience, HUD
notice/loading/roles, settings FOV/invertY/FPS/HUD-scale with save migration.
Tests 128/128, both builds pass, audits 0/1 and 0/0, headless menu+M1
screenshots. Manual/UHD pending. Doc docs/web-edition/phase20-professional-experience.md

## Phase 29 reference detail + colour grade + night (pushed)
Per-theme colour grade (canvas filter, off on low), bounce fill,
instanced reference dressing per mission (bollards/sleepers/pipe
stacks/wire coils/sandbags/signboards/haystacks/banner poles),
window/lamp glow, puddle sheen, night stars/moon halo. Tests
166/166, both builds, audits 0/1 and 0/0, day/night screenshots,
draw calls M1-M7 262/369/345/405/391/343/357 (SwiftShader).
Doc docs/web-edition/phase29-reference-detail-color-night.md
