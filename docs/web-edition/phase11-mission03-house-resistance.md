# Phase 11 — Mission 03: House of Resistance (Web Edition)

Local only. No commit, push, or deploy. Godot project, Missions 01–02,
Pavlov slice, missions 4–6, and map-reference preserved.

## Evidence classification
- DOCUMENTED: room-to-room, floor-to-floor house fighting in ruined
  Stalingrad apartment blocks, 1942 (briefing context only).
- INSPIRED: three-storey contested house, two stairwells, partitioned
  rooms, compressed for play.
- FICTIONAL: objectives, enemy spawn points, ammo pickups, marker.
- No single documented building is reconstructed.

## Multi-level layout
- Floor tops: ground y=0, level 2 y=3.2, level 3 y=6.4; partial roof
  y=9.6 with east breach. Front wall breach (0–3.2 m) is the entry.
- East stair (x≈9.25) rises z−30→−46 ground→level 2; west stair
  (x≈−9.25) rises z−52→−68 level 2→level 3. Visual steps + railing;
  collision is a smooth Rapier rotated-cuboid ramp (BoxDef.rx) under
  the steps, so the capsule climbs without step snagging.
- Floor slabs have stairwell openings; partitions with door gaps on
  every floor; interior cover/furniture (crates, tables, beds, stoves),
  posters, window planes, hanging lamps (quality-scaled point lights),
  instanced rubble on street + each floor.
- Objectives/marker/HUD distance are y-aware (ObjectiveDef.y): standing
  two floors below the top objective does not complete it. Enemy spawns
  carry floor y; enemy patrol/combat, headshot height, corpse rest and
  push-out-of-boxes are floor-aware (qa.pushOutOfBoxes feetY). Pickups
  sit on ground/stair/level 2/level 3 and require matching height.

## Objectives / progression
1. Breach the ground floor (3, y0) 2. Fight up the east stairwell to
the first floor (4, y3.2) 3. Clear the west stairwell to the top floor
(4, y6.4) 4. Hold the upper floor and roof breach (5, y6.4).
Deterministic spawn anchors (MISSION03.enemySpawns). Completion
unlocks Mission 4 (nextUnlock); replay never reduces unlocks.

## Verification
- Vitest 77/77 (8 new mission03 tests: floor ascent order, evidence,
  stair slope/floor connection, spawn floor/bounds, floor-aware
  objective readiness, y-aware push-out, pickups/detail scaling, and a
  Rapier ramp walk-up test reaching level-2 height).
- Production build pass (tsc + vite).
- Headless Chromium screenshot `web_mission03_house.png`: house facade,
  breach, marker, HUD render; console RAPIER_READY + ASSETS_READY 10/10.
- Bench captured via CDP (`/?mission=3&bench=1&benchSec=3`, SwiftShader
  software rendering, dt clamped at 100 ms): frames 30, avgMs 86.49,
  p95Ms 100, p99Ms 100, avgFps 11.6, 1% low 10, drawCalls 420,
  triangles 72153. These are sandbox software-render numbers, NOT a
  UHD 620 measurement. UHD 620 FPS NOT MEASURED — target hardware
  unavailable.
- NOT TESTED: owner PC pointer-lock playthrough, stair climb feel,
  interior balance/lighting on real GPU.
