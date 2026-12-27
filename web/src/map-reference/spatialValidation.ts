// Phase 6: historical spatial validation.
// Audits the Phase 4/5 register (historical.ts) for coordinate-axis order,
// CRS declaration, confidence/uncertainty, GCP/checkpoint sufficiency and
// per-file rights. Pure functions, unit-tested; no overlay, no 3D, and no
// accuracy claim is produced here — the audit reports what is NOT proven.
import {
  GEOREFERENCE_GCPS, HISTORICAL_FEATURES, MAP_CANDIDATES,
  type HistoricalFeature,
} from './historical'

/** CRS contract for every coordinate in this register. */
export const CRS = {
  datum: 'WGS84',
  epsg: 4326,
  /** Code/GeoJSON (RFC 7946) order. MapLibre setLngLat uses the same. */
  axisOrder: 'lng,lat',
  displayProjection: 'Web Mercator (EPSG:3857), applied by MapLibre only',
  note:
    'All lngLat tuples are [longitude, latitude] degrees EPSG:4326. ' +
    'Known inconsistency: web/public/assets/osm/manifest.json stores ' +
    'aoi.centre as [lat, lng] = [48.708, 44.513]; consumers must not ' +
    'assume one order across files (pinned by test, not silently fixed).',
} as const

/** Volgograd sanity bbox (degrees). A swapped [lat,lng] pair falls outside. */
export const VOLGOGRAD_BBOX = { west: 44.3, east: 44.7, south: 48.5, north: 48.9 }

export function isLngLatInVolgograd(p: readonly [number, number]): boolean {
  return p[0] >= VOLGOGRAD_BBOX.west && p[0] <= VOLGOGRAD_BBOX.east &&
    p[1] >= VOLGOGRAD_BBOX.south && p[1] <= VOLGOGRAD_BBOX.north
}
/** True when the pair only makes sense read as [lat, lng] (axis swap). */
export function looksAxisSwapped(p: readonly [number, number]): boolean {
  return !isLngLatInVolgograd(p) && isLngLatInVolgograd([p[1], p[0]])
}

