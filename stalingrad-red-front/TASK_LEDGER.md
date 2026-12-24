# Task Ledger — Stalingrad: Red Front

Status words are used strictly: **VERIFIED** = run and observed in Godot,
**DONE** = implemented, **IN_PROGRESS**, **TODO**, **BLOCKED**.
A claim in a report is not verification.

## Phase 1 — Error audit, repair and foundation (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Godot 4.7.2 project import, all scripts load | VERIFIED | Headless import clean; `validate_all_scripts` scene: 70 scripts, 0 failed |
| Main scene runs | VERIFIED | Headless 180 frames, no script errors; screenshot captured under Xvfb |
| Crouch (Ctrl) with headroom check | DONE | `player_controller.gd`; manual play check pending |
| Sprint stamina + exhaustion lockout | VERIFIED | `phase1_foundation_check`: drain/exhaust/recover pass |
| Head bob, footstep + landing signals | DONE | Hooks emitted; footstep audio assets not yet assigned |
| Interaction system (raycast, prompt, timed, cancel, cooldown) | VERIFIED | Lifecycle checks pass; no parser error |
| Ammo pickup crates on Mission 01 route | DONE | 3 crates placed; prompt visible in screenshot |
| Mosin bolt cycling, 5+1 chamber accounting | VERIFIED | Fire/bolt/empty checks pass |
| Mosin stripper-clip reload | VERIFIED | Tops magazine to 5, chamber kept, reserve deducted exactly |
| PPSh overheating + lockout + barrel smoke | VERIFIED | Overheat/cool/unlock checks pass |
| Per-weapon recoil patterns | VERIFIED | Pattern advance/reset checks pass |
| HUD stamina bar, barrel heat, interaction prompt | DONE | Visible in screenshot |
| Remove committed `.crdownload` partial downloads | DONE | 8 files untracked; `*.crdownload` ignored |

Test command:

```
godot --headless --path . res://scenes/testing/phase1_foundation_check.tscn
# PHASE1 FOUNDATION CHECK: 25 passed, 0 failed
```

Note: validation ran against the GitHub repository state. Work that existed
only on the owner's PC (uncommitted P1/W2 changes) was reimplemented here
from the design record, not copied.

## Next phases

- Phase 2: main menu, pause, settings persistence, save/campaign progress.
- Phase 3: weapon viewmodels and enemy animation/audio from licensed assets;
  resolve UNKNOWN-license assets before production use.
- Phase 4: Missions 2-6 on the existing data-driven mission system.
- Phase 5: polish, UHD 620 benchmark, license audit, Windows build.

## Phase 2 — Menu, pause, settings, campaign save (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Main menu (continue/new/mission select/briefing/settings/credits/campaign-complete) | VERIFIED | Screens switch in `phase2_menu_save_check`; screenshots captured under Xvfb |
| Pause menu (Esc: resume/settings/restart/main menu) | DONE | `prototype_hud.gd`; manual play check pending |
| Settings persistence (sensitivity, master/music/SFX volume, resolution, fullscreen, vsync, quality) | VERIFIED | Round-trip + clamping checks pass; Music/SFX buses created |
| Corrupt settings/save fallback | VERIFIED | Garbage JSON rejected, defaults/fresh campaign used |
| Campaign progress (unlock/completion, atomic save) | VERIFIED | Mission 1 completion unlocks Mission 2; persists across reload |
| Checkpoint save/restore (objective, position, health) | VERIFIED | Save/load + `restore_checkpoint` index checks pass |
| Death screen checkpoint/main-menu buttons | DONE | Wired in HUD |
| Mission-complete screen main-menu + progress save | DONE | Wired in HUD |
| Missions 2-6 in select | TODO | Shown locked/not-yet-available honestly; built in Phase 4 |

Test command:

