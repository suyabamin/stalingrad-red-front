# VFX Implementation Report

Base: remote `main` at `d03c266511f1` ("added vfx"), whose parent is
`ab39ff3f33f3` (scope/jump/crouch). All gameplay scripts in the local
working copy were verified byte-identical to that tree via the GitHub
API tree listing; the `incoming_downloads/VFX/` folder (217 files,
~84 MB) was inspected via the API tree, its license/readme files and
downloaded sprite sheets (a full 1.4 GB repo clone was still running
in the background; the working copy is the verified-identical local
tree plus the VFX folder files needed for inspection). Nothing was pushed.

## What was in `assets/library/incoming_downloads/VFX/`

Three downloaded packs, classified:

### 1. `Vefects_Free_Fire_VFX_Godot_v1.0.3_DemoProject` (126 files)
- **Fire**: particle scenes `VFX_Fire_01_Small/Medium/Big` and
  `VFX_Fire_Floor_01/02`, each in plain / `_Simple` / `_Smoke` variants.
- **Smoke / dust / ash / ember**: materials `M_VFX_Smoke_01/02`,
  `M_VFX_Dust_02`, `M_VFX_Ashes_01`, `M_VFX_Glow_01`, heat-haze
  materials; textures `T_VFX_Smoke_01`, `T_VFX_Dust_01`,
  `T_VFX_Directional_Dust_01`, `T_VFX_Ash(es)_01`, fire masks, noise.
- **Audio**: three fire loops (`SFX_FireSmall/Medium/Big_L.wav`).
- **Demo only**: environment/sky HDRI `.exr` (16 MB each), grid
  textures (`.tga`, ~29 MB), a character mesh, post shader.
- No explosion, muzzle, bullet-impact or debris effects.
- **License** (`LICENSE.txt`): free for commercial/non-commercial
  games, modify allowed, distribute only inside a compiled/exported
  product. It explicitly forbids uploading the assets to **public
  repositories** or redistributing them standalone.

### 2. `pyrolux_lite_store_v1.0.3` (46 files)
- **Fire**: procedural shader campfire + torch presets
  (`PyroluxFire3D`), **explosion**: `explosion_grenade` preset
  (`PyroluxExplosion3D`). No textures; shaders only. Claims
  Forward+/Mobile/Compatibility support.
- No muzzle, impact, smoke-column, sparks or debris presets in Lite
  (those are Full-version features).
- **License** (`LICENSE.md`): use/modify in own games free, no credit
  required, but do not redistribute/resell/share the pack itself.

### 3. `threefx-effect-sprite-sheets` (45 files)
- 21 transparent sprite sheets (128 px frames, Aseprite JSON):
  **explosion**, **fire-campfire**, fire-torch, **smoke-black /
  smoke-plume / smoke-puff / smoke-steam**, **hit-spark**, hit-slash,
  hit-magic, aura-arcane/frost/heal, portal-arcane/fel/ice, rain,
  snow, weapon-trail-arcane/fire/steel.
- **License**: **CC0 1.0** — use anywhere, commercial included, no
  credit required.

### License warning for the owner
The Vefects and Pyrolux packs are now committed in this (public)
repository, which their licenses appear to forbid (no public-repo
upload / no redistribution of the pack). This implementation does
**not** copy or reference any Vefects/Pyrolux file, so removing those
two folders from the repo later will not break the game. Owner should
decide: remove them, make the repo private, or get written permission.

## What was used, and what is procedural

Used (copied selectively, CC0): `explosion.png` (9x8, 70 frames),
`fire-campfire.png` (6x6, 32 frames, looping), `smoke-puff.png`
(8x8, 64), `hit-spark.png` (3x3, 8) into `assets/vfx/threefx/` with
the CC0 `LICENSE`. The magic/portal/aura/rain/snow/trail sheets do
not fit a 1942 Stalingrad shooter and were not used.

Everything else is original procedural `CPUParticles3D` (soft radial
gradient texture generated in code — the shipped
`particle_soft.png` is a 1x1 placeholder that renders as squares),
colour ramps, pooled flash/ring/tracer/mark meshes and pooled omni
lights. No Vefects/Pyrolux shaders or scenes are referenced, keeping
the Compatibility renderer path simple and the UHD 620 budget bounded.

## Implementation

- `scripts/effects/vfx_manager.gd` (new): one pooled manager per
  scene root (`VFXPool` node), created lazily. Presets for sparks,
  impact dust/smoke, chips, splinters, dirt clods, shards, splash,
  hit puff/drops, muzzle smoke/sparks, dust puff, flak puff,
  fireball, explosion smoke, debris, fire flames/embers/smoke.
