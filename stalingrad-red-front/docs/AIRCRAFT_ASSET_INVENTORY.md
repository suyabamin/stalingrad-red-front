# Aircraft Asset Inventory

Owner-uploaded models found in `assets/models/aircraft/` (commit
"added aircraft"). Folder names did not match contents; identity was
verified by rendering each model in Godot and inspecting geometry.

| File | Actual identity | Tris | Textures | Animation | License | Gameplay role |
|---|---|---|---|---|---|---|
| `german_luftwaffe/bf_109_f-2_messerschmitt.glb` | Messerschmitt Bf 109 F-2, yellow nose, Balkenkreuz, separate blade mesh + fake disc | 68,248 | 4096 | none | UNKNOWN (no license file) | Enemy strafing fighter variant 0 (campaign + Mission 7 German AI) |
| `balloon_airship/bf_109_-_messerschmitt.glb` | Second Bf 109 (yellow nose/cowling, dark camo) — NOT a balloon | 7,132 | 2048 | none | UNKNOWN | Enemy strafing fighter variant 1 |
| `soviet/wwii_soviet_plane_with_interior.glb` | Soviet radial-engine fighter, grey, red stars, cockpit interior + glass; exact type not stated in file (I-16/La-5 class appearance) | 39,672 | 2048/1024 | none | UNKNOWN | Player aircraft + wingmen in Mission 7 |
| `german_luftwaffe/zeppelin_week_of_3d_model_nr.1.glb` | Zeppelin rigid airship with gondolas, shipped with a green ground plane and trees | 265,708 | 2048/1024/256 | none | UNKNOWN | Drifting observation airship over campaign missions + Mission 7 |

## Source-model quirks found and handled in derived copies

- Bf 109 F-2: centimetre units (span 995), nose +X, fake blade disc
  hidden at runtime, real blades reparented to a spinning `Prop` pivot.
- Second Bf 109: span 639 units, nose +X, no separate propeller mesh
  (existing prop disc retained).
- Soviet fighter: nose +Z, span 101 units, contains a huge backdrop
  cube and a detached white blob behind the tail — both stripped.
- Zeppelin: ground plane + ~49 tree cylinders stripped; gondola boxes
  decimated. It is a free-flying rigid airship, not a tethered
  balloon, so it drifts with wind/bob instead of a tether.

Derived optimized copies live in `assets/library/derived/aircraft/`
(texture resize to 1024/512; geometry kept where decimation destroyed
UVs — see integration report). Originals are untouched.

**License warning:** none of the four models has a license file or
recorded source. They are integrated at the owner's explicit
instruction; verify provenance or replace before commercial publishing.
