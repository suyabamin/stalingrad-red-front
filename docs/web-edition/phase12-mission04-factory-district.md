# Phase 12 — Mission 04 Factory District + owner-uploaded assets + map metadata

Local only. No commit/push/deploy. Missions 1–3, Pavlov slice (7),
missions 5–6 placeholders, /map-reference and Godot project preserved.

## Mission
- Gate yard (3) → production hall (4) → railway siding (5) → furnace
  barricade (5). Deterministic spawn anchors, 4 ammo pickups, completion
  unlocks Mission 5, Replay/Retry/Restart via existing campaign system.
- Environment (original procedural + CC0 textures): factory gate wall with
  breach/sign, yard cover, production hall (pillars, roof trusses, breached
  roof, gantry crane, machinery rows, conveyor), railway siding (rails,
  instanced sleepers, flat wagons, buffer stop), furnace block with glow
  mouth + chimneys, side factory blocks, craters/puddles, instanced
  rubble/bricks, smoke columns, burning barrels + fire lights.
- Evidence: DOCUMENTED factory-district fighting context; INSPIRED layout
  (not any single plant); FICTIONAL objectives/spawns/pickups.

## Owner-uploaded 3D assets (owner instruction 2026-12-28)
Owner explicitly instructed using their uploaded assets in missions.
Web copies are the optimized derivatives already in the repo
(`assets/library/derived/integrated/opt/`, decimated/vertex-colour),
copied to `web/public/assets/models/`; originals untouched.
Placed in every outdoor mission (not house interior): T-34 wreck,
Panzer IV wreck, pillbox, car wreck, rubble piles, brick wall, lampposts,
burning barrel, Red Star Sentinel friendly guard at spawn.
Panzergrenadier is now an alternate enemy model (every second enemy),
alongside the CC-BY Wehrmacht soldier.
Synchronous collider footprints are registered before Rapier init.

### Licence warning (recorded)
Panzergrenadier: CC0 per Godot integration report. All other uploaded
assets above: licence UNKNOWN in repo audit (no licence.txt). They are
integrated at the owner's explicit instruction for this personal project.
**Before any commercial/public release, verify source/licence for each
UNKNOWN asset or replace it.** See web/public/assets/ASSET_MANIFEST.md.

## Map mission metadata
`MISSION_MAP_METADATA` (web/src/map-reference/historical.ts): missions
1, 2, 3, 4, 7 reference points with evidence label + note + historical
feature ids. /map-reference gained a "Phase 12 mission markers" toggle:
blue M1/M2/M3/M4/M7 markers, popup with evidence/note and Play link
(`/?mission=N`). Mission 4 reference = Red October verified site point
[44.5610, 48.7540]; layout itself is INSPIRED/compressed.

## Tests / bench
- Vitest 83/83 (6 new mission04 tests: objectives, evidence, uploaded
  asset register + licence status, spawns/progression, map metadata
  lngLat/feature refs, pickups/detail). TypeScript + production build pass.
- Headless Chromium screenshot web_mission04_factory.png (gate yard,
  objective marker, HUD). Bench captured via CDP harness
  `?mission=4&bench=1&benchSec=5`, SwiftShader software rendering:
  frames 49, avgMs 96.79, p95/p99 100 (dt clamp), avgFps 10.3,
  drawCalls 580, triangles 345913. **UHD 620 FPS NOT MEASURED.**
- Manual pointer-lock playthrough on owner PC still pending; uploaded
  model scale/orientation should be eyeballed in play (tanks/sentinel/
  panzergrenadier), especially panzergrenadier facing.
