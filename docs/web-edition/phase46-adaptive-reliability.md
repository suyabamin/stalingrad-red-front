# Phase 46 — Adaptive Reliability, Campaign Performance, Long Session

Hardens Phase45 adaptive scaling so it can be trusted in a full
campaign session on the owner UHD 620 (~32 FPS measured Phase41).

- Manual override priority: Settings -> Adaptive quality
  Auto / Full locked / Balanced locked / Performance locked
  (levels 0/1/3). Owner lock wins; auto update is a no-op while
  locked. Persisted in save settings, sanitized on load
  (bogus -> auto). Bench JSON reports adaptiveManual.
- Oscillation prevention: reversing direction needs a settle
  period (20s after a downgrade, 12s after an upgrade); each
  reversal widens the hysteresis band (slow 30->36ms, fast
  19->14.5ms over 3 reversals); hard rate cap 4 changes per
  rolling 180s for long sessions. Bench JSON reports
  adaptiveReversals.
- Visual floor: adaptive may never go below 0.7x tier pixel cap,
  1 fog layer, 0.25 rain, 0.6 env, 512 shadow (non-low) —
  `visualFloor`/`respectsVisualFloor` tested for every tier/level.
- Bench reliability: BENCH JSON carries `reliability`
  {reliable, reasons} — rejects <60 frames, p95 spread >3x avg,
  p99 spike >5x avg (hitch/tab switch), missing draw calls.
  Unreliable runs are labelled, not silently trusted.
- Long session: alternating slow/fast load simulation stays
  bounded (level 0-3, <=120 changes/hour worst case, in
  practice far fewer after band widening).

Evidence: tests 252/252 (phase46 6 new), dev + release builds
pass, release audit 0 FAIL/1 WARN, release-safe 0/0.
Headless/SwiftShader is not UHD evidence; manual campaign
playthrough + real FPS NOT MEASURED — owner PC: pull, build tag
`phase46-adaptive-reliability`, Medium + Auto, bench
?mission=1..7&bench=1 and check reliability/adaptive fields.
