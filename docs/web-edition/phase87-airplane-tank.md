# Phase 87 — Flyable airplane (Mission 8), live enemy tank, AT gun

Build tag: `phase87-airplane-tank` (on Phase 86 `1b82a55`).

## Mission 8 — Captured Wings (airfield, unlocked, Pavlov stays Mission 7)

- Runway strip with centreline/edge markers, hangars, fuel drums,
  windsock, landing ring; Phase 86 decorated buildings remain around it.
- Player plane = uploaded `bf109.glb`. Measured from the file: fuselage
  lies along +X with nose/prop at +X, wingspan along Z. Model yaw is
  +90° so the nose points -Z (game forward); the old `rotation.y = PI`
  flew it sideways. Propeller (3 blades + blur disc) sits at the nose
  (`z = -4.35`) and spins with throttle. The enemy Bf 109 uses the same
  corrected orientation. Release-safe build: original procedural fighter.
- Controls (persistent HUD hint): **E** enter/exit, **W/S** throttle
  (stays set), **mouse** steer, **A/D** bank (banked turn), **Space /
  left mouse** shoot, **C** external/cockpit camera (external default,
  whole plane visible).
- Objectives, achievable in order, cumulative flags
  (`phase87.mission8Stage`): take off → shoot down the enemy Bf 109 →
  destroy the Panzer IV (plane guns, AT gun or AA gun) → land on the
  runway marker and stop. Killing the tank early still counts.

## Enemy tank (uploaded `panzer_iv.glb`, outdoor missions)

- Live tank replaces the decorative Panzer IV wreck: drives toward the
  shooter team (player + Volkov/Zorynka), stops at 26 m, rotating
  turret tracks the nearest living target, main-gun shells with splash
  damage to player and allies. A player high in the plane is spared;
  low passes get shelled. HP 320, shell counter 24 + reload pause.
- Barrel is +Z in the file, yaw PI puts it forward (-Z). A rotating
  turret shell envelops the single-mesh model turret so turret aim is
  visible; release-safe build uses the procedural hull/turret.
- Squad allies shoot the tank when no infantry target is visible;
  radio artillery also damages it; personal guns chip it (no soft-lock).

## Anti-tank gun + AA gun — both hurt tank AND plane

- New usable AT gun west of spawn (AA gun stays east): **E** man/exit,
  mouse aim, click fire, 12 shells + reload. 90 dmg vs tank (~4 hits),
  55 vs plane (2 hits), splash vs soldiers.
- AA gun now also damages the tank (6/round) as well as the plane.
- Ammo counters in HUD: personal guns (existing), AA ammo/heat
  (existing), AT shells, plane guns (400), tank HP + remaining shells.

## Enemy upgrade + hands

- Panzergrenadier model (posed, MP40) for assault + half the riflemen;
  officer/marksman keep detailed procedural figures (cap, binoculars,
  scope). Unrigged A-pose `wehrmacht_soldier` stands as sentries at the
  historical flag poles (3 poles, red flag/white disc/emblem canvas
  texture, waving) — feasible use without breaking combat poses.
- Enemy detail: red armband with white disc, collar tabs, shoulder
  boards, gas-mask canister, bread bag, entrenching tool, pouches,
  helmet brim. Cover/burst/reload discipline unchanged (verified in
  existing tests + code path untouched).
- Shooter hands rebuilt: rounded palm, 4 fingers × 3 capsule segments
  curled around grip/forestock with knuckle spheres, capsule thumb and
  wrist, sleeved forearm; old blocky skin box removed. Hands sit low,
  clear of the sights.

## Graphics verification (owner list inside the decorated environment)

Checked at spawn on **Medium** by `phase87.test.ts` profile assertions
plus the Phase 86 city assertions — no environment loss, no discs, no
daytime shafts, no FPS-collapse settings:

| Feature | Medium state |
|---|---|
| Bevel | on, ≤140 boxes, 0 extra draw calls |
| Normal maps | on (256px, strength 0.9) |
| Roughness maps | on (256px shared) |
| Ambient occlusion | baked-style aoMap + corner strips, no SSAO pass |
| HDRI | procedural PMREM env, 512px Medium |
| Soft shadows | **High-only** — Medium shadow map hid the whole environment on the owner PC (Phase 86); High keeps PCF radius 3 |
| Particles | on, 170 Medium, 1 draw call |
| Reflections | env-mapped puddles Medium; planar Reflector High only |
| Volumetric light | night shafts only; daytime shafts/fog banks = 0 |
| Depth of field | ADS edge-blur overlay, no BokehPass |
| Motion blur | camera-velocity overlay, centre sharp, no velocity buffer |
| Color grading | ACES + lighting grade Medium; CSS filter High only |

Phase 86 city intact: 12 decorated spawn buildings (inner face 6.3 m),
tank/crates/sandbags in first view, contact opacity ≤ 0.10, scorch
≤ 0.15, snow village on Mission 5, house interior unchanged.
Phase 87 adds only 3 low-poly actors (tank, AT gun, player plane) and
no heavy passes, for Medium UHD 620 smoothness.

## Verification

- `npm test` — see report (385 tests incl. new `phase87.test.ts`).
- `npm run build`, `npm run build:release`, `npm run audit:release`,
  `npm run audit:release-safe` — see report.
- NOT TESTED on owner UHD 620 hardware: real FPS, flight feel, model
  look in normal play. Sandbox/headless only.
