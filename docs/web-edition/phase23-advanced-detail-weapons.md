# Phase 23 — Advanced detail + weapons consistency

- Mauser C96 (captured) playable on key 5: CC-BY-4.0 J.AkioHonda pack model
  (already loaded for officers, now also player viewmodel), 10-round mag,
  single fire, own recoil/feel. Officer enemies keep their C96.
- Weapon audit (`weaponAudit`): registry ids == playable ids
  (mosin/ppsh/mp40/tt33/c96), every entry has model+audio+licence,
  TT-33 category corrected smg->pistol, pistols single-fire.
- Per-theme battlefield detail (`themeDetail`): river reeds/crates/rubble,
  streets rubble/crates/barrels, house rubble/crates, factory
  barrels/crates/rubble, encirclement snow rubble/crates/reeds, final +
  pavlov rubble/crates/barrels. Instanced, quality-scaled, edge placement.
- Long-session stability: particle cap 260, tracer cap 90 with disposal
  of oldest; existing dispose() clears timers/listeners/geometry/textures.
- Tests 143/143; default build audit 0 FAIL/1 WARN; release-safe build
  audit 0 FAIL/0 WARN (C96/TT-33/PPSh CC-BY models stay in release).
- Manual PC playthrough + UHD 620 FPS still NOT MEASURED.