```
godot --headless --path . res://scenes/testing/phase2_menu_save_check.tscn
# PHASE2 MENU SAVE CHECK: 32 passed, 0 failed
# SCRIPT VALIDATION: 76 scripts, 0 failed
# PHASE1 FOUNDATION CHECK: 25 passed, 0 failed (regression)
```

## Phase 3 — Viewmodels, enemy animation/audio, license audit (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Procedural Mosin/PPSh viewmodels (original, no downloaded model) | VERIFIED | `phase3_viewmodel_audio_check` viewmodel/muzzle checks; Xvfb screenshots |
| ADS sight alignment (sight line = camera centre) | VERIFIED | Sight-line checks pass; ADS screenshot shows post on crosshair |
| Muzzle flash + light, shell ejection, viewmodel kick | VERIFIED | Fire/flash-decay/shell checks pass |
| Bolt handle travel, reload tilt | DONE | Animated in `_update_viewmodel`; manual play check pending |
| Procedural German soldier (replaces unknown-license model) | VERIFIED | Rifle group/helmet checks; visible in screenshot |
| Enemy aim/reload animation states, fire kick + muzzle flash | VERIFIED | State checks pass |
| Distinct synthesized German fire/reload sound | VERIFIED | Synth peak/length checks; no Mosin recording for enemy |
| Footstep (3 variants) + landing synthesized audio | DONE | Wired to player signals; audible checks pass, manual listen pending |
| Synthesized wind/artillery/distant-battle ambience | VERIFIED | Soundscape stream checks pass |
| Unknown-license GLTF assets gated off | VERIFIED | `UNVERIFIED_ASSETS_ENABLED=false`; gate checks return null |
| License audit doc | DONE | `docs/ASSET_LICENSE_AUDIT.md`; Soviet weapon sound provenance still open (Phase 5 release gate) |

Test command:

```
godot --headless --path . res://scenes/testing/phase3_viewmodel_audio_check.tscn
# PHASE3 VIEWMODEL AUDIO CHECK: 39 passed, 0 failed
# SCRIPT VALIDATION: 79 scripts, 0 failed
# PHASE1 25/25, PHASE2 32/32 (regressions)
```

## Phase 4 — Missions 2-6 (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Mission 2 The Ruined Streets (facades, wrecked tram, cover rows) | VERIFIED | `phase4_missions_check` load/env/progression/scene checks; Xvfb screenshot |
| Mission 3 House of Resistance (sequential rooms, alternating door gaps, stairwell) | VERIFIED | Same check + screenshot |
| Mission 4 Factory District (pillars, machinery, conveyor, chimneys, gantry) | VERIFIED | Same check + screenshot |
| Mission 5 Encirclement (trench lines, wreck silhouettes, wider corridor, cap-4 waves) | VERIFIED | Same check + screenshot |
| Mission 6 The Final Stand (sandbag lines, obstacles, strongpoint) | VERIFIED | Same check + screenshot |
| 5 objectives/mission, location+encounter gates, ammo pickups, checkpoints | VERIFIED | Simulated progression; encounter gate holds on location alone |
| Completion unlocks next; campaign-complete after Mission 6 | VERIFIED | Save checks in phase4 check (isolated save file) |
| Mission select/briefing/checkpoint-continue per mission | DONE | Wired via `GameManager.selected_mission_id`; manual play check pending |
| Geometry bounded for UHD 620 (40-260 primitive boxes/mission, shared materials) | VERIFIED | Box-count checks; real UHD 620 benchmark still Phase 5 |

Test command:

```
godot --headless --path . res://scenes/testing/phase4_missions_check.tscn
# PHASE4 MISSIONS CHECK: 63 passed, 0 failed
# SCRIPT VALIDATION: 81 scripts, 0 failed
# PHASE1 25/25, PHASE2 32/32, PHASE3 39/39 (regressions)
```

Honest limits: environments are original procedural primitive builds (no
downloaded models); enemy waves reuse the Phase 3 infantry; balance and
manual playthrough of Missions 2-6 on the owner's PC are still pending.

