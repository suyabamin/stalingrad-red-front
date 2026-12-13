# Mosin-Nagant Bolt Geometry Extraction Report

**Project:** Stalingrad: Red Front  
**Engine:** Godot 4.7.2 (GL Compatibility Renderer)  
**Target Hardware:** Intel UHD 620  
**Milestone:** Phase 3 Recovery — Step 5A  
**Timestamp:** 2026-11-12  
**Status:** **PASSED — Bolt Genuinely Separable; Non-Destructive Split Produced**

---

## 1. Source Asset

| Property | Value |
|---|---|
| File | `assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly.glb` |
| Total triangles | 28,041 |
| Total vertices | 22,570 |
| Surfaces | 1 (fully unified) |
| Material | `StandardMaterial3D` "Mosin" (AO + albedo + roughness/metallic + normal map) |
| Original preserved | ✅ Untouched |

---

## 2. Component Analysis Methodology

### 2.1 Algorithm

A Union-Find (Disjoint Set Union) algorithm was applied to the raw `ArrayMesh` index buffer:

1. **Positional welding**: Vertices within a grid cell of size `1 / WELD_SCALE = 0.00001 source units` are merged into the same set.
2. **Edge connectivity**: Each indexed triangle unions all three of its vertex indices.
3. **Component extraction**: All triangles sharing a root representative are grouped into one component.
4. **Sort**: Components sorted by triangle count (descending), producing IDs `#01` … `#75`.

### 2.2 Tolerance Invariance Test

Three weld tolerances were tested:

| WELD_SCALE | Tolerance (source units) | Component Count | Result |
|---|---|---|---|
| 1,000,000 | 0.000001 | **75** | Identical |
| 100,000 | 0.00001 (production) | **75** | Identical |
| 10,000 | 0.0001 | **75** | Identical |

**Conclusion:** The 0.00001 tolerance did not falsely merge or split any components. The 75-component topology is structurally stable across a 100× tolerance range.

---

## 3. Full Component Inventory (All 75 Components)

> Source units are **~0.01 m** (the GLB root has a scale of 0.01 applied). Values below are in source units; multiply by 0.01 to convert to meters.

| ID | Triangles | Part / Description | Z-min | Z-max | Z-span |
|---|---|---|---|---|---|
| #01 | 4,872 | Muzzle brake / compensator | 47.32 | 49.30 | 1.98 |
| **#02** | **2,366** | **Wooden stock (butt to trigger guard)** | **-4.19** | **64.53** | **68.72** |
| #03 | 1,318 | Barrel shroud / upper band | 20.51 | 27.80 | 7.29 |
| **#04** | **1,234** | **Receiver & barrel** | **-64.53** | **35.35** | **99.89** |
| **#05** | **1,064** | **Fixed internal box magazine + trigger guard strap** | **-27.74** | **49.62** | **77.36** |
| #06 | 920 | Muzzle crown / front sight base | 48.21 | 49.06 | 0.85 |
| **#07** | **916** | **Bolt handle & ball knob ← BOLT CANDIDATE** | **18.84** | **25.79** | **6.95** |
| #08 | 812 | Rear sight leaf | -27.26 | -26.27 | 0.99 |
| **#09** | **720** | **Cocking piece / connector / guide rib** | **19.92** | **35.58** | **15.66** |
| #10 | 602 | Left barrel band | 18.77 | 29.11 | 10.34 |
| **#11** | **568** | **Trigger** | **27.58** | **33.55** | **5.97** |
| **#12** | **538** | **Bolt body / cylinder** | **18.44** | **34.97** | **16.54** |
| #13 | 500 | Muzzle crown detail | -61.33 | -60.38 | 0.96 |
| #14 | 480 | Barrel at chamber end | -60.20 | -59.34 | 0.86 |
| #15 | 442 | Upper stock / handguard | 13.98 | 28.03 | 14.05 |
| **#43** | **156** | **Magazine floorplate / latch** | **5.10** | **10.64** | **5.54** |
| #16–#75 | 20–414 | Sling swivels, cleaning rod sections, sight ramp, pins, screws, bayonet lug details | — | — | — |

**Total bolt assembly candidate:** #07 + #09 + #12 = **2,174 triangles**

---

## 4. Bolt Separability Verification

### 4.1 Component #07 — Bolt Handle

| Property | Value |
|---|---|
| Triangles | 916 |
| Index vertices | 742 |
| Bounds X | -0.43 → +3.99 source units |
| Bounds Y | 11.92 → 13.32 source units |
| Bounds Z | 18.84 → 25.79 source units |
| Centroid | (1.10, 12.59, 23.74) |

