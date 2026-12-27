# Phase 32 — Professional Finishing, Performance Stabilization, Campaign QA

Baseline main `af7b1842ba0b` (Phase 31). Owner consent: sandbox
run + push, full-night loop, reference images as visual target.
Finishing phase: no new decorative systems — make the existing
game cheaper to render and verify the whole campaign surface.

## Performance stabilization (main change)
- Phase 16 merged only `box()` meshes. Pipes, barrels, cones,
  truck/wreck parts and landmark primitives still drew
  individually — that was the main reason M4 benched at 474 calls.
- `mergeStaticScene()` now merges **every** static world mesh:
  it runs right after `buildWorld()`, before squad / enemies /
  interactables / viewmodel exist, so nothing animated can be
  captured. Eligibility (`shouldMergeStatic`): opaque
  MeshStandardMaterial with position/normal/uv, not instanced,
  no morph targets. Transparent smoke/flame/marker, sky-dome
  shader, basic materials and all InstancedMeshes untouched.
- Grouping: material signature (colour/rough/metal/emissive/side,
  textured materials only with themselves) + z-band (quality
  mergeBand) + height band (balloons/skyline tops never join
  ground batches, so raycast/shadow bounds stay tight) +
  indexed/non-indexed separation.
- A batch casts shadows only if a member was big enough to cast
  on its own (`batchCastShadow`, Phase 28 policy at batch level);
  small decor no longer drags a whole band into the shadow pass.
- Merged batches replace members in `solids` (raycast obstruction
  preserved), colliders are data and unchanged, batches are
  `matrixAutoUpdate=false`. Visual result identical by
  construction; triangles unchanged (see bench).
- Bench summary now also reports renderer geometries / textures /
  programs (`FrameStats`), so future phases can see GPU resource
  counts, not only draw calls.

## Bench draw calls (headless SwiftShader, same method both sides)
`?mission=N&bench=1&benchSec=2`, virtual-time headless, frames=0
so no FPS claim. Baseline = Phase 31 build, Phase 32 = this build.

| Mission | Phase 31 | Phase 32 | Δ | Triangles (32) |
|---|---|---|---|---|
| M1 River | 355 | 326 | −29 | 539,526 |
| M2 Streets | 424 | 380 | −44 | 640,591 |
| M3 House | 317 | 298 | −19 | 320,127 |
| M4 Factory | 474 | 405 | −69 | 574,812 |
| M5 Encirclement | 431 | 368 | −63 | 733,661 |
| M6 Final | 392 | 352 | −40 | 652,822 |
| M7 Pavlov | 404 | 385 | −19 | 646,789 |

Every mission down 19–69 calls (−6% to −15%), triangles flat
(view variance only). M6 bench completes (Phase 31 gap closed);
M5 needed a larger virtual-time budget headless. Remaining call
count is mostly instanced detail kinds, loaded-model materials,
enemies/squad/viewmodel and the shadow pass — further cuts need
owner-hardware data to target correctly.

## Campaign QA
- Vitest 180/180 (6 new phase32 tests: merge eligibility,
  material signature, band key, batch shadow policy, bench
  summary fields). Existing campaign/combat/mission suites cover
  progression, checkpoints, weapons, squad, AA, save sanitize.
- Default build pass, audit 0 FAIL / 1 WARN (unknown-licence
  owner models in default build, known). Release-safe build
  pass, audit 0 FAIL / 0 WARN.
- Screenshots `phase32/factory_day.png`, `factory_night.png`,
  `river_day.png`, `snow_night.png` (SwiftShader software
  rendering; factory day visually inspected — buildings, pipes,
  chimneys, viewmodel, squad HUD intact after merge).

## Honest limits
- SwiftShader FPS is NOT UHD 620 FPS: hardware NOT MEASURED,
  manual full-campaign playthrough pending owner PC.
- Draw calls are bench-end view-dependent; spawn-view numbers
  differ. Comparison above is same-method before/after.
- Next step is owner acceptance (pull, play M1–M6 day + night,
  bench JSON on UHD 620), not another graphics phase.
