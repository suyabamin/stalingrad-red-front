# Phase 4 — Historical Stalingrad Research (methodology)

## Principle
Modern OSM/OpenFreeMap geography is NOT 1942 evidence. Historical placement
needs a period or scholarly source, a rights check, and a confidence level.
Coordinates are never guessed: unlocated features carry `lngLat: null`.

## Source register (verified live 2026-12-27)
| Source | Rights | Use |
|---|---|---|
| Wikimedia Commons, Category: Maps of the Battle of Stalingrad (95 files) https://commons.wikimedia.org/wiki/Category:Maps_of_the_Battle_of_Stalingrad | Per-file; US-govt-derived = PD, others vary | Candidate period maps; check each file page before use |
| Ziemke, *Stalingrad to Berlin* (US Army CMH 1968) https://www.ibiblio.org/hyperwar/USA/USA-EF-Defeat/index.html + govinfo PDF | US government, PD | Operational maps incl. Stalingrad Nov–Dec 1942 |
| Wikivoyage Volgograd https://en.wikivoyage.org/wiki/VOG | CC BY-SA | Coordinate cross-check only |
| OpenStreetMap https://www.openstreetmap.org/copyright | ODbL | Modern control points only |

Library of Congress: no freely downloadable 1942 Stalingrad city plan was
verified in this pass (a 1972 GUGK commemorative map is held by LoC but is
Soviet-copyrighted and sold commercially) — recorded as a gap, not used.

## Feature manifest
In code: `web/src/map-reference/historical.ts` (single source of truth,
unit-tested). Verified + mapped: Pavlov's House, Mamayev Kurgan, centre
control point. Unlocated pending georeferencing of a PD period map:
Tractor Factory, Barrikady, Red October, Grain Elevator, Univermag.

## Georeferencing method (next step, not yet done)
1. Pick a PD city map from Commons (record file-page licence screenshot/URL).
2. Control points: Volga bank, central station, Mamayev Kurgan, Pavlov's House.
3. Affine warp in QGIS/GDAL; report RMS error; reject if >50 m in centre.
4. Digitise factory footprints; store confidence + RMS per feature.
5. Only then promote features from `unlocated` to `probable/verified`.

## Validation
Vitest: non-verified features have no coordinates; every feature cites a
registered https source; verified coords inside Volgograd bbox.
