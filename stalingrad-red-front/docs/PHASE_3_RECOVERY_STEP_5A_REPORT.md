# Phase 3 Recovery — Step 5A Report

**Project:** Stalingrad: Red Front  
**Engine:** Godot 4.7.2 (GL Compatibility Renderer)  
**Target Hardware:** Intel UHD 620 (OpenGL 3.3.0, Build 31.0.101.2121)  
**Resolution:** 1280×720  
**Timestamp:** 2026-11-12  
**Milestone:** Phase 3 Recovery — Step 5A  
**Status:** ✅ **PASSED**

---

## 1. Scope

Phase 3 Recovery Step 5A investigated the internal mesh topology of `mosin_nagant_lowpoly.glb` to determine:

1. Whether the bolt assembly is genuinely separable at the mesh level (topologically independent shells).
2. Whether the 0.00001 source-unit welding tolerance incorrectly merged or split any physically distinct parts.
3. Component identity for bolt handle, bolt body, receiver, magazine housing, and trigger guard.
4. A non-destructive derived extraction prototype preserving the original GLB, materials, and UVs.

**Out of scope:** Reload animation, bolt travel animation, gameplay integration, cycle sound, spent case ejection.

---

## 2. Investigation Artifacts

Two investigation artifacts created during Step 5A and preserved on disk:

| File | Purpose |
|---|---|
| [`scenes/testing/temp_mosin_geometry_diagnostic.tscn`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/scenes/testing/temp_mosin_geometry_diagnostic.tscn) | Scene that runs the diagnostic, renders the gallery, and saves the derived split |
| [`scripts/testing/temp_mosin_geometry_diagnostic.gd`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/scripts/testing/temp_mosin_geometry_diagnostic.gd) | Script extending Step 4 grip script; implements Union-Find component analysis |

Temporary helper scripts (`check_step5a_images.gd`, `analyze_bolt_components.gd`, `inspect_components_visual.gd`, `inspect_mosin_components.gd`) were removed after their findings were incorporated into the reports.

---

## 3. Source Asset Facts

| Property | Value |
|---|---|
| Path | `assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly.glb` |
| Total triangles | 28,041 |
| Total vertices | 22,570 |
| Surfaces | 1 (single unified surface) |
| Mesh AABB | P: (-3.994, -18.817, -64.533), S: (7.988, 37.633, 129.066) source units |
| GLB root scale | 0.01 (source units → meters) |
| Effective rifle length | ~1.291 m (Z-span 129.066 × 0.01) |
| Original file | ✅ Preserved — not modified |

---

## 4. Topology Analysis Results

### 4.1 Component Count

**75 topologically independent shells** identified at all tested tolerances.

### 4.2 Tolerance Invariance

| Weld Tolerance | Component Count |
|---|---|
| 0.000001 source units | 75 |
| 0.00001 source units (production) | 75 |
| 0.0001 source units | 75 |

The 0.00001 tolerance has **zero false merges and zero false splits**. The 75-component result is structurally invariant across a 100× range.

### 4.3 Key Component Identifications

> Source-unit coordinates. Multiply by 0.01 for meters.

| ID | Triangles | Part | Z-range (source) | X-range (source) |
|---|---|---|---|---|
| **#02** | 2,366 | Wooden stock | -4.19 → 64.53 | -2.42 → +1.04 |
| **#04** | 1,234 | Receiver & barrel | -64.53 → +35.35 | -2.03 → +0.64 |
| **#05** | 1,064 | Fixed internal box magazine + trigger guard strap | -27.74 → +49.62 | -1.76 → +0.38 |
| **#07** | 916 | **Bolt handle & ball knob** ← primary bolt candidate | 18.84 → 25.79 | -0.43 → +3.99 |
| **#09** | 720 | Cocking piece / connector / guide rib | 19.92 → 35.58 | -1.83 → +0.45 |
| **#12** | 538 | Bolt body / cylinder | 18.44 → 34.97 | -1.42 → +0.03 |
| **#11** | 568 | Trigger | 27.58 → 33.55 | -1.20 → -0.18 |
| **#43** | 156 | Magazine floorplate / latch | 5.10 → 10.64 | -2.40 → +1.01 |