## Phase 5 — Polish, license gate, benchmark, Windows build (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Synthesized Soviet weapon audio replaces recordings | VERIFIED | `phase5_final_check` synth/routing/no-stream checks pass |
| No unknown-license asset loads in production | VERIFIED | Gate off + null checks; soundscape scene stream-free; export excludes asset folders |
| Procedural wreck/ruins/crate props in Mission 01 | VERIFIED | WreckFuselage/WreckHull present in phase5 check |
| HUD damage flash + low-health pulse, fade-in, objective toast | DONE | Damage-flash check pass; manual play check pending |
| Credits/attribution complete | VERIFIED | Credits text checks pass |
| Campaign chain Mission 1-6 simulated | VERIFIED | Sequential unlock + completion + campaign-complete checks pass |
| Headless benchmark per mission | VERIFIED | 90 frames/mission, median ~6.9 ms headless CPU pacing, 396-634 nodes; real UHD 620 GPU benchmark still needs owner's PC |
| Full QA regressions | VERIFIED | Phase1 25/25, Phase2 32/32, Phase3 39/39, Phase4 63/63, Phase5 48/48, scripts 83/83 |
| Windows build | DONE | See `docs/FINAL_QA_REPORT.md` for build artifact + verification |

Honest limits: visuals/audio are original procedural/synthesized work, not
downloaded models/recordings; balance, audible mix and real UHD 620 frame
rates need manual play on the owner's PC (`git pull`, F5).

## Phase 6 — Downloaded asset & realistic audio integration (2026-12-25)

Owner instruction: implement the downloaded assets already in the
project folder (realistic firing/reload audio, guns, player hands,
enemy character) instead of the Phase 3/5 procedural/synthesized
replacements. Re-audit found the Sketchfab models ship CC-BY-4.0
`license.txt` files in-repo; credits now carry attribution. Unknown
items are flagged in `docs/ASSET_LICENSE_AUDIT.md`.

| Item | Status | Evidence |
|---|---|---|
| Mosin viewmodel = downloaded model (1024px-texture derivative of the 56 MB GLB) | VERIFIED | `phase6_asset_check` mesh load; gameplay screenshot |
| PPSh viewmodel + drum magazine from CC-BY weapons pack | VERIFIED | Pack-part checks; screenshot |
| FPS arms rig (62 bones) + diffuse texture on both weapons | VERIFIED | Skeleton check; screenshot (forearms visible; static pose, hands do not perfectly grip) |
| Enemy = Wehrmacht soldier model (CC-BY) + STG 44 + magazine | VERIFIED | Enemy scene checks; probe screenshot |
| Mission 01 props: Hs 129, Panzer I, city ruins, stick grenades (real models, corrected scales) | DONE | Loader checks; screenshot (manual placement check pending) |
| Recorded Mosin/PPSh fire+reload, dry click, impact | VERIFIED | WeaponData stream checks with durations |
| Enemy recorded rifle fire (FLAC converted to WAV, Godot cannot import FLAC) + reload | VERIFIED | Stream load check |
| Recorded ambience: wind loop, war artillery, battle shots | VERIFIED | Soundscape stream checks |
| Synthesized/procedural fallbacks retained | DONE | Code paths unchanged when an asset is missing |
| Credits CC-BY attribution | VERIFIED | Credits text checks |
| Export preset includes used library/audio assets, excludes duplicates/review/original 56 MB Mosin | DONE | `export_presets.cfg` |

Honest limits: arms rig has no grip animation (static pose tucked under
the weapon); soldier model has no skeletal animation (existing
procedural bob/tilt + rifle pose still drive it); Mosin/arms/grenades
and recorded audio provenance is not recorded (see audit doc) — verify
licenses before any commercial release; audible mix and balance need
manual play on the owner's PC.

