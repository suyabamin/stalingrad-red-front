# Phase 42 — Owner playtest fixes (2026-12-28)

Owner (new version, 32 FPS on UHD 620): control issue all over,
lagging, plane not flying properly / propeller not spinning, reload
sound not original, 3rd gun (MP40) points sideways.

Root causes + fixes:
- MP40 viewmodel yaw was 0 while pack models lie along +X -> sideways.
  `viewmodelYaw()` per weapon; MP40 now PI/2, muzzle forward. Hip yaw
  0.14 -> 0.07 so guns point forward, not across.
- Real Bf 109 model has no `prop` node (only procedural fallback did),
  so propeller never spun. Visible 3-blade prop + blur disc added at
  nose for both models, spins 70 rad/s. Circuit was ~8 m/s (floating);
  now `planeCircuit()` ~26 m/s with bank.
- Reload: recorded original (mosin_reload/ppsh_reload) played, but synth
  stage tones layered over it. Now recorded reload plays alone at full
  level, reload files load first; synth stages only as fallback.
- Lag/control: HUD React state was sent every frame -> throttled ~15Hz
  (urgent flashes immediate); full-screen CSS colour-grade filter on
  canvas removed below High (expensive on UHD 620); collider boxes
  cached (was allocating per enemy per frame); movement interpolated
  between fixed physics steps (smooth at 30fps); raw mouse
  (unadjustedMovement) where supported.

Evidence: tests 229/229, default build + audit 0 FAIL/1 WARN,
release-safe build + audit 0 FAIL/0 WARN. Screenshot attempt in sandbox
was CPU-starved (dark frame) — NOT claimed. Real FPS/control feel,
plane and MP40 view need owner PC verification. Build tag
`phase42-controls-plane`.
