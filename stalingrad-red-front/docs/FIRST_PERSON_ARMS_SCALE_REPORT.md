# First-Person Arms Scale and Rig Audit Report

**Project:** Stalingrad: Red Front  
**Target Engine:** Godot 4.7.2 (GL Compatibility Renderer)  
**Hardware Target:** Intel UHD 620, 16 GB RAM  
**Timestamp:** 2026-11-12  
**Milestone:** Phase 3 Recovery — Step 4  
**Status:** **PASSED**

---

## 1. Asset Audit & Source Verification

An in-depth structural audit was performed on the first-person arms assets located in `assets/library/incoming_downloads/first_person_arms/fps arms/`:
- `FPS ARMS RIG 1.fbx` (434,092 bytes, Base Candidate)
- `FPS ARMS RIG 1 test.fbx` (743,452 bytes, Test Animation Variant)
- `FPS ARMS RIG 1.blend` (1,634,996 bytes) & `FPS ARMS RIG 1 test anim.blend` (1,745,864 bytes)
- `new_diff.png` (686,627 bytes, 1024×1024 Diffuse Texture)

> [!NOTE]
> Blender import was not enabled globally and no external software was installed. Analysis was conducted directly via Godot 4.7.2's headless scene inspector and resource loader.

---

## 2. Root Cause of the 10× Bounds Discrepancy

| Metric | Base FBX (`FPS ARMS RIG 1.fbx`) | Test FBX (`FPS ARMS RIG 1 test.fbx`) | Ratio |
|---|---|---|---|
| **FBX Root Node** | `FPS ARMS RIG 1` (`scale=(1,1,1)`) | `FPS ARMS RIG 1 test` (`scale=(1,1,1)`) | 1.0× |
| **Child Character Node** | `caucasian_male_1` (`scale=(0.1, 0.1, 0.1)`) | `caucasian_male_1` (`scale=(1.0, 1.0, 1.0)`) | **10.0×** |
| **Mesh Raw Vertex Bounds** | `(11.5898, 4.5635, 4.5736)` | `(11.5898, 4.5635, 4.5736)` | 1.0× |
| **Instantiated World Bounds** | `(1.15898, 0.45635, 0.45736)` m | `(11.5898, 4.5635, 4.5736)` m | **10.0×** |
| **Upper Arm Length** | $0.2592\text{ m}$ ($25.92\text{ cm}$) | $2.5919\text{ m}$ ($259.19\text{ cm}$) | 10.0× |
| **Forearm Length** | $0.2672\text{ m}$ ($26.72\text{ cm}$) | $2.6717\text{ m}$ ($267.17\text{ cm}$) | 10.0× |
| **Hand Span (Wrist to Wrist)** | $0.9954\text{ m}$ ($99.54\text{ cm}$) | $9.9540\text{ m}$ | 10.0× |

### Technical Explanation:
1. The mesh geometry was originally authored in **decimeters** ($1\text{ unit} = 10\text{ cm}$).
2. In the **Base FBX**, the exporter properly retained the $0.1$ unit scale factor on node `caucasian_male_1`, converting decimeters directly into Godot standard metric units ($1.0 = 1\text{ meter}$).
3. In the **Test FBX**, the author baked an experimental test animation without preserving the parent scale ($1.0$ instead of $0.1$), causing the model to instantiate at ten times human scale ($11.59\text{ m}$ wide, larger than a two-story building).
4. Furthermore, the test FBX baked non-neutral rest transforms on the hand control bones (`hand.R.control`, `hand.L.control`, and clavicles) into an unrelated reach/clasp pose.

**Conclusion:** `FPS ARMS RIG 1.fbx` is unequivocally the correct, canonical production candidate.

---

## 3. Skeleton Hierarchy & Bone Names

The skeleton possesses **62 bones** with fully articulated bilateral five-finger chains and IK control roots:

