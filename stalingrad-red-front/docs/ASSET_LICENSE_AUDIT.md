# Asset License Audit — Stalingrad: Red Front

Date: 2026-12-25 (Phase 3, finalized Phase 5). Rule: an asset with unknown source, author or
license is **not production-approved**. It stays in the repository for
reference only, gated off, until provenance is recorded here with evidence.

## Production assets in use

| Asset | Origin | License | Status |
|---|---|---|---|
| Weapon viewmodels (Mosin, PPSh) | Original procedural code, `weapon_base.gd` | Project's own | APPROVED |
| German soldier visual | Original procedural code, `enemy_controller.gd` | Project's own | APPROVED |
| Battlefield graybox/props | Original procedural code, `battlefield.gd` | Project's own | APPROVED |
| All production audio: Soviet Mosin/PPSh fire+reload, dry click, masonry impact, German fire/reload, footsteps, landing, wind, artillery, distant battle | Original synthesized audio, `synth_audio.gd` | Project's own | APPROVED |
| Environment materials/textures | Procedural `.tres` in `resources/` | Project's own | APPROVED |
| UI, HUD, menus | Original code | Project's own | APPROVED |

## Gated off — provenance unresolved (UNKNOWN)

These files exist in the repo but production code no longer loads them.
`GLTFAssetLoader.UNVERIFIED_ASSETS_ENABLED = false` enforces the gate.

| Asset | Path | Problem | Replacement |
|---|---|---|---|
| German soldier model | `assets/library/characters/german/wehrmacht_soldier/` | Source/author/license not recorded | Procedural soldier |
| Panzer I | `assets/library/vehicles/tanks/pzkpfw_i_ausf_a/` | Not recorded | Graybox prop (Phase 5 polish) |
| Crashed Hs 129 | `assets/library/vehicles/destroyed_vehicles/crashed_hs129/` | Not recorded | Graybox prop |
| City ruins facade | `assets/library/environment/rubble/city_ruins_environment/` | Not recorded | Procedural ruins |
| Stick grenades pack | `assets/library/weapons/german/` | Not recorded | Procedural crate |
| Mosin/PPSh downloaded models, arms rig | `assets/all_assets/`, testing scenes | Not recorded; PPSh item-level provenance unresolved | Procedural viewmodels |
| Environment recordings (wind/artillery/battlefield wav) | `assets/audio/environment/` | Source not recorded | Synthesized ambience |
| Sign003 texture set | `assets/library/props/street_objects/` | Source not recorded | Not used in production |

## Resolved in Phase 5 (release gate)

- Soviet weapon sounds: downloaded recordings removed from production.
  `mosin_nagant.tres` / `ppsh_41.tres` carry no audio streams;
  `WeaponBase._synth_stream()` routes every slot to original synthesized
  audio in `scripts/core/synth_audio.gd` (verified in
  `phase5_final_check`: 48 passed, 0 failed).
- Environment recordings: removed from `phase_5c_soundscape.tscn`;
  the soundscape script assigns synthesized wind/artillery/battle only.
- Gated GLTF props (Hs 129, Panzer I, ruins, grenade crates) replaced in
  Mission 01 by original procedural silhouettes; the gate stays off.
- Windows export preset excludes `assets/all_assets/`, `assets/library/`,
  `assets/audio/` and testing scenes/scripts, so unknown-provenance files
  are not shipped in the build.

## Still to resolve (not shipped, not loaded)

| Asset | Path | Note |
|---|---|---|
| StG 44 (testing prototypes only) | testing scenes | Reported CC BY by TastyTony in chat history; not verified in repo, not used in production, excluded from export. |

## How to approve an asset

Record here: file path, source URL, author, license name + version,
attribution text required, date downloaded, and any modifications.
Only then may `UNVERIFIED_ASSETS_ENABLED` be revisited for that asset —
preferably per-asset, not globally.
