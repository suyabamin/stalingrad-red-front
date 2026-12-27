# Phase 22 — Graphics, Detail & 3D Guns (Web Edition)

Owner direction: continue the loop, enhance graphics, add detail, add guns
from the uploaded 3D assets, push.

## Graphics
- Per-mission look table (`web/src/game/graphics.ts`): sky gradient dome
  (shader, sun disc + glow), fog colour/range, sun colour/intensity/
  position, hemisphere light, ACES exposure, shadow extent, dust density,
  cloud count — distinct for river/streets/house/factory/encirclement/
  final/pavlov.
- Soft shadows (PCFSoft, radius 3), tighter per-mission shadow camera,
  medium shadow map 1024→1536, high 2048, low off (unchanged).
- Materials: normal-map strength, env intensity, metalness for low-
  roughness (steel) materials; viewmodel fill light so guns read in shade.
- Sky detail: instanced clouds, barrage balloons with cables, drifting
  dust/ash motes (single Points draw, quality-scaled).
- CSS vignette + warm grade overlay (zero GPU post-processing cost).

## Detail (instanced, quality-scaled, edge placement, no colliders)
Burnt beams, planks, shell casings (medium/high), telegraph poles with
crossarms and sagging wires (one LineSegments). Counts in
`detailCounts()`; house interior keeps its own dressing.

## 3D guns from uploaded assets
Inventory of the owner-uploaded `ww2_weapons_pack` (J.AkioHonda,
CC-BY-4.0, license.txt verified in repo): PPSh-41, TT Pistol, Mauser C96,
STG 44, Thompson, M1 Garand, Springfield, M1911, grenades, knives, ammo.
Extracted (accessor-sliced GLB, originals untouched):
- `ppsh41.glb` (274 KB) — player viewmodel key 2 (was procedural) and
  Volkov's held gun.
- `tt33.glb` (106 KB) — NEW player weapon key 4: semi-auto, 8-round mag,
  damage 26, own recoil/ADS/feel, HUD slot, reserve/checkpoint support.
- `mauser_c96.glb` (103 KB) — German officer held gun.
All three CC-BY-4.0 with credit in Credits + ASSET_MANIFEST, shipped in
BOTH builds. Viewmodel swap now bbox-centres models (pack offsets removed).
Not integrated: STG 44/Thompson/Garand/Springfield/M1911 (anachronistic or
wrong faction for Stalingrad 1942), grenades/knives/ammo props (no
gameplay system yet). Mosin/MP40 viewmodels remain owner uploads,
licence UNKNOWN, excluded from release-safe build as before.

## Verification
- Vitest 139/139 (5 new phase22 tests).
- Default build + audit 0 FAIL / 1 WARN; release-safe build + audit
  0 FAIL / 0 WARN (CC-BY guns present in release dist, UNKNOWN excluded).
- Headless Chromium screenshots missions 1–7 (SwiftShader software
  rendering — NOT UHD 620 FPS; bench JSON on owner PC still required).
- Draw calls: detail/sky additions are instanced/single-draw
  (~+8 draws/mission); bench harness unchanged for owner measurement.

## Controls
1 Mosin · 2 PPSh-41 · 3 MP40 · 4 TT-33 · R reload · right mouse ADS ·
E interact/AA gun · F squad hold/follow · G regroup.