- `scripts/effects/combat_effects.gd`: static facade, Phase 8 API
  preserved (`spawn_impact/tracer/muzzle_smoke/dust_puff/flak_burst/
  hit_puff`), plus `spawn_muzzle_flash`, `spawn_explosion`,
  `spawn_persistent_fire`, `classify_surface`, `pool_stats`.
  `spawn_impact` gained an optional collider argument; old
  4-argument calls still work.

### Effects
- **Muzzle**: flash mesh + forward sparks + smoke + pooled light
  (`spawn_muzzle_flash`, scale 1 rifle / 1.7 AA / 3.4 tank cannon).
  Player/enemy/teammate rifles keep their barrel-exact flash mesh and
  light and get upgraded smoke + sparks. Enemy planes get muzzle
  smoke; AA gun and tank get the full flash.
- **Bullet impacts by surface**: concrete (grey dust + chips +
  sparks), brick (red-brown dust + red chips), metal (bright sparks
  + 3 ricochet streaks + hit-spark sprite + smoke wisp), wood
  (splinters + tan dust), ground (dust column + dirt clods), glass
  (shards), water (splash), flesh (hit puff + drops). Scorch marks
  linger and fade. Surface comes from `vfx_surface` metadata tagged
  by the environment builders from their material keys
  (battlefield / mission_environment / factory_district /
  destroyed_city / integrated_assets), falling back to collider
  name/group heuristics (tank/plane/barrel = metal, crate/plank =
  wood, ...) and ground-normal detection.
- **Explosions** (one system; kind picks default scale): flash +
  light, CC0 explosion sprite (fireball turning to black smoke),
  procedural fireball particles, expanding dust ring, debris chips,
  sparks, smoke column, dust puff, scorch mark. Wired to: tank shell
  impact (`shell`), tank death (`tank` + persistent wreck fire),
  aircraft crash (`aircraft` + persistent wreck fire), distant
  ambient artillery strikes in the soundscape (`artillery`), and
  `grenade` scale is ready — there is no grenade-throwing gameplay
  in the project yet, so nothing calls it.
- **Persistent fire**: animated flame sprite + flame particles +
  rising embers + smoke + flickering light (distance-gated at 38 m).
  Placed on integrated `barrel-fire` and `car-wreck` props (so every
  mission 1-6 has at least one), factory burning barrels, tank wreck
  and plane wreck.
- **Tracers / flak / dust / hit puffs**: same pooled system.

### Performance budget (UHD 620, Compatibility)
Hard caps enforced in the manager: **<= 1100 live particles**
(cosmetic bursts are dropped instead of spiking frame time),
**<= 6 transient omni lights**, **<= 24 tracers**, **<= 32 scorch
marks**, **<= 8 animated sprites**, **<= 12 persistent fires**,
per-preset emitter caps with oldest-emitter stealing. **No VFX light
casts shadows.** Particles use `fixed_fps = 30`, visibility ranges,
low-segment meshes; soft particles are billboard quads with depth
draw disabled. Effects are pooled and reused — no per-shot node
allocation after warm-up (the Phase 9 cleanup check was updated to
assert pooled nodes are idle and bounded instead of freed).

## Tests

- `scenes/testing/vfx_check.tscn` (new): **42 passed, 0 failed** on
  Godot 4.8 and 4.7.2 headless — surface classification, per-surface
  debris, muzzle flash/smoke/light, all five explosion kinds,
  persistent fire parts, no shadow lights, stress wave (30 impacts +
  6 explosions) respecting particle/light/mark/sprite caps, and a
  persistent fire present in each mission 1-6 scene.
  Stress stats: 1094/1100 live particles, 6/6 lights, 32/32 marks.
- Regressions (Godot 4.8 headless): phase8 graphical 37/37,
  phase9 performance 355/355, tank attack 29/29, fps scope/movement
  14/14, phase4 missions 63/63.
- Screenshots (`scenes/testing/vfx_screenshot.tscn`, xvfb 1280x720):
  firing (muzzle smoke/sparks/tracer/metal impact), surface impacts,
  explosion + smoke, persistent barrel/wreck fire.

## Limitations (honest)

- The threefx sheets are painterly/stylized, not photoreal; at large
  scale the explosion/fire reads as a stylized sprite mixed with
  procedural particles. The fire sheet's baked smoke blob and glow
  edge are visible up close.
- No grenade gameplay exists to wire the `grenade` explosion scale
  to; artillery is ambient/distant plus tank shells.
- Real UHD 620 frame rate was not measured (sandbox GPU only);
  budgets are enforced by caps, not by an on-device benchmark.
- Pre-existing fresh-clone import-cache errors (`.godot/imported/*`)
  appear in headless runs and are unrelated to VFX; sprite textures
  load at runtime without the import cache, like the environment
  material library.
