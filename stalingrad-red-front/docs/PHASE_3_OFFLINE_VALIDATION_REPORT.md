# Phase 3 Offline Validation Report

**Date:** 2026-12-14  
**Scope:** Offline source-geometry, static animation-code, reload-asset, and local-license inspection. No gameplay or original asset was modified. No Godot runtime result or new visual acceptance is claimed.

## Mosin bolt geometry: components #04, #07, #09, #12

Automated GLB parsing found one 28,041-triangle mesh with 22,570 accessor vertices. It has 75 disconnected triangle shells at each of three vertex-weld tolerances. The source mesh node has uniform 0.01 scale, so distances below are converted from mesh coordinates to meters.

| Component | Previous role label | Triangles | Dimensions in meters |
|---|---|---:|---:|
| #04 | receiver/barrel | 1,234 | 0.02672 × 0.02673 × 0.99887 |
| #07 | bolt handle/knob | 916 | 0.04425 × 0.01392 × 0.06949 |
| #09 | cocking-piece/connector | 720 | 0.02277 × 0.02277 × 0.15662 |
| #12 | bolt body/cylinder | 538 | 0.01449 × 0.01729 × 0.16535 |

The role names come from earlier component reports; the GLB itself has one mesh node and does not name these shells. The pair geometry supports #07 and #12 as distinct extractable pieces near the receiver: their bounds overlap the receiver bounds, with nearest vertex distances of 0.18 mm (#04/#07) and 1.00 mm (#04/#12); #07/#12 nearest vertices are 4.52 mm apart. These are vertex-to-vertex values, not triangle-surface collision tests.

The strongest assembly blocker is #09. Its Y bounds are 15.754–18.031 mesh units versus 11.625–13.354 for #12. The boxes are separated by 2.399 mesh units (23.99 mm after source scale); #09 is also 21.88 mm from the receiver bounds and 24.38 mm from #07 bounds. Their Z ranges overlap, but no source pivot, parent relationship, or mating geometry identifies a valid transform. A translation could force proximity, but mesh evidence does not establish the direction, fit, or whether #09 should move with the other two pieces. **Conclusion: #07 and #12 are extractable; the four-part complete moving bolt assembly is not yet supported by defensible mesh evidence. Do not represent it as assembled or animate travel from these bounds alone.**

## PPSH-41 body and magazine

The source is `assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf` plus its existing `scene.bin`. Exact source nodes are `PPSH 41_23` (two mesh nodes, 2,656 triangles total) and `PPSH 41 Magazine_27` (one separate mesh node, 888 triangles). The body transformed bounds are 0.830294 × 0.197140 × 0.134709 m; magazine bounds are 0.134709 × 0.144748 × 0.048090 m. The source has two materials, factor-only: `Wood_Parts` (base color 0.106664/0.0203133/0.00437697, metallic 0, roughness 0.6) and `BlackMetalParts` (0.0236338 grayscale, metallic 0.95, roughness 0.5). It has zero images and zero textures.

The audit records each source hierarchy transform and the magazine-root transform relative to the body root in `docs/phase3_offline_geometry_audit/geometry_audit.json`. Body and magazine world AABBs overlap, while the closest source vertices are 18.74 mm apart. This is a useful static placement, but AABB overlap and vertex proximity do not establish a fitted well, insertion path, or removable attachment. No Godot import or rendered inspection was performed.

An isolated derived GLTF is at `assets/library/derived/ppsh_41/ppsh_41_validation.gltf`. It retains the source accessor data/materials, has separate body and magazine nodes, normalizes to the body root, and references the existing source BIN by a relative URI. The offline verifier confirmed 3 mesh nodes, 3,544 triangles, a resolving BIN reference, unchanged source hashes, and exact source-to-derived transformed vertex agreement (maximum coordinate error 0). The derivative is static and remains unimported/unreviewed in Godot.

## Five-round Mosin stripper-clip reload

No Mosin-specific stripper clip or full 7.62×54R cartridge was found. A wider GLTF-name scan did find separate `M1 Garand Clip_12` and `Mauser Clip_22` meshes (92 and 44 triangles), plus projectile meshes labeled for .30-60 Springfield, .45 ACP, 9×19mm Parabellum, 7.62×25mm Tokarev, and 7.92×33mm Kurz. These are unrelated clips/projectiles, not a compatible Mosin clip and complete cartridge set. The Mosin GLB exposes only the static rifle mesh; no clip/round geometry was found in its folder. Existing first-person reload material concerns a detachable-magazine sequence. The mechanical reference describes five cartridges loaded from a temporary clip into the rifle's fixed internal magazine: [1954 manual (CIA archive)](https://www.cia.gov/library/abbottabad-compound/D2/D28A67053BC25AEF937C9CBC8C555239_MOSIN.PDF) and [American Rifleman overview](https://www.americanrifleman.org/content/a-look-back-at-the-mosin-nagant-91-30/).

**Finding:** the hand/receiver sequence can be planned from the existing rifle and arms, but this workspace does not contain validated Mosin clip/full-cartridge geometry. No five-round reload prototype was made because substituting other-caliber clip/projectile meshes would be misleading. Reload animation, five-round insertion, clip removal, and cycle measurements were not implemented or run.

## German soldier animation static QA

