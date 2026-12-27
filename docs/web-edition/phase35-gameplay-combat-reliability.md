# Phase 35 — Campaign Gameplay Refinement, Combat Reliability & Full Regression

Baseline: `5cfce72` (Phase 34). Owner asleep, full-night loop, sandbox
run + push authorized. No Godot files touched, no new assets/licences,
no Vercel deploy.

## Real defects found in audit (fixed)
1. **C96 reserve silently dropped (major).** Five playable weapons but
   reserve caps / checkpoint / interact tuples were 4-wide, so every
   objective completion, ammo pickup, ammo crate and checkpoint erased
   the Mauser C96 (key 5) reserve. Now `Reserve5` end-to-end
   (`gameplay.ts`, `presentation.ts`, `Game.ts`); ammo crate +30 and
   objective refill +30 include C96; legacy 4-slot data is padded safely.
2. **Switching during reload was blocked.** Now switching cancels the
   reload (no ammo gained) — standard FPS behaviour, no soft-lock feel.
3. **Enemies fired the instant LOS opened.** `burstStep` drained the
   cooldown to zero while no target was visible. Cooldown now floors at
   0.35 s without a visible target = reaction time, fairer combat.
4. **Sprint-fire was as accurate as standing.** `spreadFactor`: ADS
   0.35×, crouch 0.7×, moving 1.5×, sprinting 2.6×.
5. **Double-kill counting** possible if player+ally/artillery finished
   the same enemy in one frame. `killEnemy` is now idempotent.
6. **Respawn kept stale weapon state** (reload timer, pending switch,
   ADS, damage flash). `respawnAtCheckpoint` resets them.

## Regression coverage
- New `phase35.test.ts` (6 tests): reserve-5 integrity, checkpoint C96
  preservation, ammo-crate/gate, burst reaction time + discipline,
  spread ordering. Phase 20/21 tuple expectations updated to 5 slots.
- Full suite: **194/194** (34 files). Default build + audit
  **0 FAIL / 1 WARN** (known UNKNOWN-licence owner assets);
  release-safe build + audit **0 FAIL / 0 WARN**.

## Evidence / limits
- Screenshots: `workspace/your_files/stalingrad-web/phase35/`
  (factory day/night, river, final) — SwiftShader software rendering,
  HUD FPS is not real.
- IMPLEMENTED / AUTOMATED TESTED / BROWSER TESTED (headless load).
- MANUAL GAMEPLAY TESTED: NOT MEASURED. HARDWARE (UHD 620): NOT MEASURED.
  Owner PC bench + full campaign playthrough remain the acceptance gate.