## Phase 7 — Owner screenshot feedback fixes (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Player hands/fingers visibly grip Mosin + PPSh, uniform sleeves (downloaded arms rig replaced: rig units put hands off-screen) | VERIFIED | `phase7_feedback_check`; grip screenshots |
| Smooth weapon switch (lower/swap/raise, fire blocked while switching) | VERIFIED | Switch checks: animating, lowered, settled |
| Enemy STG 44 muzzle forward (was backwards into body), holding arms + hands on grip/foregrip, flash at barrel | VERIFIED | Enemy checks; close-up screenshot |
| Yellow objective gate frames removed, subtle ground ring + small label | VERIFIED | Marker check (no tall mesh); road screenshot |
| German party flag (procedural, historical dressing) Mission 01 x2 + Missions 2-6 far end | VERIFIED | Flag checks; flag screenshot |

Tests: Phase 7 22/22; regressions Phase 1 25/25, 2 32/32, 3 39/39,
4 63/63, 5 48/48, 6 32/32; script validation 89/89 — Godot 4.8 and
4.7.2 headless. Manual check pending on owner's PC: grip feel in ADS,
switch timing, flag placement.

## Phase 8 — Graphical QA fixes: hands, bullet effects, death (2026-12-25)

Owner played the game: gun still not touched by the shooter, enemy
hand error, no visible bullet spark, enemy vanished after being shot
down. Root causes were measured with a vertex-slice probe of the
downloaded meshes instead of guessed offsets.

| Item | Status | Evidence |
|---|---|---|
| Player right hand wraps Mosin/PPSh stock wrist, left hand wraps forestock / cups PPSh drum, wrist+cuff+sleeve connected (models shifted forward so grips are in frame; scope centred in ADS; duplicate procedural bolt knob removed) | VERIFIED | `phase8_graphical_check` measured grip points + finger wrap; hip/ADS screenshots |
| Enemy holding arms shoulder-elbow-hand ON the STG 44 grip/handguard, stock at shoulder, flash on barrel tip (hands were 0.25-0.49 m below the rifle; rifle pivot now at the grip; idle/reload pitch sign fixed) | VERIFIED | Hand-to-grip distance checks; enemy firing screenshot |
| Bullet effects: spark burst, dust/debris, scorch mark, tracer muzzle->hit, muzzle smoke, enemy hit flinch + puff, HUD hit marker (white hit / red kill); enemy fire has tracer/impact/smoke too | VERIFIED | Effect-node spawn checks; impact + hit-marker screenshots |
| Death: body falls backward and rests on the ground (was rotating around y=0.85 origin, sinking), rifle drops beside the body, dust puff on landing, corpse + dropped rifle persist across objective changes (encounter cleanup only clears them at mission end/restart) | VERIFIED | Death transform + corpse-persistence checks; death screenshot |

Tests: Phase 8 37/37; regressions Phase 1 25/25, 2 32/32, 3 39/39,
4 63/63, 5 48/48, 6 32/32, 7 22/22; script validation 93/93 —
Godot 4.8 and 4.7.2 headless. Honest limits: hands/arms are still
procedural (fingers are segment capsules, not a rigged hand mesh);
the soldier model has no skeletal animation, so death is a whole-body
fall; effect visibility/balance and grip feel need manual play on the
owner's PC (`git pull`, F5).

## Phase 9 — Performance: 60 fps target on UHD 620 (2026-12-25)

Owner: game not smooth, much lag, make 60 fps. Profiled headless
(xvfb/llvmpipe software GL — absolute ms are not UHD 620 numbers;
draw-call/node counts and before/after ratios are real).

