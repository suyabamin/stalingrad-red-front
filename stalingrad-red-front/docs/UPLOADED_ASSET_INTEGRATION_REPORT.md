# Uploaded Asset Integration Report — Characters

Owner-uploaded character assets integrated into gameplay (missions 1–6).
Thumbnails were rendered and inspected before integration; scale, facing
and arm pose below are measured, not guessed.

## Character table

| Asset (source) | Thumbnail finding | In-game role | Integration | License |
|---|---|---|---|---|
| `incoming_downloads/german_soldie/LowpolySoldier/LowpolySoldier.fbx` + `LowpolySoldier_Texture.png` | Black-uniform soldier, Stahlhelm, cross-strap, plain red armband, T-pose; 49-bone Mixamo-style rig, 0 animations, 1.78 m, feet at origin, faces +Z | Enemy variant (`visual_variant = "lowpoly"`, rifleman/MP40 roles) | `GLTFAssetLoader.instantiate_lowpoly_soldier()` (texture applied, turned to -Z); T-pose arms clipped in shader (`|x| > 0.235`, y 1.05–1.65) so the armband is not shown in game; holding arms + STG 44/MP40 overlay, canvas pouches for contrast, uniform tint lifted | **UNKNOWN** — no license file in repo. Integrated at project owner's explicit instruction; verify source/license or replace before commercial release |
| `ww2_panzergrenadier_2k_cc0.glb` → derived `assets/library/derived/integrated/panzergrenadier.glb` | Field-grey German soldier, camo helmet cover, belt pouches, A-pose; static, no skin/animations in derived GLB, 95.6 units tall (centimetre-scale), faces +Z | Enemy **assault** variant (new role: 95 HP, MP40 bursts of 5, faster) | `instantiate_panzergrenadier()` scales 0.018822 → 1.80 m; A-pose arms clipped in shader (`|x| > 12.5`, y 38–82 local units); holding arms + procedural MP40, assault pack/bedroll | CC0 per filename; source URL not recorded — verify before commercial release |
| `zorynka__the_red_star_sentinel.glb` → derived `assets/library/derived/integrated/red-star-sentinel.glb` | Soviet soldier in long greatcoat + ushanka, long hair, rifle already held diagonally across the chest; static, 1.90 m, centred on origin, faces +Z | Friendly guard NPC "Zorynka – Red Star Sentinel" in every mission 1–6 (was a Mission 6 statue prop; prop placement removed) | `instantiate_red_star_sentinel()` scales 0.9476 → 1.80 m, feet at y=0; baked rifle pose kept (no duplicate rifle/arms), muzzle flash/light at barrel tip; guard mode in `teammate_controller.gd`: posts ahead-left of the player each objective, aims and fires support (14 dmg, 2.4 s, 30 m — deliberately weaker than Volkov so she cannot clear an encounter alone), can be wounded/killed, rejoins next objective | **UNKNOWN** — no license file in repo. Integrated at project owner's explicit instruction; verify or replace before commercial release |
| `incoming_downloads/first_person_arms/fps arms/FPS ARMS RIG 1.fbx` + `new_diff.png` | Bare forearms/hands, open flat hands spread 1.16 m apart, no sleeves; 62-bone rig, 0 animations | **Not used as the player viewmodel** (see below); loader kept | `instantiate_fps_arms()` verified loading (62 bones, textured). Player grip hands (procedural, sleeved, on measured Mosin/PPSh grip points) verified visible in the viewmodel and in the Mission 1 screenshot | **UNKNOWN** — no license file in repo |
| Wehrmacht soldier (existing) + Pvt. Volkov (existing CC0 teammate) | Unchanged | Enemy officer/rifleman/MP40 visual; following teammate | Unchanged; arm-clip shader generalised to per-model bounds | CC-BY / CC0 as before (see `ASSET_LICENSE_AUDIT.md`) |

## Why FPS arms are not the viewmodel

The uploaded rig is bare skin with no sleeves and open hands 1.16 m apart;
the Mosin grip points are ~0.47 m apart along the rifle, so no rigid
transform puts both hands on the grips, and posing the 62-bone rig would
still leave bare winter arms. The existing sleeved grip hands sit on
measured grip points and read better in game. The FPS-arms asset itself
loads and renders (thumbnail + check), so it can be revisited if a
sleeved/posed version is uploaded.

## Distribution (missions 1–6)

`MissionEncounterManager.SPAWN_TABLES` assigns `[role, visual]` by spawn
order per mission. Every mission fields all three enemy models
(Wehrmacht, LowpolySoldier, panzergrenadier assault) within the first
four spawns; assault is always the panzergrenadier. The sentinel guard
NPC and Volkov accompany the player in all six missions.

## Verification

- `scenes/testing/character_integration_check.tscn` — 38 checks:
  loader variants + measured heights, FPS arms rig, visible grip hands,
  mission 1–6 distribution, enemy variants with holding arms, assault
  stats, sentinel guard post + firing + damaging a target.
- `scenes/testing/character_integration_screenshot.tscn` — lineup of all
  five characters, Mission 1 player view, sentinel guard post.
- Regressions: asset integration, teammate, phase 13, missions and
  direction/unlock checks (see commit messages / task report).

## Limitations

- All three uploaded characters are static (no walk/fire animations in
  the derived/FBX files); movement uses the existing procedural
  bob/tilt and holding-arms overlays, like the Wehrmacht/Volkov models.
- LowpolySoldier skeleton posing was tried and rejected: hands could
  not reach the rifle grip + handguard simultaneously, so the proven
  clip + holding-arms approach is used.
- Sentinel rifle is part of the model; muzzle flash position is
  approximate and the whole body turns to aim.
- Licenses flagged UNKNOWN above are **not** commercial-release
  approved.
