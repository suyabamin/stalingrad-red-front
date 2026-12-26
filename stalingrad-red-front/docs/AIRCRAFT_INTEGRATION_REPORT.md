# Aircraft Integration Report

## What was integrated

- **Campaign strafing aircraft (Missions 1–6):** the two uploaded
  Bf 109 models alternate as the two strafing fighters in the
  existing `enemy_plane.gd` system (banked steering, dive/strafing
  bursts, damage smoke, crash + wreck fire unchanged). F-2 propeller
  blades spin via a `Prop` pivot; second Bf 109 keeps the prop disc.
- **Mission 7 player aircraft:** uploaded Soviet fighter with interior
  replaces the procedural Yak-1 visual; existing cockpit gauges,
  gunsight, flight model, taxi/takeoff/landing, weapons and HUD are
  unchanged. Wingmen use the same Soviet model; German AI uses both
  Bf 109 variants. Parked fighters stay procedural for performance.
  Procedural fighter remains the fallback if a GLB fails to load.
- **Zeppelin airship:** new `scripts/air/zeppelin.gd` — drifts high
  over campaign missions (via `air_director.gd`) and Mission 7, wind
  drift + bob/sway, shootable (AA/rifle/Fliegerfaust via the
  `enemy_planes` group), damage smoke, fire, slow descent, burning
  wreck. It is a rigid airship, so no tether.

## Optimization

Derived copies in `assets/library/derived/aircraft/`:
`bf109_f2.glb` (68k tris, 4K→1K textures), `bf109_second.glb`
(7.1k tris, 1K), `soviet_fighter.glb` (35.9k tris after stripping
backdrop/blob, 1K), `zeppelin.glb` (11.1k tris after stripping
ground/trees and decimating gondolas, 512 textures).

Honest limitation: quadric decimation destroyed UVs (models rendered
white), and the UV-preserving meshoptimizer path segfaulted in the
sandbox, so fighter geometry was kept at source density and only
textures were reduced. The F-2 at 68k tris is the heaviest single
aircraft; if UHD 620 frame rate suffers, decimate it with a
UV-preserving tool (e.g. Blender Decimate with UVs) before shipping.

## Tests actually executed (Godot 4.8, sandbox software rendering)

- `aircraft_integration_check.gd`: 14/14 — all four models load,
  spans ~10 m, prop pivots present, zeppelin ~44 m without ground
  plane, Mission 7 player/German AI use downloaded models, zeppelin
  damage/smoke/death.
- Screenshots: lineup, Mission 7 airbase/cockpit/dogfight
  (`workspace/your_files/stalingrad-aircraft/`).
- Regression: Mission 7 check and Phase 12 air check re-run (see
  commit message / task report for counts).

NOT TESTED: real UHD 620 FPS, manual flight feel with the new model,
cockpit eye position against the model's interior on the owner's PC.

## License

All four models: license UNKNOWN, no source recorded. Integrated at
owner instruction; verify or replace before commercial publishing.
