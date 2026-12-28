# Phase 45 — Adaptive Rendering Intelligence + Bench Readiness

Frame-time driven quality scaling with hysteresis, on top of the
Phase44 static budgets. Owner UHD 620 measured ~32 FPS (Phase41);
target is holding that floor, not chasing 60 by destroying look.

- `AdaptiveController` (graphics.ts, pure/tested): EMA frame ms,
  1s windows. Downgrade one level only after 2 sustained slow
  windows (EMA >30ms), upgrade only after 5 fast windows
  (EMA <19ms), 4s/6s cooldowns — mid band holds level, no flap.
- Levels 0-3 (`adaptiveProfile`): pixel-ratio cap x1/0.9/0.8/0.7
  (floor 0.7x tier cap, sharpness preserved), fog layer cap
  all/4/2/1, rain draw-range scale 1/0.7/0.45/0.25, splash off
  at level>=2, env/reflection intensity x1/0.9/0.75/0.6,
  shadow map tier/768/512 at levels 2/3.
- Game applies at runtime with no realloc: setPixelRatio, fog
  visibility, rain geometry draw range, splash visibility,
  scene environmentIntensity, shadow map resize + dispose.
  Console logs `ADAPTIVE <level>` on change.
- Bench readiness: per-mission budgets M1-7 (draw calls
  420-520, triangles 900k, avg 33.3ms, p95 50ms);
  BENCH JSON now carries adaptiveLevel/adaptiveChanges +
  budget/withinBudget/fails. `benchMatrixReadiness` lists
  missions still lacking evidence.

Evidence: tests 246/246 (phase45 6 new), dev + release builds
pass, release audit 0 FAIL/1 WARN, release-safe 0/0.
Headless screenshot not claimed; SwiftShader is not UHD evidence.
Owner PC: pull, Medium, build tag `phase45-adaptive-rendering`;
bench ?mission=1..7&bench=1 — JSON self-judges vs budget and
reports adaptive level reached. Manual playthrough NOT MEASURED.
