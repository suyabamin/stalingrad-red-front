# Phase 19 — Professional Combat Polish (local, not pushed)

## Weapon positioning / recoil / reload
- Per-weapon feel profiles (`WEAPON_FEEL`): hip/ADS viewmodel placement
  (ADS centred per weapon), recoil kick/side/recovery, sway, bob, switch time.
- Recoil is now a spring (impulse + recovery), camera pitch + roll + viewmodel
  kick; Mosin kicks ~3x PPSh/MP40, ADS reduces kick.
- Mouse-look sway, distance-based bob, sprint weapon dip, shell-casing eject.
- Reload: staged pose (dip/cant deepest at mag-out) with stage-synced audio
  clicks (mag-out / mag-in / bolt) driven by the reload timer, not setTimeout.
- Weapon switch: lower -> swap at midpoint -> raise animation; firing blocked
  mid-switch; switch during reload still blocked.

## Enemy LOS / cover / no wall shots
- LOS now tests segment vs collider AABBs (placed-asset colliders included)
  plus mesh raycast; low cover below both eye lines does not block.
- Enemies pick the nearest *visible* target (player or ally) — a walled-off
  target is never shot; patrol no longer faces the player through walls.
- Cover discipline: periodically pick a cover point (behind tall colliders,
  scored), move to it, peek/strafe there; advance only with no LOS.
- Burst discipline: MP40 variant 4-round bursts + reload pause, rifleman
  single shots + bolt pause; hit flinch interrupts firing briefly.
- Muzzle flash/tracer originate at the rifle, not a body offset.

## Squad follow / navigation
- Allies engage nearest *visible* enemy (walled-off nearest no longer blocks
  engaging a visible one); no wall shots.
- Follow steering routes around blocking walls (waypoint), catch-up speed
  scales with distance, separation so allies never block the player/each
  other, floor following for Mission 3 stairs, spatial-panned ally fire audio.

## AA full sequence
- State machine: idle -> manned -> firing -> overheated/reloading -> exit,
  unit-tested end to end. 60-round magazine, heat build-up, overheat lockout
  until cooled, 2.2s reload.
- While manning: movement + personal weapon locked, viewmodel hidden, camera
  at the gun, lead marker (◇ ring at predicted plane position) shown, HUD
  AA ammo + heat bar, distinct AA shot audio, plane engine loop with
  distance gain/pitch (stops on crash/dispose).

## Audio sync
- Stereo pan by relative bearing for enemy/ally shots, distance gain.
- Reload stage clicks synced to animation; kill = thud (was explosion);
  plane engine loop; timers tracked and cleared on dispose.

## VFX
- Impact hit-spark sprite, shell casings, crash wreck fire + smoke column.
- Fire sprites now placed per mission theme (no floating fires where no
  barrel/furnace exists; none indoors in Mission 3).

## HUD
- Dynamic 4-tick crosshair (spread grows with recoil/fire, tightens in ADS),
  objective direction arrow + distance, weapon slots 1/2/3 with active
  highlight, reload % + bar, low/empty ammo colour, plane HP bar, AA
  ammo/heat. Persistent control hint unchanged.

## Mission validation
- Automated: all 7 missions objectives in bounds, enemy counts sane, AA
  missions = 1/5/6/7 only. Headless browser Mission 1 + 4 render verified
  (VFX_READY, 0 console errors in capture), screenshots phase19/.

## Tests / builds
- Vitest 122/122 (11 new Phase 19 tests).
- Default build + audit:release 0 FAIL / 1 WARN (UNKNOWN owner assets).
- Release-safe build + audit:release-safe 0 FAIL / 0 WARN.

## Honest limits
- Manual pointer-lock playthrough + UHD 620 FPS still NOT MEASURED (owner PC).
- Squad/enemy models remain static (procedural bob/flinch, no skeletal anim).
- Not committed/pushed — owner word required.
