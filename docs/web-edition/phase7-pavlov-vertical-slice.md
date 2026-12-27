# Phase 7 — Pavlov's House Vicinity Playable Vertical Slice (Web Edition)

Local only: no commit / push / deploy. Godot project untouched. Campaign
missions 1–6 and `/map-reference` (Phases 1–6) preserved; the slice is a
separate always-unlocked Mission Select entry ("7. Pavlov's House Vicinity —
Vertical Slice ★ slice") and `?mission=7`.

## Evidence classification (no exact reconstruction claimed)
| Item | Level |
|---|---|
| Four-storey apartment block defended Sep–Nov 1942 near a square / the Volga | DOCUMENTED |
| Street / square / block layout, fountain, tram rails, barricades, annex | INSPIRED (compressed for play) |
| Objectives, enemy spawns, ammo pickups, objective marker | FICTIONAL (game design) |
| Modern OSM footprint positions | INSPIRED — ±75 m uncertainty (Phase 6), not used as exact 1942 geometry |

The briefing states this in-game. No fictional event is presented as history.

## Environment
Four-storey apartment block (broken roofline, 32 windows with lintels/sills,
balconies), east ruined blocks, enterable ground-floor annex with doorway,
square fountain basin, shell craters, puddles, tram rails + instanced
sleepers, instanced rubble/bricks, rubble-pile cover cores, sandbag lines,
burnt beams, bent lamp posts, barbed-wire obstacle, animated smoke columns,
burning barrels with flickering lights, distant ruined skyline + factory
chimneys. Dawn sun + warm bounce light, fog. All major geometry has Rapier
AABB colliders (existing physics); instanced small debris is visual only.

## Gameplay / spawns
Player spawn (0, 8) behind split sandbag cover. Three objectives northward
(fountain → apartment frontage → far barricade), existing enemy AI and
Mosin/PPSh preserved. Four walk-over ammo pickups (Mosin +20 ×2, PPSh +105
×2), positions in `PAVLOV_SLICE.pickups` (src/game/data.ts).

## Assets / licences
Only previously verified assets: Poly Haven CC0 textures/props and CC-BY-4.0
Sketchfab models already in `web/public/assets/` (see ASSET_MANIFEST.md and
Credits screen). New geometry is original procedural. Unknown-licence assets
remain HOLD and unused. No new downloads in this phase.

## Performance settings
Quality tiers scale detail (`PAVLOV_SLICE.detail`): rubble 90/220/420,
bricks 60/160/320, wire loops 12/24/40, smoke 2/4/6, fire lights 0/1/2
(low/medium/high), on top of existing pixel-ratio/shadow tiers. Instancing
keeps debris to 3 draw calls. UHD 620 FPS: NOT MEASURED — TARGET HARDWARE
UNAVAILABLE (headless screenshot FPS is SwiftShader, not a PC number).

## Verification
- Vitest: 41/41 (4 new pavlov tests: slice separation, evidence labels,
  bounds/objective order/pickups, quality scaling).
- TypeScript + production build: pass.
- Headless Chromium `?mission=7`: RAPIER_READY + ASSETS_READY (10/10),
  screenshot `workspace/your_files/stalingrad-web/web_pavlov_slice.png`.
- NOT TESTED: pointer-lock manual play, full slice playthrough, UHD 620 FPS.
