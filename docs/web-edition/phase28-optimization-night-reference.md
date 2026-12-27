# Phase 28 — Graphics Optimization, Night Polish & Reference Dressing

Baseline main `3a1fcd09d637`. Owner explicit consent: sandbox run + push.

## Optimization
- `qualityProfile(quality)`: pixel-ratio cap (low 1 / medium 1.25 / high 1.5),
  shadow map, particle scale, anisotropy, static-merge band, searchlights.
- Static merge band widened 32 → 48 (medium/high), 64 (low): fewer draw calls.
- `shouldCastShadow(radius, corridorDist, quality)`: small (<0.38 m) and
  distant decor no longer pay shadow-map cost; large structures keep casting.
  Contact-shadow discs keep props grounded. Transparent materials depthWrite off.
- Draw calls (headless SwiftShader, renderer.info after physics ready;
  Phase 27 bench → Phase 28): M1 444→256, M2 513→361, M3 358→337,
  M4 511→397, M5 518→383, M6 481→329, M7 549→349.
  Method differs slightly from Phase 27 bench warmup, so treat as
  indicative. UHD 620 FPS: NOT MEASURED.

## Night operations
- Settings toggle "🌙 Night operations" (persisted, sanitized) or `?night=1`.
- `nightLook`: moonlit derivation of each mission look — deep blue sky,
  moonlight sun, readable hemisphere fill, nearer fog, exposure 1.16.
- Sweeping searchlights (2, medium/high; none on low) with additive cones,
  moon disc, fire/lamp light boost ×1.7 at night.

## Reference dressing (owner images, original geometry only)
Owner supplied 8 Gemini reference images (factory exterior/hall/street,
bunker, trench, aerial, night searchlights). Composition/detail matched
with original procedural geometry; no image textures copied:
- Factory/streets: overhead pipe bridge, procedural trucks, hedgehogs.
- Factory: pilaster + broken-window facade rhythm, rusted cross-braced
  sliding doors, shell-hole opening, snapped chimney with jagged rim,
  hall wall pipes + hanging cage lamps, mine carts, boxcar.
- House/final: bunker ceiling pipes, cage lamps, crates, red banner.
- River/encirclement/final: log trench dugout + Maxim-style shield gun.

## Verification
- Vitest 162/162 (4 new phase28 tests).
- Default build pass, audit 0 FAIL / 1 WARN; release-safe build pass,
  audit 0 FAIL / 0 WARN.
- Screenshots: `phase28/factory_day.png`, `phase28/factory_night.png`
  (SwiftShader software rendering; FPS numbers not hardware).
- Manual PC playthrough + UHD 620 benchmark: pending owner.
