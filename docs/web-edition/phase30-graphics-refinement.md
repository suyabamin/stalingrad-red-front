# Phase 30 — Graphics Refinement (materials, lighting, optimization)

Baseline main `4920385ee8e2` (Phase 29). Owner consent: sandbox
run + push, full-night loop.

## Materials
- `materialProfile(rough)`: plain materials now derive metalness,
  envMapIntensity and bumpScale from roughness; shared procedural
  grunge doubles as bumpMap (no new texture, no extra draw).
  Smooth metal/puddle-like surfaces reflect more; rough
  brick/concrete bumps more and reflects less.
- Textured (CC0) materials use the same envMapIntensity curve.
- `anisotropyFor(quality, max)`: texture anisotropy follows the
  tier (low 4, medium/high 8) instead of always 8 — less texture
  bandwidth on low/UHD 620.

## Lighting
- `lightRig(theme, night)`: per-theme bounce-fill strength
  (factory/final warmest 0.52/0.50, snow/river coolest) and
  hemisphere scale 1.04 day / 0.94 night; night bounce reduced
  to 45% so moonlight + fires keep contrast.
- `shadowProfile(quality)`: high radius 3 / normalBias 0.035,
  medium radius 2 / 0.025 (acne vs peter-panning balance).

## Optimization
- Static merge band widened: medium 48→72m, high 48→64m
  (fewer merged batches; corridor view is mostly forward).
- Renderer created with `stencil:false` (unused buffer dropped).

## Bench draw calls (headless SwiftShader, renderer.info, CDP)
Phase 29 baseline (same session) → Phase 30:
M1 262→258, M2 369→359, M3 343→324, M4 405→395,
M5 391→373, M6 337→324, M7 357→338.
Triangles unchanged (~54k–80k). SwiftShader FPS is NOT UHD 620
FPS: NOT MEASURED on owner hardware.

## Verification
- Vitest 170/170 (4 new phase30 tests).
- Default build pass, audit 0 FAIL / 1 WARN; release-safe build
  pass, audit 0 FAIL / 0 WARN.
- Screenshots `phase30/factory_day.png`, `river_night.png`,
  `snow_day.png`, `final_dusk.png` (SwiftShader).
- Manual PC playthrough + UHD 620 benchmark: pending owner.
