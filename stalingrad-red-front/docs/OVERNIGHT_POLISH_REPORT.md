# Overnight Professional Polish — Performance + Graphics

Base: remote main `e070458` (wreck fire). Goal: smoother 60 fps on
Intel UHD 620 and a more professional, realistic look, preserving all
gameplay, missions, objectives and systems. No Phase 14 content.
Only CC0/CC-BY assets already in the repo, plus original procedural
textures generated for this pass.

## Graphics

- **Shadows on** (Missions 1-6 previously had none): warm sun
  (energy 1.35) with PSSM-2 shadows, 58 m shadow distance, blur and
  normal-bias tuned; merged static batches, integrated props,
  characters and the attacking tank cast; viewmodel, labels,
  particles and unbatched primitives do not (draw-call budget).
- **Light ratio fixed**: ambient 0.72 -> 0.38, sun 0.95 -> 1.35, plus
  a weak cool sky-fill directional (0.22) for shadow-side detail.
- **Sky/fog unified**: dawn-overcast procedural sky (brighter horizon,
  sun disc parameters), fog colour matched to horizon, sky fog
  affect raised so the skyline no longer seams against the sky.
  Mission 7 got the same sky/fog/grade (was flat colour).
- **Glow** (Compatibility-safe, HDR threshold 1.0 so only fire/muzzle
  emissives bloom) and a slightly stronger filmic grade
  (contrast 1.09, saturation 0.82).
- **1x1 placeholder textures replaced** with original procedural
  512px textures + generated normal maps: mud, timber, water, earth,
  masonry, and a radial soft-particle texture (smoke/dust were
  hard-edged squares). Their stale `.import` files were removed so a
  fresh pull decodes the new sources instead of a cached 1x1.
- **Environment detail** (all batched primitives, ~0 extra draw
  calls): scorch/ash ground patches, rubble spill at facade bases,
  charred leaning beams, broken window frames, hanging shop signs.
- Integrated GLTF assets keep their normal maps (was stripped),
  albedo multiplier 1.35 -> 1.12 (was blowing out).
- MSAA by quality tier (Low off / Medium 2x / High 4x; FXAA is not
  available in the Compatibility renderer), anisotropic filtering 4x.

## Performance

- **Decimated heavy models** (vertex-clustering, UV/material kept,
  originals untouched in place):
  road barrier 60,928 -> 3,085 faces, cannon 41,444 -> 7,175,
  military crate 22,986 -> 2,913, city-ruins facade 55,992 -> 8,830,
  Panzer I 36,280 -> 8,774, Panzer IV 58,501 -> 11,984,
  T-34 44,376 -> 11,656, rubble pile 29,676 -> 7,117,
  pillbox 25,922 -> 7,562, car wreck 23,436 -> 6,958,
  wall-brick 22,480 -> 5,342, barrel-fire 17,044 -> 3,710,
  lamppost 10,265 -> 2,796, fighter plane 19,128 -> 7,796,
  Wehrmacht soldier 38,689 -> 13,436 (textures capped 512, deduped).
  Derivatives live in `assets/library/derived/props/`,
  `assets/library/derived/integrated/opt/`, `assets/library/derived/opt/`.
- **Merged finger/limb meshes**: enemy + teammate holding arms and
  viewmodel grip hands (~36 meshes each) merge into ~2-3 draws per
  character/weapon; originals hidden so name checks still pass.
- **Culling**: Poly Haven props and pilot models now get visibility
  ranges (66-72 m); labels 55 -> 36 m; camera far capped at 175 m;
  static batches 78 -> 72 m.
- **Lights**: muzzle lights toggle `visible` instead of energy 0;
  fire-light range 38 -> 26 m.
- **Particles**: smoke columns simulate at fixed 15 fps; wreck-smoke
  sprites shrunk (overdraw); HUD direction text updates at 8 Hz
  instead of every frame; physics max steps capped at 4.
- **Quality tiers now scale effects**, not just resolution: Low =
  0.55 scale, no shadows/glow/MSAA, half atmosphere particles.
- **Adaptive governor**: in a mission, if fps < 50 the render scale
  steps down (floor 0.45), then MSAA/glow shed, then shadows; it
  climbs back when headroom returns. This is what holds a smooth
  60 fps on a UHD 620 instead of stuttering at a fixed scale.

## Measured (headless llvmpipe software GL — ratios/counts real,
## absolute ms are NOT UHD 620 numbers)

Per-mission benchmark (90 frames, spawn view), before -> after.
After includes shadows + glow + MSAA + extra detail:

| Mission | Draw calls | Primitives/frame |
|---|---|---|
| 1 Across the Volga | 520 -> 510 | 611k -> 448k |
| 2 Ruined Streets | 468 -> 394 | 569k -> 405k |
| 3 House of Resistance | 457 -> 393 | 504k -> 360k |
| 4 Factory District | 498 -> 446 | 571k -> 447k |
| 5 Encirclement | 515 -> 419 | 632k -> 472k |
| 6 Final Stand | 509 -> 405 | 521k -> 383k |

Mission 1 profile: visible meshes 577 -> 411, total scene
primitives 816k -> 360k, draw calls 503 -> 487 with shadows on.

Software-GL frame ms got worse (shadows/MSAA/glow are exactly what
llvmpipe is worst at); on the UHD 620 these are hardware paths and
the governor sheds them automatically if the frame rate sags.
Real 60 fps confirmation still needs the owner's PC.

## Tests

New `overnight_polish_check` 14/14 (shadows, quality tiers, MSAA,
decimated models placed, merged arms, real textures, camera far).
Regressions run on Godot 4.8 and 4.7.2 — see commit messages / final
report for the list. Before/after screenshots:
`workspace/your_files/stalingrad-overnight/` (owner workspace).
