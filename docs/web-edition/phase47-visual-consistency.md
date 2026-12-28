# Phase 47 — Campaign Visual Consistency, Adaptive Acceptance, Hardware Readiness

Audit of M1–M6 (+ Pavlov M7 separate) across Low/Medium/High, day/night,
found and fixed real inconsistencies; no new graphics system added.

## Fixes
- Double grading: High CSS filter stacked on cinematic lighting grade
  (saturation up to 1.28) — capped at 1.18 saturation / 1.08 contrast
  so blacks and uniform colours are not crushed.
- Plain smooth materials were 0.55 metallic (paint/glass/skin read as
  bare metal) — now 0.35 max, 0.18 mid-roughness.
- House interior height-fog opacity 0.07 → 0.04 (haze must not fill rooms);
  interior rain was already 0, snow theme rain 0, final ash — verified.
- Night environment intensity 0.35 → 0.45 for dark-scene consistency.
- Reflection mode renamed `env-fallback-hd` on High — honest: there is
  no planar reflection camera at any tier, puddles are env-mapped.

## New acceptance machinery (pure, tested)
- `missionVisualProfile(theme, quality, night, grade)` aggregates look,
  ground, fog, weather, env, reflection, grade, budget per mission.
- `visualConsistencyAudit()` checks every theme × tier × night:
  exposure envelope, fog range, grade caps, interior/snow weather,
  env intensity, PBR sanity (rubber/masonry non-metal, glass > paint
  reflectivity, armor not chrome), adaptive visual floor. Result: clean.
- `adaptiveMatrix(quality)`: Auto (free, floor at all levels) / Full /
  Balanced / Performance (locked 0/1/3), floor respected in every mode.
  Game now uses `adaptiveModeLevel()` instead of inline mapping.
- `benchRegression(before, after)`: flags avg/p95 frame regression >10%
  or draw-call growth >5%, always reports the adaptive level used.
- BENCH JSON now carries `adaptiveMode`, `grade`, `pixelRatio`,
  `shadowMap`, `fogLayers`, `rainCount`, `reflectionMode` alongside
  Phase45/46 budget + reliability fields.

## Evidence / status
- IMPLEMENTED + AUTOMATED TESTED: tests 259/259 (phase47 7 new).
- Dev + release builds pass; release audit 0 FAIL/1 WARN,
  release-safe 0 FAIL/0 WARN.
- HARDWARE ACCEPTANCE: PENDING OWNER TEST — UHD 620 FPS and manual
  M1–M6 playthrough NOT MEASURED (SwiftShader is not evidence).
  Owner: pull, tag `phase47-visual-consistency`, Medium + Auto,
  bench `?mission=1..7&bench=1`, send BENCH JSON + FPS/screenshot.