| Item | Status | Evidence |
|---|---|---|
| Static batching: procedural boxes/cylinders merged per material (collision untouched, originals hidden) | VERIFIED | Draw calls Mission 01 464->310, M2 295->200, M3 284->202, M4 310->199, M5 340->252, M6 331->252 (~30% fewer) |
| Effect cleanup timer bug: `Timer.start()` before entering tree errored, effect nodes accumulated forever | VERIFIED | Benchmark timer-error spam -> 0; phase9 check spawns effects and asserts they free |
| Textures: 34 files downscaled (2048->1024 soldier/rubble/crate/sandbag/house; 1024->512 city ruins/grenades) | VERIFIED | phase9 texture size checks; screenshot unchanged |
| Enemy AI: detection ticks staggered, navigation avoidance + move_and_slide skipped while stationary | VERIFIED | Regressions Phase 1-8 pass |
| Particles capped + 30 fps sim; muzzle/impact omni lights shadowless; Label3D + GLTF prop visibility ranges | VERIFIED | phase9 check; screenshots |
| Settings: Medium (default) render scale 0.85, Low 0.65, Engine.max_fps=60; project MSAA off, shadow atlas 1024 | VERIFIED | phase9 settings checks |

Tests: Phase 9 46/46; regressions Phase 1 25/25, 2 32/32, 3 39/39,
4 63/63, 5 48/48, 6 32/32, 7 22/22, 8 37/37; script validation
97/97 — Godot 4.8 and 4.7.2. Benchmark avg frame (llvmpipe):
M1 195->182 ms, M2 164->158, M3 161->149, M4 170->159, M5 182->165,
M6 173->160. Honest limit: real UHD 620 fps must be confirmed on the
owner's PC (`git pull`, open in Godot editor once so resized textures
reimport, then run). If still below 60, set Quality=Low in Settings.

## Phase 10 — Realistic destroyed-city environment (2026-12-25)
- Poly Haven CC0 1K textures (broken brick, cracked concrete, rubble,
  damaged road, burned ground, damaged plaster, factory brick) wired
  into environment materials with normal maps.
- Poly Haven CC0 prop models: concrete road barrier, cannon, ammo
  box, wooden military crate, jerrycan, barrel.
- New destroyed_city.gd dressing every mission: ruined facades with
  window openings/broken caps/exposed floor slabs, distant ruined
  skyline, rubble piles, shell craters, sandbag lines, barricades,
  Panzer wreck landmark, smoke columns. Render-only; collision and
  objectives unchanged; primitives merge in static batcher.
- Tests: Phase 10 city check 65/65; screenshots all 6 missions.

## Phase 10.1 — White-texture fresh-run fix (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Environment textures on fresh pull + direct run (no editor import) | VERIFIED | Fresh copy without `.godot/imported`: phase10 check 65/65, textured Mission 01 screenshot (Godot 4.8) |
| Root cause | DONE | `.tres` materials referenced imported `.ctex` cache absent on fresh clone; materials now built in code loading source JPG/PNG at runtime |
| Battlefield pilot models + particle texture fresh-run | VERIFIED | Runtime GLTFDocument loading instead of PackedScene preloads |
| Player right-hand grip / sleeve size | DONE | Grip moved into frame, sleeve radius reduced; phase8 check 37/37 |

## Phase 11 — Soviet teammate soldier (2026-12-25)
| Item | Status | Evidence |
|---|---|---|
| Meshy 6 Lite teammate model in game | DONE | Owner-generated GLB decimated 135800 -> ~10210 faces, vertex-color khaki uniform/helmet/boots, CC BY 4.0 in credits + audit |
| Teammate AI | DONE | Follows at offset, stops and shoots enemies (tracer/muzzle/recorded Mosin sound), health/death fall, rejoins next objective, name label, all 6 missions |
| Tests | VERIFIED | Phase 11 check 25/25 Godot 4.8 + 4.7.2 |

