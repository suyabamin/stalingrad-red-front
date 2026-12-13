# PPSH-41 Final Asset Report

## Current execution update — 2026-12-14

Inspected `assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf` and its local license without copying or editing them. Root `PPSH 41_23` has `Object_58` (160 triangles, `Wood_Parts`) and `Object_59` (2,496 triangles, `BlackMetalParts`). The separately named `PPSH 41 Magazine_27` has `Object_68` (888 triangles, `BlackMetalParts`). Total body plus magazine geometry is 3,544 triangles. The magazine is a separate static node; animation/removal is not established. The pack folder has GLTF, BIN, import sidecar, and license files; no standalone texture image files were found. Material names exist in GLTF, but texture-map availability is not demonstrated.

| Check | Result |
|---|---|
| Available in project | Yes, inside existing Soviet weapons pack |
| Imported | GLTF and import sidecar present |
| Structurally inspected | Yes; body and separate magazine, 3,544 triangles |
| Visually validated this execution | No; earlier preview is cropped/off-center |
| License evidence | Pack-local license names J.AkioHonda and CC BY 4.0, attribution required; named nodes are in that pack scene |
| License status | VERIFIED WITH CONDITIONS for pack-contained geometry; prescribed attribution required |
| Production approved | No; visual, texture, dimensions/orientation, and performance checks remain |
| Missing/blocked | Texture maps not located; movement/viewmodel fit not validated; Godot unavailable |

**Exact files changed:** this report only. No asset was downloaded, duplicated, or changed. GLTF JSON and mesh index counts were inspected; no Godot import/runtime or new screenshot ran. **Status: CONDITIONAL CANDIDATE, NOT PRODUCTION READY.** Render the isolated model and verify materials, dimensions, orientation, fit, performance, and attribution before approval.

## Objective

Determine whether a project-local PPSH candidate can be accepted for future isolated asset preparation.

## Work performed

Inspected the asset library, incoming PPSH folder, existing acquisition report, and local pack license. No asset was copied, downloaded, or modified.

## Exact files changed

This report only. Candidate model and license evidence remain unchanged.

## Technical evidence

- Incoming `assets/library/incoming_downloads/ppsh_41/` has no model files.
- A candidate exists at `assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf` with its own `license.txt`.
- The existing acquisition report identifies nodes `PPSH 41_23` and `PPSH 41 Magazine_27`, a static three-piece/3,544-triangle candidate, and states that moving-part articulation was not established.
- That report explicitly says its existing preview was cropped and is not visual acceptance evidence.

## Test commands and actual results

Static file/library and report review only. No importer validation, complete diagnostic render, measurement, or first-person fit test was run because Godot is unavailable.

## Known limitations and status

**Status: CONDITIONAL CANDIDATE / NOT ACCEPTED.** Exact per-item coverage by the pack license, complete model framing, scale/orientation, texture quality, moving parts, and performance remain unverified. No replacement candidate was acquired.

## Next required action

Render the named candidate fully framed in an isolated scene, verify its geometry and scale/orientation, confirm the asset is covered by the pack license, and assess first-person fit without gameplay integration.

## Master prompt follow-up — 2026-12-14

Static GLTF inspection measured 7,094 accessor vertices and 3,544 triangles: `Object_58` wood (320/160), `Object_59` metal (4,964/2,496), `Object_68` magazine (1,810/888). All three have UV0 and normals; the two factor-only materials reference no textures or images. Body root scale is approximately 0.0811603 on each axis, and its longest world dimension is 0.830294 m along X. The GLTF only segments wood/metal body geometry; receiver, barrel, sights, and trigger are not separate named nodes, so visual component identification remains unverified. The separate magazine's closest body vertex is 18.74 mm away while AABBs overlap; this does not prove a fitted detachable well.

Created `assets/library/derived/ppsh_41/ppsh_41_prototype.gltf`, retaining the exact source transforms, accessors, materials, UVs, normals, source BIN reference, and CC BY attribution. It adds a pivot at the transformed magazine bounds center and preserves source coordinates within 2.22e-15. It is a static assembly only: no removal/reinsertion test or visual acceptance is claimed. The local pack license and matching source listing identify J.AkioHonda, CC BY 4.0; retain attribution and change notice.
