export const VOLGOGRAD_CENTER: [number, number] = [44.513, 48.708] // [lng, lat]
export const VOLGOGRAD_ZOOM = 12
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
export const MAP_ATTRIBUTION =
  '© OpenStreetMap contributors © OpenFreeMap'

/**
 * Phase 2 — real geographic layer groups.
 * Verified against the live OpenFreeMap Liberty style JSON (2026-12-27):
 * one vector source `openmaptiles` (OpenMapTiles schema) whose style layers
 * carry these `source-layer` values: park, landuse, landcover, waterway,
 * water, water_name, aeroway, transportation, transportation_name, building,
 * boundary, poi, aerodrome_label, place. The style already ships a
 * `building-3d` fill-extrusion layer (minzoom 14) driven by the
 * `render_height` / `render_min_height` feature properties.
 */
export type LayerGroupId = 'roads' | 'buildings' | 'water' | 'railways' | 'landuse'

export const LAYER_GROUPS: { id: LayerGroupId; label: string }[] = [
  { id: 'roads', label: 'Roads' },
  { id: 'buildings', label: 'Buildings' },
  { id: 'water', label: 'Water / Rivers' },
  { id: 'railways', label: 'Railways' },
  { id: 'landuse', label: 'Land use / Parks' },
]

export interface StyleLayerLike {
  id: string
  type?: string
  source?: string
  'source-layer'?: string
}

/** Classify one style layer into a toggle group, or null if not toggleable. */
export function classifyLayer(layer: StyleLayerLike): LayerGroupId | null {
  const sl = layer['source-layer'] ?? ''
  const id = layer.id
  if (sl === 'building') return 'buildings'
  if (sl === 'water' || sl === 'waterway' || sl === 'water_name') return 'water'
  if (sl === 'landuse' || sl === 'landcover' || sl === 'park') return 'landuse'
  if (sl === 'transportation') return id.includes('rail') ? 'railways' : 'roads'
  if (sl === 'transportation_name') return 'roads'
  return null
}

export const BUILDING_3D_LAYER_ID = 'building-3d'

export const HISTORICAL_NOTE =
  'Modern OpenStreetMap data — reference only. Present-day Volgograd is not the ' +
  '1942 Stalingrad battlefield: street layout, buildings and the Volga bank have ' +
  'changed since the battle. Use for geography (river, relief, rail corridors), ' +
  'not as a 1942 reconstruction.'