## Phase 12 — Aircraft, AA gun, environment detail (2026-12-25)
| Item | Status | Evidence |
|---|---|---|
| German strafing planes x2 | DONE | CC0 vintage fighter (mint.gg), dive/strafing tracer bursts, synthesized engine sound, damage smoke, crash + burning wreck, respawn waves |
| Mannable AA gun | DONE | CC BY 4.0 polyfork.dev GLB, E to man, mouse aim, hold fire, planes shootable (also by rifle) |
| Environment detail | DONE | Power poles + sagging wires, posters, puddles, tram rails/sleepers, scattered bricks/paper |
| Impact effects | DONE | More sparks, ricochet streaks, lingering smoke wisp |
| Tests | VERIFIED | Phase 12 check 18/18, regressions Phase 1-11 pass, script validation 108/108, Godot 4.8 + 4.7.2 |

## Phase 12.1 — Black-screen fresh-pull fix (2026-12-25)
| Item | Status | Evidence |
|---|---|---|
| Root cause | DONE | Hand-appended TeammateController entry in committed `.godot/global_script_class_cache.cfg` missed the previous entry's closing `}`; Godot rejected the whole cache (parse error line 192), every `class_name` type failed, main menu script never loaded -> black DEBUG window on owner PC |
| Fix | DONE | Cache regenerated by Godot 4.8 editor import (24 classes, sorted); never hand-edit the cache |
| Guard | DONE | `scripts/testing/check_class_cache.py` validates balanced braces + cache entries match every `class_name` script; run before any push adding/renaming a class_name script. Verified it fails on the broken cache and passes on the fixed one |
| Fresh-run proof | VERIFIED | Fresh copy with only committed cache (no `.godot/imported`, no uid cache): Godot 4.8 main menu + Mission 01 run, 0 script errors, teammate present, 2 planes |

## Phase 13 — Aircraft, hand AA, Volkov visibility, enemy roles, 60 fps (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Volkov invisible root cause | DONE | Spawned/followed BEHIND player (+basis.z), sprint outran him, stuck only teleported >20 m. Now front-right in view, 8.7 m/s catch-up, stuck (1.2 s) + >14 m rejoin, name label. Screenshot phase13_teammate_visible |
| Smooth aircraft | VERIFIED | Turn-rate-limited banked steering + quaternion-slerp orientation (no look_at snap/homing lerp); phase13 check max turn 0.45 rad/s, bank observed |
| Plane engine sound | DONE | Layered synthesized loop (fundamental+harmonics+prop pulse+exhaust noise) in synth_audio, doppler pitch by radial velocity, distance volume. Manual listen pending |
| Plane fire balanced | VERIFIED | 2 dmg/hit, max 8/pass, wider spread; check: 2 total damage in test window |
| Hand AA (Fliegerfaust, key 3) | VERIFIED | Procedural 9-tube viewmodel + hands, 6-pellet flak bursts damage planes, 9/18 ammo HUD, switch animation, +18 refill at AA emplacement |
| Enemy roles | VERIFIED | Officer (110hp, dark tint, binoculars) / MP40 (procedural MP40, 32-mag bursts, pouches) / rifleman (bedroll); burst fire, cover-seeking + flanking reposition, +1 simultaneous (cap 4) and +1 spawn per encounter. Mint CC0 soldier downloaded but rejected (US uniform/helmet) — see audit |
| Performance | VERIFIED | Static batcher chunked 40 m cells + 78 m visibility range (was whole-route always-drawn), GLTF ranges 85->68/65->58, particle counts cut, Medium render scale 0.75 / Low 0.55, positional shadow atlas 512 |
| Tests | VERIFIED | Phase13 23/23; regressions + benchmark numbers in commit/report |

Honest limits: real UHD 620 fps and audible mix still need the owner's
PC; enemy variants are code-derived from one CC-BY model (no new
downloaded German models — the CC0 candidate was American-looking).
Benchmark (xvfb/llvmpipe, NOT UHD 620): avg frame ms before -> after
M1 322->305, M2 309->273, M3 305->275, M4 316->277, M5 313->257,
M6 320->257 (5-20% faster). Draw calls rose with chunking
(e.g. M1 404->519) while prims held/fell; the 0.75 Medium render
scale is the main UHD 620 lever. Real 60 fps must be confirmed on
the owner's PC.
