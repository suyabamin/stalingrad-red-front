# Mosin Complete Bolt Assembly Report

## Current execution update — 2026-12-14

Rechecked the Step 5A component inventory and inspected the historical component gallery. Coordinates are GLB mesh units; the existing report states root scale 0.01.

| Component | Triangles | X bounds | Y bounds | Z bounds | Static interpretation |
|---|---:|---:|---:|---:|---|
| #04 | 1,234 | -2.028 to 0.644 | 10.892 to 13.566 | -64.533 to 35.354 | Receiver/barrel per Step 5A |
| #07 | 916 | -0.431 to 3.994 | 11.923 to 13.315 | 18.840 to 25.789 | Handle/knob per Step 5A |
| #09 | 720 | -1.830 to 0.448 | 15.754 to 18.031 | 19.920 to 35.580 | Cocking-piece/connector label is historical; mating with #12 unverified |
| #12 | 538 | -1.416 to 0.033 | 11.625 to 13.354 | 18.437 to 34.972 | Bolt-body label is historical; mating with #09 unverified |

The longitudinal ranges overlap, but #09 and #12 have a 2.4 source-unit gap between reported Y bounds. Bounding boxes and the color gallery do not establish the correct pivot or mechanical contact. No parts were grouped on proximity alone.

**Exact files changed:** this report only. Source GLB and existing derived scene untouched.

**Tests/results:** read-only CSV and saved-scene inspection plus historical gallery visual inspection. Godot 4.7.2 is unavailable, so no resource load, assembly test, or new capture ran.

**Status: BLOCKED; complete moving assembly not implemented.** Verify mating faces/transforms in Godot, then extract only physically verified moving pieces. Existing derived scene extracts #07 only.

## Objective

Establish whether a mechanically complete bolt can be derived from the Mosin GLB without changing the source asset.

## Work performed

Inspected the existing Step 5A report, geometry extraction script, and saved derived scene. No new geometry or scene was generated because the Godot 4.7.2 executable was unavailable and the existing extraction artifact is a user-created untracked file.

## Exact files changed

This report only. Existing source GLB, derived scene, Step 4 implementation, and Step 5A diagnostic remain unchanged.

## Technical evidence

Step 5A identifies independent shells #07 (916 triangles, bolt handle/knob), #09 (720 triangles, cocking piece/connector/guide rib), and #12 (538 triangles, bolt body/cylinder), with #04 as receiver/barrel. However, static inspection of `assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn` shows nodes `ReceiverAndFixedMosinGeometry` and `BoltAssembly_ExtractedComponent07` only. It does not show #09 or #12 as extracted nodes or a combined bolt pivot. Thus the topology findings support a possible assembly, but the delivered scene does not implement it.

## Test commands and actual results

Static commands: `rg` on the derived scene node declarations and source review of `scripts/testing/temp_mosin_geometry_diagnostic.gd`. Result: one extracted shell is present. Godot load/runtime validation was not run because no executable was found.

## Known limitations and status

**Status: BLOCKED / not complete.** Relative physical relationships and transforms for the full three-part assembly have not been validated in an executed scene. No acceptance render exists for the assembled moving group.

## Next required action

Use the existing topology analysis to derive #07/#09/#12 together while keeping #04 and fixed geometry stationary. Preserve source transforms/material/UV/normal data, validate alignment in Godot, and capture the closed assembly before implementing travel.

## Master prompt follow-up — 2026-12-14

The offline script now measures triangle-surface gaps and closest face normals for all six selected pairs. #09/#12 remains separated by 2.428698 mesh units (24.287 mm at the GLB root scale 0.01); #04/#09 is 23.496 mm and #07/#09 is 29.774 mm. #04/#07, #04/#12, and #07/#12 have zero minimum triangle-surface distance, indicating overlap/intersection in the static source representation rather than validated mating. Normal angles also do not define a common fitted joint. Component roles remain labels from the historical inventory, not source GLB names. **Decision remains BLOCKED: do not create or claim a complete moving bolt assembly without visual surface-fit and pivot evidence.**
