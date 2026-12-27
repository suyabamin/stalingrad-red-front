# Map Reference Mode (Phase 1 + Phase 2)

Route: `/map-reference` — isolated from the Three.js FPS renderer; MapLibre
initializes only on this page and is removed on unmount.

- Center / AOI: Volgograd 48.708, 44.513, zoom 12, pitch 45.
- Style/tiles: OpenFreeMap Liberty (`https://tiles.openfreemap.org/styles/liberty`),
  free, no API key. Data © OpenStreetMap contributors, ODbL; attribution shown
  on the map and in the page footer.
- Controls: pan, zoom, rotate, pitch, navigation, scale, fullscreen.

## Phase 2 — real geographic layers

The Liberty style JSON was inspected live (2026-12-27): one vector source
`openmaptiles` (OpenMapTiles schema). Toggleable groups are classified from
each style layer's `source-layer` (see `mapConfig.ts` `classifyLayer`):

| Toggle | source-layer(s) | Notes |
|---|---|---|
| Roads | `transportation` (non-rail), `transportation_name` | casings, bridges, tunnels, labels/shields |
| Railways | `transportation` ids containing `rail` | major + transit rail + hatching |
| Buildings | `building` | `building` fill (z13–14) + `building-3d` |
| Water / Rivers | `water`, `waterway`, `water_name` | Volga polygon + river lines + names |
| Land use / Parks | `landuse`, `landcover`, `park` | residential, wood, grass, cemetery… |

- **3D buildings**: the style already ships `building-3d`
  (`fill-extrusion`, minzoom 14, height from `render_height`, base from
  `render_min_height`, filter `!has hide_3d`). A separate checkbox toggles
  just that layer; zoom to ≥14 over the city centre to see extrusions.
- **Click inspect**: clicking queries rendered features and shows the top
  classified feature's layer id, group, source-layer and properties
  (e.g. road `class`/`name`, building `render_height`).
- **Return to AOI** button flies back to the Volgograd centre.
- **Error handling**: errors before `load` are fatal (full-screen message);
  tile errors after load are non-fatal warnings and the map stays usable
  (loaded state tracked in a ref, fixing the Phase 1 stale-closure bug).

## Historical honesty

Modern OSM data is a geographic reference only — present-day Volgograd is
not the 1942 battlefield. See `docs/web-edition/volgograd-map-data-sources.md`.

## Phase 3 — OSM AOI data pipeline (implemented)

Small AOI bbox 48.698–48.718 / 44.498–44.528 (~2.2×2.2 km) exported once
from the Overpass API (legitimate OSM query service; no tile scraping, no
bulk download) by `web/scripts/fetch-osm-aoi.mjs` (`npm run osm:fetch`),
classified into `web/public/assets/osm/{buildings,roads,railways,waterways,landuse}.geojson`
+ `manifest.json` (counts/bytes/source/licence). `npm run osm:validate`
checks files against the manifest. The map page has a "Phase 3 OSM AOI data
overlay" toggle rendering these local GeoJSON layers.
Data © OpenStreetMap contributors, ODbL 1.0 — this derived database carries
attribution + share-alike. Relation multipolygons simplified (outer rings
only). Modern data, not 1942.

## Future (Phase 4+, not started)

Offline/derived data (Geofabrik extracts, PMTiles self-hosting), historical
1942 overlays from properly licensed sources, terrain. Do not scrape public
tile servers; free data does not mean unlimited free tile hosting.

## Phase 5 — historical map georeferencing (partial, honest)

Per-file rights checked via Commons API 2026-12-27 (register in
`historical.ts` `MAP_CANDIDATES`): hand-drawn Stalingrad sketches by
Graf zu Pappenheim are **Public domain** (Innenstadt Nov 1942,
Industriekomplexe Planquadrate, Barrikady 16–18 Oct, Getreidesilo);
`Stalingrad city 1942.png` is CC BY-SA 4.0 (not bundled); Ziemke CMH
maps are PD (US govt, regional scale).

Located with evidence (site points, not 1942 outlines): STZ
44.6029,48.7938; Barrikady 44.5829,48.7767; Red October
44.5610,48.7540; Univermag 44.5165,48.7086 (OSM + PD sketch labels;
wrong web coords 48.42,44.30 rejected). Grain Elevator remains null.

Georeferencing status PARTIAL: GCPs recorded (`GEOREFERENCE_GCPS`),
but Innenstadt has only 2 verified GCPs and Industrie has 3 with no
independent check point; both sketches are schematic, so **no image
overlay is enabled and no RMSE claimed**. Next: verified station/
Mamayev GCP + check point, then affine overlay with residuals.

## Phase 6 — historical spatial validation (partial, honest)

`spatialValidation.ts` audits the Phase 4/5 register: EPSG:4326 [lng,lat]
axis contract with swap detection (note: OSM manifest centre is [lat,lng]),
per-feature ±uncertainty, rights audit, and GCP/checkpoint sufficiency.
Innenstadt (2 GCPs) cannot solve an affine; Industrie (3 GCPs) is an exact
fit with zero redundancy; neither has an independent check point, so no
overlay and no RMSE claim. Historical toggle shows a legend with
uncertainties. Full report: `docs/web-edition/historical-spatial-validation.md`.
