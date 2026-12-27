# Phase 31 — Maximum Detail, Cinematic Lighting, Professional Refinement

Baseline main `3de4d976c19a` (Phase 30). Owner consent: sandbox
run + push, full-night loop, reference images as visual target.

## Detail at three distances (all instanced, +4 draw calls)
- Foreground (new): theme-palette brick/ice/ash shards
  (TetrahedronGeometry), twisted rebar rods, broken half-sunk
  concrete slabs at the corridor edge (|x| 5.5–11.5) — close-up
  storytelling, route/combat space stays clear, nothing floats.
- Midground: Phase 29 reference dressing (sleepers, pipe stacks,
  sandbags, wire coils, signboards, lamp/window glow, puddles).
- Background (new): transparent smoke columns over the skyline
  (depth-write off), density per theme — factory densest, snow
  faintest, dimmer silhouettes at night.
- Counts quality-scaled (`foregroundCounts`): high 180/70/60/14,
  medium 115/45/38/10, low 55/20/18/6 (shards/rebar/slabs/smoke).

## Cinematic lighting
- `rimLight(theme, night, quality)`: one extra shadowless
  directional opposite the sun — warm dusk rim (final strongest),
  cool moon-rim at night, off on low (UHD 620). Silhouettes now
  separate from fog/skyline instead of flattening into it.
- Existing per-theme bounce fill, hemisphere, ACES exposure,
  colour grade and night searchlights/moon/stars preserved.

## Verification
- Vitest 174/174 (4 new phase31 tests).
- Default build pass, audit 0 FAIL / 1 WARN; release-safe build
  pass, audit 0 FAIL / 0 WARN.
- Screenshots `phase31/factory_day.png`, `factory_night.png`,
  `river_day.png`, `snow_night.png`, `final_dusk.png`,
  `streets_day.png` (SwiftShader software rendering).
- Bench: see below. SwiftShader FPS is NOT UHD 620 FPS:
  NOT MEASURED on owner hardware; manual playthrough pending.

## Bench draw calls (headless SwiftShader)
Bench-end renderer.info (view-dependent, virtual-time headless,
frames=0 so no FPS claim): M1 346, M2 422, M3 317, M4 474,
M5 431, M7 406 draw calls; M6 bench did not complete headless.
These are not directly comparable with Phase 30 spawn-view
numbers; by construction Phase 31 adds exactly 4 instanced
draw calls (shards/rebar/slabs/smoke) and one shadowless light.
