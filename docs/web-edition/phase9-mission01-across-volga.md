# Phase 9 — Mission 01: Across the Volga (Web campaign)

Local only. No commit/push/deploy. Pavlov slice, missions 2–6 and
/map-reference preserved; Godot untouched.

## Evidence classification
- DOCUMENTED: Soviet troops/supplies crossed the Volga by boat/barge to
  the Stalingrad bank under fire in 1942 (broad context only).
- INSPIRED: jetty, landing barges, cratered bank, trench line, ruined
  city edge — compressed layout, NOT an exact reconstruction of any
  single landing site.
- FICTIONAL: four objectives, deterministic enemy spawn anchors, ammo
  pickups, objective marker.

## Implementation
- `MISSION01` config in web/src/game/data.ts (evidence, bounds, spawn,
  enemySpawns per objective, pickups, quality detail tiers).
- 4 objectives: land/secure jetty (2) → cratered bank defences (3) →
  trench line (4) → ruined city edge (4). Clear enemies, reach marker;
  completion unlocks Mission 2 (nextUnlock), Replay button on complete
  screen, Retry on death, Restart in pause.
- Environment (original procedural + existing CC0/CC-BY set): Volga
  water + foam + far east bank/trees, wooden jetty (instanced planks),
  two landing barges with ramps, reeds (quality-scaled), craters,
  puddles, instanced rubble, sandbag/trench lines with gaps, hedgehogs,
  brick city-edge blocks, skyline, smoke, burning barrels/fire lights.
- Rapier colliders from AABB list; deterministic spawns pushed out of
  colliders. Bench: /?mission=1&bench=1&benchSec=N (auto-walk).

## Verification (2026-12-28, sandbox)
- Vitest 64/64 (4 new mission01 tests), tsc+vite build pass.
- Headless Chromium (SwiftShader): RAPIER_READY, ASSETS_READY 10/10,
  HUD objective/enemies, bench JSON drawCalls 560, triangles 246870,
  avgMs 95.6 (dt capped 100 ms — NOT a UHD 620 number).
- Screenshot: workspace/your_files/stalingrad-web/web_mission01_volga.png
- NOT MEASURED: UHD 620 FPS, pointer-lock manual play, full campaign
  playthrough, audio mix.
