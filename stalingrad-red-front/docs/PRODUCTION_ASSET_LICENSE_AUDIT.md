# Production Asset License Audit — Phase 3

| Asset | Evidence/status | Phase 3 disposition |
|---|---|---|
| Incoming German low-poly soldier FBX/PNG | No license/attribution file found in the incoming folder per Phase 2 inventory; unresolved | Do not redistribute or integrate pending exact source terms |
| Incoming Mosin GLB/maps | No license file or verified metadata per Phase 2 inventory; unresolved | Do not redistribute or integrate pending exact source terms |
| Incoming first-person arms FBXs/Blend/PNG | No license/attribution file found per Phase 2 inventory; unresolved | Do not redistribute or integrate pending exact source terms |
| Incoming PPSH folder | Empty; no asset or license | No incoming asset to license |
| Existing WW2 weapons pack PPSH | Local `assets/library/weapons/soviet/ww2_weapons_pack/license.txt`; J.AkioHonda, CC BY 4.0, attribution required | Existing candidate can be evaluated under those terms; preserve attribution and source |
| Quaternius Universal Animation Library | Prior audit records creator/listing CC0 candidate, but package was not downloaded or inspected | Not an acquired clip or proof of any specific animation |
| Mixamo | Prior audit records service license lead, no project clip acquired or retargeted | Not an acquired asset |

A downloadable page or a general library listing is not item-level proof for assets without a source file. No new asset was downloaded in this phase. This audit does not grant permission for integration or redistribution of unresolved incoming assets.

## Current item-level audit — 2026-12-14

Statuses describe license evidence only; production acceptance also requires technical, visual, performance, and owner review. Vocabulary: VERIFIED, VERIFIED WITH CONDITIONS, UNKNOWN, NOT PERMITTED, NOT APPLICABLE.

| Asset | Exact file/source evidence | Creator/license/terms | Status | Production approved? |
|---|---|---|---|---|
| German soldier FBX | `assets/library/incoming_downloads/german_soldie/LowpolySoldier/LowpolySoldier.fbx`; no adjacent license | Exact source/author/license not located. A separate licensed library GLTF does not prove this file's coverage. | UNKNOWN | No |
| German soldier texture | `assets/library/incoming_downloads/german_soldie/LowpolySoldier/LowpolySoldier_Texture.png`; no adjacent license | Texture coverage/provenance unknown. | UNKNOWN | No |
| StG 44 mesh | `assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf`, node `STG 44_28`; same-folder `license.txt` identifies the exact pack as J.AkioHonda, CC BY 4.0, and provides the required credit; the matching [Sketchfab source listing](https://sketchfab.com/models/4242e664ec1a489b99dc0d543f958915) names J.AkioHonda. | Exact scene and pack license now match. A historical Step 1 report names TastyTony, inconsistent with the local source package; treat that report's creator line as erroneous and retain the pack's supplied attribution. Share only with full attribution, source/license links, and modification notice. | VERIFIED WITH CONDITIONS | No; static prototype QA and production review remain incomplete |
| Mosin GLB and texture maps | `assets/library/incoming_downloads/mosin_nagant/`; no license file found | Author/license/map coverage unknown. | UNKNOWN | No |
| Derived Mosin geometry | `assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn` | Derivative of Mosin source with unresolved rights. | UNKNOWN | No |
| First-person arms FBX/texture | `assets/library/incoming_downloads/first_person_arms/fps arms/FPS ARMS RIG 1.fbx`, `new_diff.png`; no item-level license | Author/license/attribution unknown. | UNKNOWN | No |
| PPSH body and magazine | `assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf`, nodes `PPSH 41_23`, `PPSH 41 Magazine_27`; same-directory license names the pack | J.AkioHonda, CC BY 4.0. Exact nodes are present in the licensed pack scene. Required credit: “This work is based on ‘WW2 Low Poly Weapons Pack’ (https://sketchfab.com/3d-models/ww2-low-poly-weapons-pack-4242e664ec1a489b99dc0d543f958915) by J.AkioHonda (https://sketchfab.com/AkioHonda) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).” | VERIFIED WITH CONDITIONS | No; asset QA incomplete |
| Temporary German fire audio | Script references `assets/library/audio/weapons/soviet/mosin_fire.wav` | Not an StG 44 recording; exact source license and suitability unverified. | UNKNOWN | No |
| Temporary German reload audio | Script references `assets/library/audio/weapons/soviet/mosin_reload.wav` | Not an StG 44 recording; exact source license and suitability unverified. | UNKNOWN | No |
| Procedural prototype animation/effects | Reviewed project GDScript; no external animation file referenced | No third-party animation asset identified; underlying models/textures remain separately uncleared. | NOT APPLICABLE | No gameplay integration approved |
| New clip/cartridge/animation/audio | None created or sourced in this execution | No new external asset acquired. | NOT APPLICABLE | No |

### Evidence and limitation

The local `assets/library/weapons/soviet/ww2_weapons_pack/license.txt` names the same pack as the local GLTF, and the GLTF contains both the PPSH nodes and `STG 44_28`. The [Sketchfab model listing](https://sketchfab.com/models/4242e664ec1a489b99dc0d543f958915) corroborates J.AkioHonda as creator; the official [CC BY 4.0 deed](https://creativecommons.org/licenses/by/4.0/deed.en) permits commercial sharing/adaptation with appropriate credit, a license link, and notice of changes. The old Step 1 creator line conflicts with this item-level evidence and should not be used as attribution. Existing source license files were preserved. No external asset was downloaded.

### Required next action

The StG 44 creator/source discrepancy is resolved by the exact local pack license and matching source listing; retain the supplied J.AkioHonda attribution. Obtain item-level license evidence for the incoming soldier, Mosin, first-person arms, textures, and audio before production approval. Keep UNKNOWN assets out of production builds.

## Master prompt follow-up — 2026-12-14

Reconfirmed the local weapons-pack license, matching GLTF, and source listing. The PPSH validation derivative and static prototype carry source/CC BY attribution metadata and a modification notice. The incoming soldier FBX remains a separate unlicensed file; the licensed Wehrmacht GLTF elsewhere in the project does not establish that it is the same asset. Mosin, arms, and temporary audio remain UNKNOWN. No asset is production-approved by this audit.