- `phase3_german_rifle_grip.gd` builds the right-hand rifle socket, standing/aiming overrides, finger curls, and two-bone arm placement in script. This confirms authored code paths only; no skeleton pose was run or visually inspected here.
- `phase3_german_firing_animation.gd` defines a 0.26 s method-track animation, key times 0/0.03/0.07/0.16/0.26 s, a ten-cycle drift routine, scripted muzzle/ejection effects, and a reference to Soviet `mosin_fire.wav`. The script's ten-cycle call was not executed in Godot during this run.
- `phase3_german_reload_animation.gd` defines a 2.40 s method-track reload with keys at 0/0.35/0.70/1.05/1.55/1.95/2.40 s. Its startup code requests five drift cycles and its capture sequence iterates three cycles; neither code path ran in this task. The script references Soviet `mosin_reload.wav`.
- Hand targets, effect transforms, and timing were read statically. IK reach, attachment contact, clipping, animation interpolation, drift values, audio playback, and screenshots remain unverified. The Soviet audio references remain temporary and are not approved as German weapon audio.

## Local license evidence

The existing PPSH and StG 44 come from the same local pack. `assets/library/weapons/soviet/ww2_weapons_pack/license.txt` identifies **WW2 Low Poly Weapons Pack**, J.AkioHonda, and CC BY 4.0 with a complete attribution statement; the [Sketchfab source listing](https://sketchfab.com/models/4242e664ec1a489b99dc0d543f958915) names the same creator. The [official CC BY 4.0 deed](https://creativecommons.org/licenses/by/4.0/deed.en) permits commercial reuse/adaptation subject to credit, license link, and change notices. The older Step 1 report's `TastyTony` creator line conflicts with this direct pack evidence and is treated as an attribution error in the current license audit. Keep attribution and modification notices with any shared derivative.

The active German soldier grip script loads the separate incoming FBX `assets/library/incoming_downloads/german_soldie/LowpolySoldier/LowpolySoldier.fbx`; that folder has no license file. A different library soldier asset has a local CC BY license, but no file identity match was established, so it does not clear the incoming FBX. The Mosin GLB/maps, first-person arms, and prototype audio likewise lack verified item-level license evidence in their source locations. They remain **UNKNOWN / not production-approved**.

## Automated checks and artifacts

`scripts/testing/phase3_offline_geometry_audit.mjs` uses Node.js standard library only. It parses the GLB/GLTF binary/accessors, topology, selected component bounds and pair gaps, transforms, PPSH materials, and source hashes; `--write` creates isolated report/CSV/JSON and PPSH derivative outputs, while `--verify` rechecks the derivative. It refuses to overwrite unrelated outputs and only recognizes its own marked artifacts for regeneration. `scripts/testing/phase3_static_qa.mjs` separately checks authored German animation durations/cycle counts, attachment/IK code presence, local license text, and searches filenames plus GLTF node names for clip/cartridge candidates, reporting unrelated ammunition geometry separately; it is explicitly static and makes no runtime claims.

Generated outputs:

- `docs/phase3_offline_geometry_audit/geometry_audit.json`
- `docs/phase3_offline_geometry_audit/mosin_component_inventory.csv`
- `docs/phase3_offline_geometry_audit/PHASE_3_OFFLINE_GEOMETRY_AUDIT.md`
- `assets/library/derived/ppsh_41/ppsh_41_validation.gltf`
- `assets/library/derived/ppsh_41/ppsh_41_prototype.gltf`
- `scripts/testing/phase3_static_qa.mjs`

Executed successfully: `node --check scripts/testing/phase3_offline_geometry_audit.mjs`, `node scripts/testing/phase3_offline_geometry_audit.mjs --write`, `node scripts/testing/phase3_offline_geometry_audit.mjs --verify`, `node --check scripts/testing/phase3_static_qa.mjs`, and `node scripts/testing/phase3_static_qa.mjs`. These are static offline validations. An automatic Godot project scan generated the PPSH `.import` metadata and `.godot/imported` cache, but no Godot scene was launched and no viewport, animation, or runtime behavior was inspected.

The same automatic scan generated `.import` metadata and translation sidecars for the CSV. It briefly changed `project.godot`'s feature marker from 4.7 to 4.8; I restored the file to its observed starting value. The generated sidecars/cache were preserved and not deleted.

## Next concrete task

With Godot available, inspect the isolated PPSH prototype's scale/orientation/materials and magazine seating visually, and record any transform correction only in the derived validation asset. Separately obtain rights provenance for the Mosin, incoming soldier, arms, and audio. Revisit the Mosin bolt only after a visual surface-fit and pivot/travel axis can be established; then prototype the five-round stripper clip in isolation using validated clip/cartridge geometry.

## Master prompt follow-up — 2026-12-14

Triangle-surface distances and closest-face normal angles were added to the Mosin pair analysis. #09/#12 is 2.428698 mesh units apart (24.287 mm at scale 0.01); #04/#09 is 23.496 mm and #07/#09 is 29.774 mm. Several other pairs have zero surface distance/intersection, but their nearest face-normal angles do not establish intended mating geometry. No bolt assembly or travel rig was made.

Created `assets/library/derived/ppsh_41/ppsh_41_prototype.gltf`, a static derivative with a convenience pivot at the magazine bounds center and CC BY attribution metadata. Its three mesh nodes retain 3,544 triangles; transformed source-to-prototype vertex error is 2.22e-15. The pivot is not an inferred attachment point and no detach test is included.
