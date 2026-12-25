# Asset License Audit — Stalingrad: Red Front

Updated 2026-12-25 (Phase 6). Phase 3/5 gated every downloaded asset off
because provenance had not been recorded. Phase 6 re-audited the project
folder: the Sketchfab models below **do** ship with `license.txt` files
in the repository recording CC-BY-4.0 provenance, so they are now used
in production with attribution in the in-game credits. Remaining
unknown-provenance items are listed honestly at the bottom; they are in
use at the project owner's explicit instruction (2026-12-25).

## Production downloaded assets — CC-BY-4.0 (verified license.txt in repo)

| Asset | Path | Author / source | License |
|---|---|---|---|
| WW2 Low Poly Weapons Pack (PPSh-41 viewmodel, STG 44 enemy rifle, magazines) | `assets/library/weapons/soviet/ww2_weapons_pack/` | J.AkioHonda, Sketchfab | CC-BY-4.0 |
| WW2 German Wehrmacht Soldier (enemy model) | `assets/library/characters/german/wehrmacht_soldier/` | Tactical_Gamer, Sketchfab | CC-BY-4.0 |
| City Ruins Environment (Mission 01 facade) | `assets/library/environment/rubble/city_ruins_environment/` | falk lochmann, Sketchfab | CC-BY-4.0 |
| low-poly Pz.Kpfw. I Ausf. A (Mission 01 tank wreck) | `assets/library/vehicles/tanks/pzkpfw_i_ausf_a/` | D_U, Sketchfab | CC-BY-4.0 |
| Low Poly Hs-129 (Mission 01 crashed plane) | `assets/library/vehicles/destroyed_vehicles/crashed_hs129/` | PolyDucky, Sketchfab | CC-BY-4.0 |
| Ruined house / rubble pile (Mission 01 dressing) | `assets/models/phase_5b/` | see `license.txt` in each folder | CC-BY-4.0 |

Attribution text for each model is in its `license.txt`; the in-game
credits screen names the authors. CC-BY requires credit wherever the
game is shared.

## Production downloaded assets — provenance NOT recorded (owner instruction)

| Asset | Path | Note |
|---|---|---|
| Mosin-Nagant model | `assets/library/incoming_downloads/mosin_nagant/` (56 MB GLB, 4K textures) | No license.txt. Production uses `assets/library/derived/mosin_nagant/mosin_nagant_viewmodel.glb`, a texture-downscaled (1024px) derivative made in Phase 6. |
| FPS arms rig + texture | `assets/library/incoming_downloads/first_person_arms/` | No license.txt. 62-bone rig, diffuse texture applied in code. |
| German stick grenades pack | `assets/library/weapons/german/` | No license.txt found. |
| Recorded weapon audio (Mosin/PPSh fire+reload, dry click, impact) | `assets/library/audio/` | Freesound-style filenames in `assets/all_assets/` (qubodup, lubini, zott820, coolabc, mensageirocs) suggest Freesound origin, but exact license per file is not recorded. |
| German rifle fire | `assets/library/audio/weapons/german/german_rifle_fire.wav` | Converted/trimmed in Phase 6 from `sniper_fire.flac` (Godot cannot import FLAC). |
| Ambience recordings (wind, war artillery, battle shots) | `assets/audio/environment/`, `assets/library/audio/ambience/` | Source/license not recorded. |

Risk: if the game is published commercially, the unknown-provenance
items above must be replaced or their licenses verified first. The
CC-BY models are safe to ship with the credits attribution.

## Original project assets (still in use as fallbacks)

| Asset | Origin |
|---|---|
| Procedural viewmodels / soldier / battlefield | Original code; automatic fallback when a downloaded asset fails to load |
| Synthesized audio (`scripts/core/synth_audio.gd`) | Original; fallback for empty audio slots, footsteps/landing still synthesized (no downloaded footstep sample in the project) |
| UI, HUD, menus, missions | Original code |

## Not used in production

`assets/all_assets/` (duplicates), `assets/library/_review_required/`,
the 56 MB original Mosin GLB, LowpolySoldier FBX (T-pose, untextured in
engine), M4A1/Thompson/Garand etc. from the weapons pack (wrong era /
not needed), and testing scenes are excluded from the Windows export
preset. Everything else under `assets/library/` and `assets/audio/`
that production code loads is included in the export.

## Phase 10 — Poly Haven CC0 destroyed-city assets (2026-12-25)

Downloaded from polyhaven.com via its public API; Poly Haven assets are
CC0 1.0 (public domain, no attribution required — credited anyway in
the in-game credits). Textures are 1K diffuse + normal; models are the
1K glTF packages.