```text
Skeleton3D (62 bones)
├── clavicle.R (0)
│   └── deltoid.R (1)
│       └── upper_arm.R (2)
│           └── forearm.R (3)
│               └── forearm.R_end (4)
├── clavicle.L (5)
│   └── deltoid.L (6)
│       └── upper_arm.L (7)
│           └── forearm.L (8)
│               └── forearm.L_end (9)
├── hand.R.control (10) [Parent: ROOT]
│   └── hand.R (11)
│       ├── thumb.01.R (27) -> thumb.02.R (28) -> thumb.03.R (29) -> thumb.03.R_end (30)
│       ├── palm_index.R (31) -> f_index.01.R (32) -> f_index.02.R (33) -> f_index.03.R (34) -> f_index.03.R_end (35)
│       ├── palm_middle.R (17) -> f_middle.01.R (18) -> f_middle.02.R (19) -> f_middle.03.R (20) -> f_middle.03.R_end (21)
│       ├── palm_ring.R (22) -> f_ring.01.R (23) -> f_ring.02.R (24) -> f_ring.03.R (25) -> f_ring.03.R_end (26)
│       └── palm_pinky.R (12) -> f_pinky.01.R (13) -> f_pinky.02.R (14) -> f_pinky.03.R (15) -> f_pinky.03.R_end (16)
└── hand.L.control (36) [Parent: ROOT]
    └── hand.L (37)
        ├── thumb.01.L (58) -> thumb.02.L (59) -> thumb.03.L (60) -> thumb.03.L_end (61)
        ├── palm_index.L (43) -> f_index.01.L (44) -> f_index.02.L (45) -> f_index.03.L (46) -> f_index.03.L_end (47)
        ├── palm_middle.L (53) -> f_middle.01.L (54) -> f_middle.02.L (55) -> f_middle.03.L (56) -> f_middle.03.L_end (57)
        ├── palm_ring.L (48) -> f_ring.01.L (49) -> f_ring.02.L (50) -> f_ring.03.L (51) -> f_ring.03.L_end (52)
        └── palm_pinky.L (38) -> f_pinky.01.L (39) -> f_pinky.02.L (40) -> f_pinky.03.L (41) -> f_pinky.03.L_end (42)
```

---

## 4. Coordinate Alignment & Viewmodel Orientation

- In the original FBX file, node `caucasian_male_1` carries rotation `(-1.570796, 0, 0)` ($X$-axis $-90^\circ$ pitch) to map Blender $Z$-up coordinates to FBX $Y$-up.
- As exported, the arms face along the $+Z$ axis (toward the camera lens).
- To align with standard Godot first-person camera convention (where the camera looks down $-Z$, $+Y$ is Up, and $+X$ is Right):
  $$\text{Rotation}_Y = 180.0^\circ$$
- Applying $180^\circ$ yaw correctly mirrors the arms so:
  * Right arm (`upper_arm.R`, `forearm.R`, `hand.R`) extends into the screen on the **right** ($+X$).
  * Left arm (`upper_arm.L`, `forearm.L`, `hand.L`) extends into the screen on the **left** ($-X$).
  * Arms reach forward into the field of view toward the rifle.

---

## 5. Material & Skin Rendering Setup

- **Mesh:** `caucasian_male_1_Body` (8,152 triangles, 1 surface).
- **Texture:** `new_diff.png` ($1024\times 1024$ RGBA).
- **Material Configuration:**
  * Type: `StandardMaterial3D`
  * `albedo_texture`: `res://assets/library/incoming_downloads/first_person_arms/fps arms/new_diff.png`
  * `roughness`: $0.72$ (natural human skin response without plastic specularity)
  * `metallic_specular`: $0.25$
  * `cull_mode`: `CULL_BACK`

---

## 6. Wrist & Finger Deformation Verification

- Evaluated across all 10 fingers and both wrists under analytical two-bone IK and knuckle curling.
- No mesh tearing, inverted normals, or degenerate vertices detected.
- Verified smooth transition from forearm sleeves into wrists and fingertips.
