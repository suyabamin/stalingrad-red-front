# Volgograd Map — Data Sources, Licensing & Historical Note

Web Edition `/map-reference` (MapLibre GL JS). Phase 1: reference viewer.
Phase 2: real geographic layer toggles + feature inspection.

## Current source (implemented)

- **Style/tiles**: OpenFreeMap Liberty —
  `https://tiles.openfreemap.org/styles/liberty`, vector source
  `openmaptiles` at `https://tiles.openfreemap.org/planet`
  (OpenMapTiles schema). Free, no API key, no paid service.
- **Data**: © OpenStreetMap contributors, licensed **ODbL 1.0**.
  Attribution "© OpenStreetMap contributors © OpenFreeMap" is shown on the
  map and in the page footer — keep it visible in any build.
- **Verified layer inventory** (style JSON fetched 2026-12-27): source-layers
  `park, landuse, landcover, waterway, water, water_name, aeroway,
  transportation, transportation_name, building, boundary, poi,
  aerodrome_label, place`. `building-3d` is a `fill-extrusion` layer
  (minzoom 14) using `render_height`/`render_min_height`.

## Licensing obligations

- ODbL: attribution required; if we ever publish a **derived database**
  (e.g. processed OSM extracts baked into game data), share-alike applies to
  that database. Merely displaying tiles with attribution is fine.
- OpenFreeMap: free tile hosting with attribution; do not scrape/bulk
  download tiles, and do not assume unlimited hosting forever — for a public
  release, consider self-hosting PMTiles.
- Legitimate future data routes: Geofabrik OSM extracts (Russia/Volgograd
  oblast, ODbL), OpenMapTiles planet builds, Protomaps/PMTiles self-hosting.
  No regional dataset has been downloaded yet; that needs owner approval.

## Historical note (important)

This is **modern** Volgograd. The 1942 Stalingrad battlefield differed:
destroyed/rebuilt street blocks, changed Volga bank and bridges, no modern
high-rises. Use this map for geography — the Volga bend, rail corridors,
factory districts' locations, relief — not as a 1942 reconstruction.
Any future historical overlay must come from properly licensed archival
sources and be labelled as interpretation, not fact.

## AOI

Centre 48.708, 44.513 (Volgograd), default zoom 12. "Return to Volgograd
AOI" button restores centre/zoom/pitch/bearing.
