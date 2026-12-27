# Phase 21 — Mission Gameplay (local only, not committed/pushed)

## Encounter variety
- `web/src/game/gameplay.ts`: one distinct encounter beat per objective in
  every mission (landing/ambush/crossfire/defense/flank/strongpoint/
  stairwell/hall/trench/assault/final), each with alert range, initial
  patrol/combat state, spawn spread and cover bias. HUD + briefing show
  the current encounter label.
- Role composition (`roleForEncounter`): no officer/marksman in the first
  objective; at most one officer and one marksman per objective; assault
  share rises on flank/assault beats, riflemen hold defenses.

## Difficulty (Settings, persisted in save)
- Recruit / Soldier / Veteran scale enemy HP, damage, hit chance, player
  regen, ally damage and checkpoint heal. Old saves migrate to Soldier;
  invalid values sanitize to Soldier.

## Interactions audit — no bypass
- `canUseInteract` gate: dressing/ammo not consumed at full health/reserve;
  radio artillery only with enemies alive AND player within 38 m of the
  objective; field phone only when squad hurt/holding.
- Reserve ammunition capped (`RESERVE_CAPS`) across crates, pickups and
  objective grants. Artillery damage capped (70/35) — never one-shots a
  full-HP enemy, so an objective cannot be cleared by radio alone.

## Checkpoints + squad regroup
- Checkpoint saved at mission start and on each objective completion
  (position/yaw/health/ammo/reserve/kills/ally HP); completion revives
  downed allies and regroups the squad. Death screen offers
  "Respawn at Checkpoint N/M" (restores state, re-spawns only that
  objective's enemies via Rapier teleport) or full retry.
- Key **G** regroup: far/stuck allies rejoin in formation beside the
  player, nearby allies form up, downed allies wait for checkpoint.
  **F** hold/follow unchanged.

## Transitions cleanup
- `Game.dispose()` now also clears pending timers (artillery), removes the
  contextmenu listener, disposes cached textures, exits AA/ADS state.
  Mission transitions already dispose the previous Game in App.

## Verification
- Vitest 134/134 (6 new phase21 tests). Default build + audit
  0 FAIL / 1 WARN (UNKNOWN-licence owner assets, unchanged).
  Release-safe build + audit:release-safe 0 FAIL / 0 WARN.
- Headless Chromium screenshots: menu, Mission 1, Mission 6
  (SwiftShader software rendering — FPS shown is NOT UHD 620).
- NOT MEASURED: owner-PC manual playthrough, real UHD 620 FPS,
  checkpoint respawn feel, difficulty balance in hand.
