# Phase 29 — Reference Detail, Colour Grade & Night Quality

Baseline main `87ee9e2bdf22` (Phase 28). Owner explicit consent:
sandbox run + push, full-night loop. Reference: owner-supplied 8
Gemini images (factory exterior/hall/street, bunker, trench dugout,
aerial industrial city, night searchlights) — composition/detail/
colour matched with ORIGINAL procedural geometry only; no image
textures copied.

## Colour grading
- `COLOR_GRADES` per theme (river/streets/house/factory/
  encirclement/final/pavlov): saturation 1.08–1.22, contrast
  1.06–1.11, warmth (sepia, halved in filter), brightness.
  Factory/final warmest (brick + dusk), encirclement coldest.
- Applied as canvas CSS filter (compositor, no extra render pass);
  **low quality = none** for UHD 620 cost. Night grade: cooler
  warmth, +contrast/saturation so fires/searchlights pop.
- Bounce fill directional light (no shadow) so shadow sides read as
  brick/concrete instead of black, day and night.

## Per-mission reference dressing (instanced, 1 draw/kind)
`dressingProfile(theme, quality)`, edge placement |x|>6, no
colliders, routes/objectives unchanged:
- River: mooring bollards, rope coils, lamp glow, puddles, smoke.
- Streets: signboards, wire coils, sandbags, window glow, puddles.
- House: sandbags, lamp/window glow, puddles.
- Factory: rail sleepers, pipe stacks, wire coils, window/lamp
  glow, puddles, smoke puffs.
- Encirclement: fence posts, haystacks, sandbags, ice puddles.
- Final: banner poles, sandbags, wire coils, window glow, smoke.
- Pavlov: lamp glow, signboards, sandbags, window glow, puddles.
Wet puddle sheen discs (low roughness, high env) echo the reference
images' wet mud/cobble reflections; ice tint on encirclement.

## Night quality
- Star field (one Points draw, 180/420/700 by quality), smaller
  moon + soft halo, warm window/lamp glow opacity 0.92 night /
  0.28 day, Phase 28 searchlights retained.

## Bench draw calls (headless SwiftShader, renderer.info, CDP)
Phase 28 → Phase 29 (assets partially loaded on some, indicative):
M1 256→262, M2 361→369, M3 337→345, M4 397→405, M5 383→391,
M6 329→343, M7 349→357. Triangles 54k–80k. Cost is the bounded
dressing kinds (≤7/mission); UHD 620 FPS: NOT MEASURED.

## Verification
- Vitest 166/166 (4 new phase29 tests).
- Default build pass, audit 0 FAIL / 1 WARN; release-safe build
  pass, audit 0 FAIL / 0 WARN.
- Screenshots `phase29/factory_day.png`, `factory_night.png`,
  `river_day.png`, `snow_night.png` (SwiftShader; FPS not hardware).
- Manual PC playthrough + UHD 620 benchmark: pending owner.
