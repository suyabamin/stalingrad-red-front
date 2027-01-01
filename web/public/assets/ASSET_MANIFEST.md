# Web Edition Asset Register (visual production, 2026-12-27)

Originals untouched in the Godot asset library; web derivatives are copies
under `web/public/assets/`. No commit/push/deploy for this pass.

## Integrated — CC BY 4.0 (attribution in in-game Credits)
| Asset | Author / source | Original | Web derivative | Usage |
|---|---|---|---|---|
| WW2 German Wehrmacht Soldier | Tactical_Gamer, Sketchfab | `assets/library/characters/german/wehrmacht_soldier/` (license.txt verified in repo audit) | `models/wehrmacht_soldier.glb` (1.1 MB, derived/opt) | Enemy soldier all missions (static, unrigged; procedural bob/death) |
| City Ruins Environment | falk lochmann, Sketchfab | `assets/library/environment/rubble/city_ruins_environment/` | `models/city_ruins.glb` (1.4 MB) | Ruined facades both street sides, all missions |
| low-poly Pz.Kpfw. I Ausf. A | D_U, Sketchfab | `assets/library/vehicles/tanks/pzkpfw_i_ausf_a/` | `models/panzer_i.glb` (208 KB) | Tank wreck landmark (replaces procedural tank) |
| Low Poly Hs-129 | PolyDucky, Sketchfab | `assets/library/vehicles/destroyed_vehicles/crashed_hs129/` | `models/crashed_hs129.glb` (226 KB) | Crashed plane landmark |

License: https://creativecommons.org/licenses/by/4.0/ — commercial use and
modification allowed with attribution (Credits screen).

## Integrated — CC0 1.0 Poly Haven (polyhaven.com, no attribution required)
Textures downloaded 1K from dl.polyhaven.org, downscaled to 512px JPEG
derivatives in `textures/` (836 KB total): broken_brick_wall (Amal Kumar),
cracked_concrete_wall, rubble, road_damaged, damaged_plaster, factory_brick,
burned_ground_01 — diffuse + OpenGL normal, applied to buildings, ground,
street and rubble with repeat wrapping.
Props (existing derived GLBs from Poly Haven 1K packages) in `models/`
(~2.9 MB), placed along street edges all missions: `concrete_road_barrier.glb`,
`cannon_01.glb`, `ammo_box.glb`, `wooden_military_crate.glb`,
`metal_jerrycan_green.glb`, `barrel_03.glb`.

## HOLD — not used (license/provenance unresolved)
| Asset | Reason |
|---|---|
| Mosin-Nagant model (56 MB) | No license.txt in repo |
| FPS arms rig | No license.txt |
| Recorded weapon/ambience audio | Exact per-file license not recorded; synthesized audio kept |
| Aircraft downloads (Bf 109 / Soviet fighter / Zeppelin) | License UNKNOWN in repo audit; not integrated in web |
| PPSh-41 (WW2 weapons pack, J.AkioHonda, CC BY 4.0) | License is fine, but the isolated derivative `ppsh_41_prototype.gltf` references external `scene.bin` not present in this sparse clone; integrate when full pack is available |
| Vefects / Pyrolux VFX packs | Redistribution restrictions; not used |

## Missing / remaining
Rigged+animated soldier (current model static), licensed Mosin/PPSh viewmodels,
Soviet soldier, interior rooms, KTX2 texture compression, LODs.
No Google Maps imagery or tiles are used.

## Integrated Phase 12 — owner-uploaded assets (owner instruction 2026-12-28)
Owner explicitly instructed using their uploaded 3D assets in web missions.
Web copies = optimized derivatives from
`assets/library/derived/integrated/opt/` (originals untouched), placed in
every outdoor mission. **Licence warning:** except panzergrenadier (CC0 per
Godot integration report), these downloads have **licence UNKNOWN** in the
repo audit (no licence.txt). Integrated for this personal project at owner
instruction; **verify source/licence or replace before any commercial or
public release.**

