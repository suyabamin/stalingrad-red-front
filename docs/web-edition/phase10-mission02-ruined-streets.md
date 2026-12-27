# Phase 10 — Mission 02: The Ruined Streets (Web Edition)

Local only. No commit, push, or deploy. Godot project, Mission 01,
Pavlov slice, missions 3–6, and map-reference preserved.

## Evidence classification
- DOCUMENTED: building-to-building street fighting in ruined
  Stalingrad, 1942 (briefing context only).
- INSPIRED: main street, side alley, tram crossing, courtyard and
  barricade layout, compressed for play.
- FICTIONAL: objectives, enemy spawn points, ammo pickups, marker.
- No single documented street is reconstructed.

## Layout / alternate route
- Main street x −7..7, ruined blocks both sides, rubble cover cores.
- Alternate route: east alley corridor x 8.5–12, z −24..−56, walled
  with entry/exit gaps, crate/sandbag cover, PPSh pickup reward;
  rejoins at the courtyard. Player chooses main-street push or flank.
- Tram crossing z=−42: cross rails, instanced sleepers, burnt tram
  car as central cover. Courtyard z −56..−72: U-walls, well, crates.
  Far barricade z=−80: sandbags, burnt beams.
- Rapier colliders on all solid cover/walls; instanced rubble/bricks
  visual only, quality-scaled (low/medium/high).

## Objectives / progression
1. Enter the ruined street (3) 2. Flank via alley or push tram
crossing (4) 3. Clear courtyard strongpoint (4) 4. Secure far
barricade (5). Deterministic spawn anchors (MISSION02.enemySpawns).
Completion unlocks Mission 3 (nextUnlock); replay never reduces
unlocks; Replay/Retry/Restart from existing App flow. Locked until
Mission 1 completed (existing save logic, Pavlov slice exempt).

## Verification
- Vitest 69/69 (5 new mission02 tests: order/stages, evidence,
  alley route distinct + pickup, spawn anchors in bounds, unlock).
- Production build pass (tsc + vite).
- Headless Chromium screenshot `web_mission02_streets.png`:
  street, blocks, enemies, objective marker render (SwiftShader).
- Bench: `/?mission=2&bench=1&benchSec=3` harness available; bench
  title not captured in this headless run — no numbers claimed.
  UHD 620 FPS NOT MEASURED — target hardware unavailable.
- NOT TESTED: owner PC pointer-lock playthrough, alley traversal
  feel, balance.
