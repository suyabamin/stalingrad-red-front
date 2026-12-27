# Phase 36 — Final Gameplay Polish, Audio-Visual Integration, Edge-Case Closure & RC Preparation

Baseline: `243e21c` (Phase 35). Owner asleep, full-night loop, sandbox
run + push authorized. No Godot files touched, no new assets/licences,
no Vercel deploy.

## Edge cases found in audit (fixed)
1. **Audio voice pile-up.** Recorded samples were only time-throttled
   (45 ms); auto fire + many enemies could stack unbounded WebAudio
   sources. Now `canStartVoice` caps 6 voices per sample / 24 total,
   released on `onended`; capped plays do not fall through to synth.
2. **Audio dispose leaked state.** Buffers, throttle map and the wind
   loop source survived `dispose()`. All cleared/stopped; volume is
   clamped (`clampVolume`, NaN-safe) and sample gain bounded.
3. **Weapon audio routing was ad-hoc.** MP40/TT-33/C96 all used the
   rifle sample at rifle gain. `WEAPON_AUDIO` gives every playable
   weapon explicit fire/reload routing; pistols pitched up (TT-33
   1.35×, C96 1.25×) and quieter than the Mosin.
4. **Empty-magazine spam.** Holding fire with 0 ammo + 0 reserve
   dry-clicked every 0.3 s and attempted futile reloads.
   `dryFireAction` splits fire/reload/no-ammo: no-ammo shows
   "No reserve ammo — find an ammo crate (gold ring, E)", longer
   cooldown, semi-auto trigger released.
5. **Particle/tracer material leak.** Cap-eviction and expiry disposed
   geometry only; `PointsMaterial`/`LineBasicMaterial` now disposed on
   every path (long-session GPU program/material growth).
6. **Feedback consistency.** Kill hitmarker is longer than a hit
   (`hitmarkDuration`, still exactly once via idempotent `killEnemy`)
   with a kill-confirm tone; weapon switch now has a click so the
   lower-swap-raise animation has matching audio.

## Regression coverage
- New `phase36.test.ts` (6 tests): weapon-audio routing for all five
  weapons, pistol pitch ordering + fallback, voice caps, volume
  clamp, dry-fire states, hitmarker durations.
- Full suite: **200/200** (35 files). Default build + audit
  **0 FAIL / 1 WARN** (known UNKNOWN-licence owner assets);
  release-safe build + audit **0 FAIL / 0 WARN**.

## Evidence / limits
- Screenshots: `workspace/your_files/stalingrad-web/phase36/`
  (SwiftShader software rendering, 0 console errors; this sandbox run
  was CPU-starved and Rapier physics/HUD did not come up before
  capture, so frames show the pre-physics spawn view — not a gameplay
  claim).
- IMPLEMENTED / AUTOMATED TESTED / BROWSER TESTED (headless load).
- MANUAL GAMEPLAY TESTED: NOT MEASURED. HARDWARE (UHD 620):
  NOT MEASURED. Phase 37 = release candidate & owner acceptance:
  full M1–M6 playthrough + UHD 620 bench on the owner PC.