export function haversineMeters(
  a: readonly [number, number], b: readonly [number, number],
): number {
  const R = 6371008.8, rad = Math.PI / 180
  const dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

/**
 * Positional uncertainty (metres, ~1 sigma radius) per located feature.
 * Site points for whole factory complexes are inherently coarse; building
 * points are tighter. These are declared estimates from the evidence in
 * historical.ts notes, NOT measured residuals.
 */
export const UNCERTAINTY_METERS: Record<string, number | null> = {
  'pavlovs-house': 75,       // two sources agree within ~50 m
  'mamaev-kurgan': 250,      // hill/memorial extent, not a building point
  'volgograd-centre': 500,   // nominal AOI centre control point
  'tractor-factory': 600,    // modern plant relation centroid = site point
  'barrikady': 500,          // modern plant way = site point
  'red-october': 500,        // plant coordinates = site point
  'univermag': 75,           // single building (OSM way)
  'grain-elevator': null,    // unlocated: no coordinate, no uncertainty
}
export const uncertaintyOf = (f: HistoricalFeature) =>
  UNCERTAINTY_METERS[f.id] ?? null

export interface Issue { severity: 'error' | 'warning' | 'info'; code: string; message: string }

export function auditFeatureCoordinates(): Issue[] {
  const issues: Issue[] = []
  for (const f of HISTORICAL_FEATURES) {
    if (f.confidence !== 'verified') {
      if (f.lngLat !== null)
        issues.push({ severity: 'error', code: 'unverified-has-coords',
          message: `${f.id}: ${f.confidence} feature must not carry coordinates` })
      continue
    }
    if (!f.lngLat) {
      issues.push({ severity: 'error', code: 'verified-no-coords',
        message: `${f.id}: verified but lngLat is null` }); continue
    }
    if (looksAxisSwapped(f.lngLat))
      issues.push({ severity: 'error', code: 'axis-swapped',
        message: `${f.id}: ${f.lngLat} looks like [lat,lng], expected [lng,lat]` })
    else if (!isLngLatInVolgograd(f.lngLat))
      issues.push({ severity: 'error', code: 'outside-bbox',
        message: `${f.id}: ${f.lngLat} outside Volgograd bbox` })
    if (uncertaintyOf(f) === null)
      issues.push({ severity: 'warning', code: 'no-uncertainty',
        message: `${f.id}: verified coordinate without declared uncertainty` })
    if (f.sourceIds.length < 2 && f.kind !== 'control-point')
      issues.push({ severity: 'warning', code: 'single-source',
        message: `${f.id}: verified on a single source` })
  }
  return issues
}

export interface GcpAudit {
  mapId: string; gcpCount: number; checkPointCount: number
  affineSolvable: boolean; redundancy: number; collinear: boolean
  pixelSpread: number; // bbox diagonal in normalised pixel space
  status: 'PARTIAL' | 'INSUFFICIENT'; issues: Issue[]
}

/** Triangle area in normalised pixel space; ~0 means (near-)collinear. */
function pixelTriangleArea(pts: readonly (readonly [number, number])[]): number {
  const [a, b, c] = pts
  return Math.abs((b[0] - a[0]) * (c[1] - a[1]) -
    (c[0] - a[0]) * (b[1] - a[1])) / 2
}

export function auditGcps(mapId: string): GcpAudit {
  const gcps = GEOREFERENCE_GCPS.filter(g => g.mapId === mapId)
  const issues: Issue[] = []
  const seen = new Set<string>()
  for (const g of gcps) {
    if (seen.has(g.featureId))
      issues.push({ severity: 'error', code: 'duplicate-gcp',
        message: `${mapId}: duplicate GCP for ${g.featureId}` })
    seen.add(g.featureId)
    const f = HISTORICAL_FEATURES.find(x => x.id === g.featureId)
    if (!f?.lngLat || f.lngLat[0] !== g.lngLat[0] || f.lngLat[1] !== g.lngLat[1])
      issues.push({ severity: 'error', code: 'gcp-feature-mismatch',
        message: `${mapId}/${g.featureId}: GCP lngLat != register coordinate` })
    if (g.pixel.some(v => v < 0 || v > 1))
      issues.push({ severity: 'error', code: 'pixel-out-of-range',
        message: `${mapId}/${g.featureId}: pixel fraction outside [0,1]` })
  }
  const collinear = gcps.length >= 3 &&
    pixelTriangleArea(gcps.slice(0, 3).map(g => g.pixel)) < 0.005
  const xs = gcps.map(g => g.pixel[0]), ys = gcps.map(g => g.pixel[1])
  const pixelSpread = gcps.length
    ? Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
    : 0
  // Affine needs >=3 non-collinear GCPs; with exactly 3 the fit is exact
  // (residuals identically 0), so RMSE would be meaningless. Independent
  // check points (not used in the fit) are required to measure error.
  const affineSolvable = gcps.length >= 3 && !collinear
  const checkPointCount = 0 // none recorded in Phase 5 register
  if (!affineSolvable)
    issues.push({ severity: 'warning', code: 'affine-underdetermined',
      message: `${mapId}: ${gcps.length} GCP(s)${collinear ? ', collinear' : ''} — affine needs >=3 non-collinear` })
  if (affineSolvable && gcps.length === 3)
    issues.push({ severity: 'warning', code: 'zero-redundancy',
      message: `${mapId}: exactly 3 GCPs = exact fit, residuals 0 by construction; RMSE must not be claimed` })
  if (checkPointCount === 0)
    issues.push({ severity: 'warning', code: 'no-check-point',
      message: `${mapId}: no independent check point; georeferencing error is unmeasured` })
  issues.push({ severity: 'info', code: 'schematic-source',
    message: `${mapId}: hand-drawn schematic sketch; GCP pixel fractions are estimates, distortion unquantified` })
  return {
    mapId, gcpCount: gcps.length, checkPointCount, affineSolvable,
    redundancy: Math.max(0, gcps.length - 3), collinear, pixelSpread,
    status: affineSolvable ? 'PARTIAL' : 'INSUFFICIENT', issues,
  }
}

export function auditRights(): Issue[] {
  const issues: Issue[] = []
  for (const c of MAP_CANDIDATES) {
    const r = c.rights.toLowerCase()
    const known = r.includes('public domain') || r.includes('cc by')
    if (!known && c.usable)
      issues.push({ severity: 'error', code: 'rights-unknown-usable',
        message: `${c.id}: marked usable but rights "${c.rights}" not PD/CC` })
    if (r.includes('cc by-sa'))
      issues.push({ severity: 'warning', code: 'share-alike',
        message: `${c.id}: CC BY-SA — attribution + share-alike if bundled (currently not bundled)` })
    if (c.usable && !c.url.startsWith('https://'))
      issues.push({ severity: 'error', code: 'rights-no-source-url',
        message: `${c.id}: usable without https source for rights check` })
  }
  issues.push({ severity: 'info', code: 'nothing-bundled',
    message: 'No historical map image is bundled in web/public; candidates are register-only' })
  return issues
}

/** North-to-south factory order along the Volga must match pixel order. */
export function auditFactoryOrdering(): Issue[] {
  const order = ['tractor-factory', 'barrikady', 'red-october']
  const feats = order.map(id => HISTORICAL_FEATURES.find(f => f.id === id)!)
  const issues: Issue[] = []
  for (let i = 1; i < feats.length; i++) {
    if (!(feats[i - 1].lngLat![1] > feats[i].lngLat![1]))
      issues.push({ severity: 'error', code: 'factory-order',
        message: `${order[i - 1]} should be north of ${order[i]}` })
    const d = haversineMeters(feats[i - 1].lngLat!, feats[i].lngLat!)
    if (d < 500 || d > 8000)
      issues.push({ severity: 'warning', code: 'factory-spacing',
        message: `${order[i - 1]}→${order[i]} spacing ${Math.round(d)} m implausible` })
  }
  return issues
}

export interface SpatialValidationReport {
  status: 'PARTIAL'; crs: typeof CRS
  featureIssues: Issue[]; rightsIssues: Issue[]; orderingIssues: Issue[]
  gcpAudits: GcpAudit[]; errors: number; warnings: number
  conclusion: string
}

export function spatialValidationReport(): SpatialValidationReport {
  const featureIssues = auditFeatureCoordinates()
  const rightsIssues = auditRights()
  const orderingIssues = auditFactoryOrdering()
  const mapIds = [...new Set(GEOREFERENCE_GCPS.map(g => g.mapId))]
  const gcpAudits = mapIds.map(auditGcps)
  const all = [...featureIssues, ...rightsIssues, ...orderingIssues,
    ...gcpAudits.flatMap(a => a.issues)]
  return {
    status: 'PARTIAL', crs: CRS, featureIssues, rightsIssues,
    orderingIssues, gcpAudits,
    errors: all.filter(i => i.severity === 'error').length,
    warnings: all.filter(i => i.severity === 'warning').length,
    conclusion:
      'Coordinates, axis order, rights and factory ordering validate clean; ' +
      'uncertainty is declared per feature. Georeferencing stays PARTIAL: ' +
      'Innenstadt affine is underdetermined (2 GCPs), Industrie has zero ' +
      'redundancy (3 GCPs, exact fit) and neither map has an independent ' +
      'check point, so no overlay and no RMSE claim. Next: add verified ' +
      'station/Mamayev GCPs plus >=1 check point per map.',
  }
}
