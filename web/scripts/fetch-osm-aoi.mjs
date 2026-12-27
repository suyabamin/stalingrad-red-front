#!/usr/bin/env node
/**
 * Phase 3 — small Volgograd AOI OSM data pipeline.
 * Source: Overpass API (https://overpass-api.de) — a legitimate OSM query
 * service; one small-bbox export, no tile scraping, no bulk download.
 * Data © OpenStreetMap contributors, ODbL 1.0. Derived GeoJSON in
 * public/assets/osm/ is a derived database: keep attribution + share-alike.
 * Usage: node scripts/fetch-osm-aoi.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const AOI = { south: 48.698, west: 44.498, north: 48.718, east: 44.528 } // ~2.2 x 2.2 km around 48.708,44.513
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'osm')

export function classify(tags = {}) {
  if (tags.building && tags.building !== 'no') return 'buildings'
  if (tags.railway) return 'railways'
  if (tags.highway) return 'roads'
  if (tags.waterway || tags.natural === 'water' || tags.water) return 'waterways'
  if (tags.landuse || tags.leisure || ['wood', 'grassland', 'scrub', 'beach'].includes(tags.natural)) return 'landuse'
  return null
}
const POLYGON_CATS = new Set(['buildings', 'landuse', 'waterways'])
const ring = (geom) => geom.map((p) => [p.lon, p.lat])
const closed = (r) => r.length > 3 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]

export function toFeature(el) {
  const cat = classify(el.tags)
  if (!cat) return null
  const props = { osm_id: el.id, osm_type: el.type, category: cat, ...el.tags }
  if (el.type === 'way' && el.geometry?.length > 1) {
    const r = ring(el.geometry)
    const geometry = POLYGON_CATS.has(cat) && closed(r)
      ? { type: 'Polygon', coordinates: [r] }
      : { type: 'LineString', coordinates: r }
    return { type: 'Feature', properties: props, geometry }
  }
  if (el.type === 'relation' && el.members) {
    // Simplified multipolygon: outer member rings as polygons (inner holes
    // dropped — documented limitation, fine for reference/game blockout).
    const polys = el.members
      .filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry?.length > 3)
      .map((m) => ring(m.geometry)).filter(closed).map((r) => [r])
    if (polys.length) return { type: 'Feature', properties: props, geometry: { type: 'MultiPolygon', coordinates: polys } }
  }
  return null
}

async function main() {
  const { south, west, north, east } = AOI
  const bbox = `${south},${west},${north},${east}`
  const query = `[out:json][timeout:60];(
    way["building"](${bbox}); relation["building"](${bbox});
    way["highway"](${bbox});
    way["railway"](${bbox});
    way["waterway"](${bbox}); way["natural"="water"](${bbox}); relation["natural"="water"](${bbox});
    way["landuse"](${bbox}); relation["landuse"](${bbox});
    way["leisure"](${bbox}); way["natural"~"wood|grassland|scrub|beach"](${bbox});
  );out geom;`
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'StalingradRedFront-WebEdition/0.1 (small AOI research export)' },
    body: 'data=' + encodeURIComponent(query),
  })
  if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`)
  const data = await res.json()
  const cats = { buildings: [], roads: [], railways: [], waterways: [], landuse: [] }
  let skipped = 0
  for (const el of data.elements) {
    const f = toFeature(el)
    if (f) cats[f.properties.category].push(f); else skipped++
  }
  mkdirSync(OUT, { recursive: true })
  const files = {}
  for (const [cat, features] of Object.entries(cats)) {
    const fc = { type: 'FeatureCollection', features }
    const text = JSON.stringify(fc)
    writeFileSync(join(OUT, `${cat}.geojson`), text)
    const types = {}
    for (const f of features) types[f.geometry.type] = (types[f.geometry.type] ?? 0) + 1
    files[cat] = { file: `${cat}.geojson`, features: features.length, bytes: Buffer.byteLength(text), geometryTypes: types }
    console.log(cat, features.length, 'features', Buffer.byteLength(text), 'bytes', types)
  }
  const manifest = {
    phase: 'Phase 3 — OSM AOI data pipeline',
    generatedAt: new Date().toISOString(),
    source: 'Overpass API https://overpass-api.de/api/interpreter (single small-bbox query, no tile scraping)',
    licence: '© OpenStreetMap contributors, ODbL 1.0 — attribution + share-alike for this derived database',
    aoi: { ...AOI, centre: [48.708, 44.513], approxSizeKm: '2.2 x 2.2' },
    osmTimestamp: data.osm3s?.timestamp_osm_base ?? null,
    elementsReturned: data.elements.length,
    skippedUnclassifiedOrNoGeometry: skipped,
    files,
    limitations: [
      'Modern OSM data, not 1942 Stalingrad.',
      'Relation multipolygons simplified: outer rings only, inner holes dropped.',
      'Building heights only where OSM has height/building:levels tags.',
    ],
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
  console.log('manifest written; elements', data.elements.length, 'skipped', skipped)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1) })