### 4.4 Bolt Separability

| Test | Result |
|---|---|
| Shared vertices: #07 ↔ #04 | **0** |
| Shared vertices: #09 ↔ #04 | **0** |
| Shared vertices: #12 ↔ #04 | **0** |
| Minimum surface gap #07 → #04 | ~0.177 mm (0.0177 source units) |
| Union-Find root independence | Confirmed — completely separate trees |

**The Mosin-Nagant bolt assembly is genuinely separable.** No geometry editing, remeshing, or invented replacement geometry was required or used.

---

## 5. Non-Destructive Derived Extraction

### 5.1 Output Scene

```
assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn
```

```
MosinNagantBoltGeometrySplit (Node3D)
  ├── ReceiverAndFixedMosinGeometry     — 27,125 triangles
  └── BoltAssembly_ExtractedComponent07 — 916 triangles
```

**Godot save result:** `DERIVED_SCENE_SAVE_ERROR=0` (OK)

### 5.2 Preservation

| Item | Status |
|---|---|
| `mosin_nagant_lowpoly.glb` | ✅ Untouched |
| All UVs | ✅ Identical shared `PackedVector2Array` |
| All normals / tangents | ✅ Identical per-vertex arrays |
| Material | ✅ Same `StandardMaterial3D` on both derived nodes |
| Step 4 scene (`phase3_first_person_mosin_grip.tscn`) | ✅ Untouched |
| All gameplay scenes, controllers, cameras | ✅ Untouched |

---

## 6. Visual Evidence

All frames rendered at 1280×720 on Intel UHD 620 (GL Compatibility) using [`temp_mosin_geometry_diagnostic.tscn`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/scenes/testing/temp_mosin_geometry_diagnostic.tscn):

