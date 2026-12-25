# Phase 14 Master Overhaul Report (local only, not pushed)

Baseline: Phase 13 main 297c4721 (verified in working copy; phase13 check
22/23 on first run, 1 flaky fail not reproduced on rerun grep).

## VERIFIED (implemented + automated check passed, Godot 4.8)
- Per-mission Volga sky/weather: procedural overcast sky, fog, filmic
  tonemap, desaturation, sun colour, ash/snow precipitation per mission.
- Frontline positions: Soviet sandbag lines, trench revetment, medical
  post (red cross), radio post + antenna; German MG-nest sandbags,
  barbed wire, anti-tank hedgehogs.
- Battlefield activity director: telegraphed artillery (callout, warning
  marker, 1.6s delay, impact away from player), scripted distant T-34
  silhouette patrolling flank.
- Squad expansion: Volkov + Sgt. Orlov (leader), Cpl. Petrov (DP-27,
  fast fire), Pvt. Sokolov (medic heals player when hurt and near).
  Commands: F hold/follow, H regroup. Formation offsets.
- Player F1 grenades (G): throw arc physics, 2.2s fuse, explosion
  flash/dust/sound, radius damage to enemies, reduced self-damage.
- Difficulty Recruit/Soldier/Veteran in Settings (persisted), tuning
  enemy damage/spread/detection; enemy role variety marksman/grenadier
  assigned on spawn in addition to officer/MP40/rifleman.
- Audio buses: PlayerWeapons, EnemyWeapons, Explosions, Environment,
  Aircraft, Vehicles, Squad, UI (created at startup).
- Side objective: secure field radio -> +2 grenades, heal, callout.
- Phase 14 check: 14/14 pass. Screenshots in
  workspace/your_files/stalingrad-phase14/.

## DONE (implemented, manual PC verification pending)
- All above in real gameplay view, audio mix, balance, UHD 620 fps.

## TODO / BLOCKED (honest remaining master-prompt items)
- TODO: new downloaded vehicle/building/character models (T-34/KV-1/
  Panzer III-IV/StuG, Ju 87/He 111, MG34/DP-27 models) — only verified
  CC0/CC-BY sources acceptable; none integrated this pass, procedural
  silhouettes used instead. No paid assets purchased.
- TODO: 12 distinct enemy classes, full squad dialogue/voice, weapon
  pickups (SVT-40/PPS-42/TT-33/Kar98k), controllable tanks, interior
  mission expansion, baked lighting/LOD pass, subtitle/accessibility UI.
- BLOCKED: real UHD 620 60fps confirmation and manual play balance —
  needs owner's PC. Windows zip rebuilt with Godot 4.7.2 templates
  (4.8 templates not installed in sandbox).
- Note: StG 44 remains from earlier phases; per historical rule it is a
  fictionalized/late-war item for 1942 Stalingrad, not standard issue.
