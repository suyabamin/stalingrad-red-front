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
Props (existing derived GLBs from Poly Haven 1K packages): concrete_road_barrier,
cannon_01, ammo_box, wooden_military_crate, metal_jerrycan_green, barrel_03
in `models/` (~2.9 MB), placed along street edges all missions.

## HOLD — not used (license/provenance unresolved)
| Asset | Reason |
|---|---|
| Mosin-Nagant model (56 MB) | No license.txt in repo |
| FPS arms rig | No license.txt |
| Recorded weapon/ambience audio | Exact per-file license not recorded; synthesized audio kept |
| T-34 / Panzer IV / pillbox / car wreck / red-star sentinel / aircraft downloads | License UNKNOWN in repo audit |
| PPSh-41 (WW2 weapons pack, J.AkioHonda, CC BY 4.0) | License is fine, but the isolated derivative `ppsh_41_prototype.gltf` references external `scene.bin` not present in this sparse clone; integrate when full pack is available |
| Vefects / Pyrolux VFX packs | Redistribution restrictions; not used |

## Missing / remaining
Rigged+animated soldier (current model static), licensed Mosin/PPSh viewmodels,
Soviet soldier, interior rooms, KTX2 texture compression, LODs.
No Google Maps imagery or tiles are used.
