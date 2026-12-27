# Phase 33 — Final Detail, Static Validation, Gameplay Polish

Baseline main `845b17285f1a` (Phase 32). Owner consent: sandbox
run + push, full-night loop. Last big environment-detail phase;
next is release acceptance on owner hardware.

## Final detail
- Shell-crater rims + scorch centres (`craterProfile` per theme,
  quality-scaled counts, rim colour follows ground recipe — ash
  city, pale snow steppe): two instanced draws total, corridor
  centre clear so routes/objectives are never obstructed.

## Static geometry validation (core)
- `mergeStaticScene()` now counts meshes/triangles before and
  after merging and validates with pure `mergeValidation()`:
  merging must preserve triangles exactly and never increase
  mesh count — any delta means a lost/duplicated batch.
- Result logged as `STATIC_MERGE {...}` and carried in bench
  JSON (`mergeOk`, `meshesBefore`, `meshesAfter`).
- Measured (headless): M2 519→108, M3 407→112, M4 540→126,
  M5 300→96, M7 492→112 meshes, `mergeOk:true` every mission
  benched — collision (data colliders) and raycast solids were
  already preserved by Phase 32 construction.

## Gameplay polish
- Low-health vignette (`lowHealthVignette`): pulsing red edge
  below 35 HP, deepening toward death; damage flash remains the
  per-hit cue. Pure CSS, no render cost.

## Bench draw calls (headless SwiftShader, same method)
| Mission | Phase 32 | Phase 33 | mergeOk |
|---|---|---|---|
| M1 River | 326 | not captured* | — |
| M2 Streets | 380 | 384 | true |
| M3 House | 298 | 300 | true |
| M4 Factory | 405 | 407 | true |
| M5 Encirclement | 368 | 368 | true |
| M6 Final | 352 | not captured* | — |
| M7 Pavlov | 385 | 385 | true |

+0–4 calls is the two crater instanced draws (view-dependent).
* M1/M6 bench did not finish headless in 3 attempts (physics-ready
gate under virtual time); not claimed. Frames=0 headless, no FPS
claim; UHD 620 NOT MEASURED, manual playthrough owner-pending.

## Proof
- Vitest 184/184 (4 new phase33 tests). Default build + audit
  0 FAIL / 1 WARN; release-safe build + audit 0 FAIL / 0 WARN.
- Screenshots `phase33/factory_day.png` (visually inspected:
  factory, craters/rubble, viewmodel, squad HUD intact),
  `factory_night.png`.