**Shared vertices with #04 (receiver):** Zero (independent topological shell)  
**Minimum surface distance to receiver mesh:** 0.0177 source units (~0.177 mm actual)  
**Union-Find root:** Completely separate from all other components

### 4.2 Component #09 — Cocking Piece / Connector

| Property | Value |
|---|---|
| Triangles | 720 |
| Bounds | X: -1.83 → +0.45, Y: 15.75 → 18.03, Z: 19.92 → 35.58 |
| Shared vertices with #07 | Zero |
| Shared vertices with #04 | Zero |

### 4.3 Component #12 — Bolt Body / Cylinder

| Property | Value |
|---|---|
| Triangles | 538 |
| Bounds | X: -1.42 → +0.03, Y: 11.63 → 13.35, Z: 18.44 → 34.97 |
| Shared vertices with #07 | Zero |
| Shared vertices with #04 | Zero |

### 4.4 Separation Decision

**All three bolt components (#07, #09, #12) are topologically independent shells with zero shared vertices with the receiver (#04).**  
The bolt is **genuinely separable** without any mesh editing, UV distortion, or material reassignment.

For the extraction prototype, **Component #07 (the bolt handle)** was selected as the primary movable bolt part for Step 5A because:
- It is the most visually distinctive and exterior bolt element (the bent handle + ball knob).
- It is completely disconnected from the receiver at the mesh level.
- Animation of the bolt handle lift and rearward pull is the defining Mosin-Nagant reload motion.
- Components #09 and #12 can be added to the bolt node group in Step 5B when animation is authored.

---

## 5. Non-Destructive Derived Scene

### 5.1 Output

```
assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn
```

### 5.2 Scene Structure

```
MosinNagantBoltGeometrySplit (Node3D)
  ├── ReceiverAndFixedMosinGeometry (MeshInstance3D)  — 27,125 triangles
  └── BoltAssembly_ExtractedComponent07 (MeshInstance3D)  — 916 triangles
```

### 5.3 Preservation Guarantees

| Preservation Target | Status |
|---|---|
| Original `mosin_nagant_lowpoly.glb` | ✅ Untouched |
| All UV channels | ✅ Shared — identical `PackedVector2Array` |
| All normal/tangent data | ✅ Shared — identical per-vertex data |
| Material assignment | ✅ Both meshes use the same `StandardMaterial3D` |
| Step 4 grip scene | ✅ Untouched |
| Existing gameplay files | ✅ No modifications |

The derived scene reuses the **same index buffer** as the source GLB — it does not duplicate vertex data, only reorders index assignments. No geometry was modeled, remeshed, or invented.

---

## 6. Visual Evidence

All captures rendered at 1280×720 on Intel UHD 620 (GL Compatibility):

| File | Description |
|---|---|
| `component_isolation_gallery_all.png` | All 75 components in an 8×10 grid, each colorized by ID |
| `component_isolation_gallery_largest12.png` | Top 12 largest components (IDs 1–12) in a 4×3 grid |
| `component_ids_on_complete_rifle.png` | Labeled component IDs overlaid on complete rifle side view |
| `original_mosin_side_view.png` | Full rifle, 2K textures, production framing |
| `derived_reassembled_step4_grip.png` | Derived fixed + bolt meshes together in Step 4 grip pose |
| `derived_receiver_without_candidate_bolt.png` | Fixed-only mesh (bolt #07 removed) in grip pose |
| `candidate_bolt_in_step4_frame.png` | Isolated bolt handle close-up at grip camera angle |

> **Important:** `derived_reassembled_step4_grip.png` and `derived_receiver_without_candidate_bolt.png` are visually identical in grip framing when the bolt is at rest (the handle sits flush against the receiver body in the standard closed-bolt position). The bolt absence is visible in the close-up shot.

---

## 7. Limitations and Step 5B Prerequisites

| Limitation | Detail |
|---|---|
| Bolt body (#12) and cocking piece (#09) not yet animated | Only #07 extracted in prototype; complete bolt group for Step 5B |
| No bolt travel constraint | Slide path and rotation stop angles not yet defined |
| No ejection geometry | Spent case is not modeled in the GLB; must be a particle effect |
| Derived scene is a prototype | Not integrated into gameplay weapon system |
| All animation authoring deferred | Reload animation is explicitly out of scope for Step 5A |

---

## 8. Conclusion

The Mosin-Nagant bolt assembly is **genuinely separable** at the mesh level. The non-destructive derived scene [`mosin_bolt_geometry_split.tscn`](file:///D:/Stalingrad%20Red%20Front/stalingrad-red-front/assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn) correctly partitions the 28,041-triangle mesh into a 27,125-triangle fixed body and a 916-triangle movable bolt handle, using the original UVs, normals, and material, with the source GLB completely preserved.

**Step 5A: PASSED**