| File | Dimensions | Description |
|---|---|---|
| `component_isolation_gallery_all.png` | 1280×720 | All 75 components in an 8×10 grid, each colorized by hue |
| `component_isolation_gallery_largest12.png` | 1280×720 | Top 12 components (IDs 1–12) in a 4×3 close-up grid |
| `component_ids_on_complete_rifle.png` | 1280×720 | Component ID labels overlaid on the complete rifle |
| `original_mosin_side_view.png` | 1280×720 | Full rifle, 2K textures, Step 4 production framing |
| `derived_reassembled_step4_grip.png` | 1280×720 | Fixed + bolt meshes reassembled in Step 4 grip pose |
| `derived_receiver_without_candidate_bolt.png` | 1280×720 | Fixed mesh only (bolt #07 removed) — receiver gap visible |
| `candidate_bolt_in_step4_frame.png` | 1280×720 | Isolated bolt handle close-up, FOV 30° |

Preview directory: `docs/asset_readiness_previews/phase3/recovery_step5a/`

---

## 7. Regression Test Summary

All five gameplay regression suites executed sequentially using Godot 4.7.2 `--headless` mode:

| Suite | Script | Passed | Failed | Skipped | Exit | Status |
|---|---|---|---|---|---|---|
| **Phase 3B** | `phase_03b_runtime_check.gd` | 28 | 0 | 0 | 0 | ✅ **PASSED** |
| **Phase 4A** | `phase_04a_runtime_check.gd` | 12 | 0 | 0 | 0 | ✅ **PASSED** |
| **Phase 4B** | `phase_04b_runtime_check.gd` | 39 | 0 | 1 (headless OS mouse) | 0 | ✅ **PASSED** |
| **Phase 4C** | `phase_04c_runtime_check.gd` | 56 | 0 | 0 | 0 | ✅ **PASSED** |
| **Phase 5C** | `phase_05c_runtime_check.gd` | 35 | 0 | 0 | 0 | ✅ **PASSED** |
| **Total** | | **170** | **0** | **1** | — | ✅ **ALL PASSED** |

> Phase 4B's skipped test ("OS mouse capture is unavailable in a headless display server") is a known, pre-existing headless limitation. It does not indicate a regression.

---

## 8. Preservation Checklist

| Item | Status |
|---|---|
| `mosin_nagant_lowpoly.glb` source unchanged | ✅ |
| `assets/all_assets/` unchanged | ✅ |
| Original source assets unchanged | ✅ |
| Existing Mission 01 unchanged | ✅ |
| Existing player controller unchanged | ✅ |
| Existing player camera unchanged | ✅ |
| Existing weapon systems unchanged | ✅ |
| Step 4 Mosin grip prototype unchanged | ✅ |
| Step 1–3 German rifle prototypes unchanged | ✅ |
| Git: No staged changes added | ✅ |
| Git: README merge conflict preserved | ✅ |
| Diagnostic files preserved on disk | ✅ |

---

## 9. Git Status (Post-Step 5A)

```
 M docs/FIRST_PERSON_MOSIN_GRIP_REPORT.md           ← updated during Step 4 (pre-existing)
?? assets/library/derived/                           ← derived scene (Step 5A output, untracked)
?? docs/MOSIN_BOLT_GEOMETRY_EXTRACTION_REPORT.md    ← new (Step 5A)
?? docs/PHASE_3_RECOVERY_STEP_5A_REPORT.md          ← new (Step 5A)
?? docs/asset_readiness_previews/phase3/recovery_step5a/  ← new (Step 5A)
?? scenes/testing/temp_mosin_geometry_diagnostic.tscn    ← preserved investigation artifact
?? scripts/testing/temp_mosin_geometry_diagnostic.gd     ← preserved investigation artifact
```

No staged files. No commits made. README untouched. Pre-existing untracked files from Steps 1–4 preserved.

---

## 10. Acceptance Criteria Verification

| Criterion | Result |
|---|---|
| 1. All 75 components inspected | ✅ Full CSV inventory generated and documented |
| 2. Bolt handle identified (#07) | ✅ 916-tri external shell, ball knob confirmed |
| 3. Bolt body identified (#12) | ✅ 538-tri cylinder |
| 4. Cocking piece identified (#09) | ✅ 720-tri connector/guide rib |
| 5. Receiver identified (#04) | ✅ 1,234-tri barrel + action |
| 6. Magazine/trigger guard identified (#05, #11, #43) | ✅ All confirmed |
| 7. 0.00001 tolerance verified — no false merges | ✅ Invariant across 100× range |
| 8. Bolt genuinely separable (not invented) | ✅ Zero shared vertices with receiver |
| 9. Non-destructive derived scene produced | ✅ `mosin_bolt_geometry_split.tscn` saved |
| 10. Original GLB preserved | ✅ |
| 11. Visual evidence rendered and inspected | ✅ 7 captures at 1280×720 |
| 12. Regression suites pass | ✅ 170 passed, 0 failed |
| 13. Gameplay untouched | ✅ |
| 14. No reload animation created | ✅ (deferred to Step 5B) |

---

## 11. Next Steps (Deferred — Awaiting Owner Review)

The following are **not started** and require explicit owner approval before proceeding:

- **Step 5B:** Bolt travel animation (handle lift + rearward pull + return)
- **Step 5B:** Complete bolt group (#07 + #09 + #12) assembly and slide path constraint
- **Step 5B:** Bolt cycle sound integration
- **Step 5B:** Spent case particle/instance
- **PPSh-41 integration:** Out of scope for Step 5A and 5B
- **Gameplay integration:** Out of scope for all prototype steps

**STOP. Awaiting owner review and approval before Step 5B.**

---

## 12. References

- [`docs/MOSIN_BOLT_GEOMETRY_EXTRACTION_REPORT.md`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/docs/MOSIN_BOLT_GEOMETRY_EXTRACTION_REPORT.md)
- [`docs/PHASE_3_RECOVERY_STEP_4_REPORT.md`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/docs/PHASE_3_RECOVERY_STEP_4_REPORT.md)
- [`docs/FIRST_PERSON_MOSIN_GRIP_REPORT.md`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/docs/FIRST_PERSON_MOSIN_GRIP_REPORT.md)
- [`assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn)
- [`docs/asset_readiness_previews/phase3/recovery_step5a/`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/docs/asset_readiness_previews/phase3/recovery_step5a/)