| Asset | Author | Use |
|---|---|---|
| Broken Brick Wall texture | Amal Kumar | brick material |
| Cracked Concrete Wall texture | Dimitrios Savva / Rico Cilliers | concrete material |
| Rubble texture | Amal Kumar | rubble piles/craters |
| Road Damaged texture | Dimitrios Savva | road material |
| Burned Ground 01 texture | Rob Tuytel | earth/scorch material |
| Damaged Plaster texture | Amal Kumar | plaster/dark concrete |
| Factory Brick texture | Rob Tuytel | factory/dark brick |
| Concrete Road Barrier model | Amal Kumar | street barricade prop |
| Cannon 01 model | James Ray Cock / Yann Kervran | field artillery prop |
| Ammo Box model | DanKit | prop |
| Wooden Military Crate model | Prabhjinder Singh | prop |
| Metal Jerrycan Green model | Ulan Cabanilla | prop |
| Barrel 03 model | Serhii Khromov | prop |

Paths: `assets/textures/environment/polyhaven/`,
`assets/library/environment/polyhaven/`. Ruined facades, skyline,
craters, sandbags and smoke are original procedural geometry
(`scripts/environment/destroyed_city.gd`) using these CC0 textures.

## Phase 11 — Soviet teammate soldier (2026-12-25)

| Asset | Path | Author / source | License |
|---|---|---|---|
| Soviet Red Army teammate soldier | `assets/library/characters/soviet/teammate_soldier/soviet_teammate.glb` | Generated by the project owner with Meshy 6 Lite (free plan) | CC BY 4.0 |

The downloaded model was untextured gray, 135,800 faces, A-pose, no rig.
Production derivative: vertex-cluster decimation to ~10,210 faces with
baked vertex-color uniform zones (khaki tunic, olive trousers, steel
helmet, boots, skin) so it loads at runtime with no editor-import
dependency. Holding arms/rifle are an original procedural overlay; the
model's A-pose arms are clipped by shader. Attribution is in the in-game
credits. CC BY requires credit wherever the game is shared.

## Phase 12 — Aircraft + anti-aircraft gun (2026-12-25)

| Asset | Path | Author / source | License |
|---|---|---|---|
| Vintage Propeller Fighter Plane | `assets/library/vehicles/aircraft/vintage_fighter_plane.glb` | mint.gg free 3D model library | CC0 1.0 |
| Anti-Aircraft Gun | `assets/library/weapons/aa_gun/anti_aircraft_gun.glb` | polyfork.dev World War II kit | CC BY 4.0 (mesh files; credit in-game) |

Both load at runtime via GLTFDocument (no editor-import dependency).
Propeller disc, engine sound (synthesized), tracers, smoke/fire and the
AA sandbag emplacement are original code.

## Phase 13 — Enemy variants, hand AA, plane audio (2026-12-25)

A licensed German-soldier variant download was attempted first:
"World War II Soldier" from mint.gg (CC0 1.0, 1.7 MB GLB,
https://mint.gg/free-3d-models/world-war-ii-soldier). On inspection
the model wears a US M1 helmet and olive uniform — it reads as an
American soldier, not German — so it was **rejected and not shipped**
(no file in the repo). Enemy variants are therefore honestly derived
in code from the existing CC-BY-4.0 Wehrmacht model by
Tactical_Gamer: role uniform tints (officer dark field-grey, MP40
gunner greener, rifleman standard), officer binoculars/map
case/shoulder boards, MP40 magazine pouches, rifleman bedroll/stick
grenade, and an original procedural MP40 (the CC-BY weapons pack has
no MP40). The Fliegerfaust hand anti-aircraft weapon is an original
procedural 9-tube viewmodel; the layered plane-engine loop and flak
fire sound are original synthesis in `scripts/core/synth_audio.gd`.
No new third-party assets were added in Phase 13.


## Teammate model replacement (2026-12-25)

Owner rejected the untextured Meshy 6 Lite teammate as not good enough.

| Asset | Path | Source | License |
|---|---|---|---|
| World War II Soldier (Pvt. Volkov) | `assets/library/characters/soviet/teammate_soldier/soviet_teammate.glb` | mint.gg free library, https://mint.gg/free-3d-models/world-war-ii-soldier | CC0 1.0 Universal (no attribution required, commercial use allowed) |

19348 triangles, 1.7 MB GLB, embedded PBR textures, static (unrigged).
Re-tinted khaki-brown in shader; Soviet helmet dome, red star, backpack
and greatcoat roll added in code; holding arms + Mosin overlay retained.
Honest note: base uniform is generic WWII olive with M1-style helmet
under the Soviet dome overlay, not a purpose-made Red Army model;
no verified free rigged Soviet soldier was found (Sketchfab CC-BY
Soviet models require account download).