| Web derivative | Size | Usage | Licence |
|---|---|---|---|
| `models/t34.glb` | 284 KB | T-34 wreck landmark | UNKNOWN ⚠ |
| `models/panzer_iv.glb` | 277 KB | Panzer IV wreck landmark | UNKNOWN ⚠ |
| `models/pillbox.glb` | 177 KB | Pillbox cover landmark | UNKNOWN ⚠ |
| `models/car_wreck.glb` | 165 KB | Car wreck | UNKNOWN ⚠ |
| `models/rubble_pile.glb` | 171 KB | Rubble piles | UNKNOWN ⚠ |
| `models/wall_brick.glb` | 128 KB | Brick wall section | UNKNOWN ⚠ |
| `models/lamppost.glb` | 68 KB | Lampposts | UNKNOWN ⚠ |
| `models/barrel_fire.glb` | 82 KB | Burning barrel | UNKNOWN ⚠ |
| `models/panzergrenadier.glb` | 2.3 MB | Alternate enemy model (every 2nd enemy) | CC0 (Godot report) |
| `models/red_star_sentinel.glb` | 647 KB | Friendly guard at spawn | UNKNOWN ⚠ |

## Phase 16 — release-safe build (2026-12-28)
`npm run build:release` excludes the 9 UNKNOWN-licence models above
(t34, panzer_iv, pillbox, rubble_pile, wall_brick, car_wreck, lamppost,
barrel_fire, red_star_sentinel) from runtime loading AND from dist/;
original procedural replacements stand at the same positions.
`npm run audit:release-safe` verifies exclusion (0 FAIL, 0 WARN).
Default build is unchanged (owner instruction, warning above stands).


## Phase 18 combat assets (owner uploads)
- `mp40.glb` — MP 40 model (owner upload, derived/integrated) — licence UNKNOWN, excluded from release-safe build.
- `soviet_fighter.glb` — Soviet Yak fighter (uploaded vintage fighter, mint.gg) — CC0 per Godot asset audit; player + wingmen in Mission 8 dogfight.
- `bf109.glb` — Bf 109 fighter (owner upload, derived/aircraft) — licence UNKNOWN, excluded from release-safe build (procedural fighter instead).
- `mosin_viewmodel.glb` — Mosin-Nagant viewmodel (owner upload) — licence UNKNOWN, excluded from release-safe build.
- `anti_aircraft_gun.glb` — AA gun emplacement (owner upload) — licence UNKNOWN, excluded from release-safe build.
- `soviet_teammate.glb` — Red Army male teammate "Pvt. Volkov" — CC0 1.0 mint.gg WWII Soldier per Godot integration report; shipped in both builds.
- `red_star_sentinel.glb` — Red Army female sentinel "Zorynka" — licence UNKNOWN (already listed above), procedural replacement in release-safe build.
- `assets/audio/*.ogg` — owner-uploaded recorded weapon/ambience sounds, licence UNKNOWN, stripped from release-safe build (synthesized fallback).
- `assets/vfx/*.png` — threefx fire/explosion/smoke/hit-spark sprite sheets, CC0 1.0 (LICENSE file alongside). Vefects/Pyrolux packs NOT used (licence forbids redistribution).

## Phase 22 weapons-pack extracts (CC-BY-4.0)
Extracted from owner-uploaded `ww2_weapons_pack` (J.AkioHonda, "WW2 Low Poly
Weapons Pack", Sketchfab, CC-BY-4.0 — author must be credited; credit in
game Credits screen). Shipped in BOTH builds (licence verified):
- `ppsh41.glb` — PPSh-41 + drum magazine, player viewmodel (key 2) + Volkov held gun.
- `tt33.glb` — TT-33 pistol + magazine, player viewmodel (key 4).
- `mauser_c96.glb` — Mauser C96, German officer held gun.
Not integrated: STG 44 / Thompson / M1 Garand / Springfield (anachronistic or
wrong faction for Stalingrad 1942), knives/grenades/ammo props (no gameplay yet).
