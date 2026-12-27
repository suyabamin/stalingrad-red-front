# Phase 6 — Historical Spatial Validation (2026-12-27, local only)

Status: **PARTIAL** — data validation implemented and tested; georeferencing
accuracy remains unmeasured. No commit/push/deploy, no 3D, no image overlay.
Phase 2–5 local work preserved untouched except the legend preview below.

Code: `web/src/map-reference/spatialValidation.ts` (+ `.test.ts`, 9 tests).
Suite after Phase 6: **37/37 vitest**, `npm run build` pass.

## CRS and coordinate axis order
- Declared contract: WGS84, **EPSG:4326**, tuples `[lng, lat]` degrees
  (GeoJSON RFC 7946 / MapLibre `setLngLat` order). MapLibre display
  projection is Web Mercator (EPSG:3857) — display only, data stays 4326.
- Axis-swap detector: a `[lat, lng]` pair for Volgograd falls outside the
  lng/lat bbox (44.3–44.7 / 48.5–48.9) and is flagged `axis-swapped`.
  All 7 verified features pass; centre `[44.513, 48.708]` passes.
- **Known inconsistency (documented, not silently changed):**
  `web/public/assets/osm/manifest.json` stores `aoi.centre` as
  `[lat, lng]` = `[48.708, 44.513]`, opposite to code order. Pinned by the
  Phase 3 test; consumers must check per file. Fixing it is a Phase 3 data
  change and needs owner approval.

## Confidence and uncertainty
Declared ~1σ radius per feature (estimates from evidence, not residuals):
Pavlov's House ±75 m, Univermag ±75 m (building points); Mamayev Kurgan
±250 m; centre control point ±500 m; Barrikady ±500 m, Red October ±500 m,
Tractor Factory ±600 m (factory **site** points, not 1942 outlines).
Grain Elevator: unlocated, `lngLat: null`, no uncertainty — never guessed.
Rules enforced by test: non-verified ⇒ no coordinates; verified ⇒ inside
bbox, uncertainty declared, ≥2 sources (control point excepted).
Sanity: Univermag→Pavlov's House haversine ≈1.3 km; factory order
STZ → Barrikady → Red October is north→south with plausible spacing.

## GCP and checkpoint audit
| Map | GCPs | Affine | Redundancy | Check points | Status |
|---|---|---|---|---|---|
| Innenstadt Nov 1942 | 2 | underdetermined (needs ≥3) | 0 | 0 | INSUFFICIENT |
| Industriekomplexe | 3 | solvable, non-collinear, spread 0.79 | 0 (exact fit) | 0 | PARTIAL |

- With exactly 3 GCPs an affine fit is exact: residuals are 0 by
  construction, so **RMSE must not be claimed**.
- Neither map has an independent check point (withheld from the fit), so
  georeferencing error is **unmeasured**.
- Both sources are hand-drawn schematic sketches; GCP pixel fractions are
  estimates and distortion is unquantified. GCP lngLat values are checked
  identical to the feature register; pixel fractions within [0,1];
  no duplicate GCPs.
- Next step to leave PARTIAL: add verified station/Mamayev GCPs to
  Innenstadt (≥3 total) and ≥1 independent check point per map, then
  report check-point residuals before enabling any overlay.

## Rights audit
All 6 map candidates carry checked rights + https source. Pappenheim
sketches and Ziemke CMH: public domain. `Stalingrad city 1942.png`:
CC BY-SA 4.0 — flagged share-alike, **not bundled**. No historical map
image exists in `web/public`; candidates remain register-only. Audit
errors: 0.

## Legend preview (UI)
Historical toggle now shows a legend in the map panel: each verified
feature with its ±uncertainty, unlocated features listed as not shown,
and the PARTIAL/no-RMSE note. Marker popups include ±uncertainty.
Browser check in sandbox: page, controls, attribution and error UI render;
tile/style fetch is blocked by the sandbox proxy, so the ready-state
legend could not be screenshot-verified here (same limitation as Phase 1).
On the owner PC with internet it should appear after toggling
"Phase 4 historical landmarks".

## Acceptance
| Criterion | Status |
|---|---|
| Rights audit | VERIFIED (automated) |
| GCP/checkpoint audit | VERIFIED (automated); accuracy unmeasured |
| Axis order / CRS | VERIFIED (automated) |
| Confidence + uncertainty | VERIFIED (declared, test-pinned) |
| Data validation tests | VERIFIED 37/37, build pass |
| Legend preview | IMPLEMENTED — NOT RUNTIME VERIFIED (tile fetch blocked in sandbox) |
| Overlay / RMSE / 3D | NOT STARTED (by design) |
