# Map Reference Mode (Phase 1)

Route: `/map-reference` — isolated from the Three.js FPS renderer; MapLibre
initializes only on this page and is removed on unmount.

- Center: Volgograd 48.708, 44.513
- Style/tiles: OpenFreeMap Liberty (`https://tiles.openfreemap.org/styles/liberty`),
  free, no API key. Data © OpenStreetMap contributors, ODbL; attribution shown
  on the map and in the page footer. This is the production-suitable free
  source for Phase 1 (not the MapLibre demo style).
- Controls: pan, zoom, rotate, pitch, navigation, scale, fullscreen.

## Future OSM layers (Phase 2+, not started)
Roads, buildings, rivers, railways, land use — prepared in `mapConfig.ts`
(`FUTURE_OSM_LAYERS`). Legitimate sources: Geofabrik OSM extracts (ODbL,
attribution + share-alike for derived databases), OpenFreeMap vector tiles.
Do not scrape public tile servers; free data does not mean unlimited free
tile hosting. No regional dataset downloaded in Phase 1.
