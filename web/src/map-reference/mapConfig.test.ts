import { describe, expect, it } from 'vitest'
import { classifyLayer } from './mapConfig'

// Layer ids / source-layers copied from the live OpenFreeMap Liberty style JSON.
describe('classifyLayer (OpenFreeMap Liberty)', () => {
  it('classifies roads vs railways inside transportation', () => {
    expect(classifyLayer({ id: 'road_motorway', 'source-layer': 'transportation' })).toBe('roads')
    expect(classifyLayer({ id: 'bridge_minor_casing', 'source-layer': 'transportation' })).toBe('roads')
    expect(classifyLayer({ id: 'road_major_rail', 'source-layer': 'transportation' })).toBe('railways')
    expect(classifyLayer({ id: 'tunnel_transit_rail_hatching', 'source-layer': 'transportation' })).toBe('railways')
    expect(classifyLayer({ id: 'highway-name-major', 'source-layer': 'transportation_name' })).toBe('roads')
  })
  it('classifies buildings incl. 3D extrusion', () => {
    expect(classifyLayer({ id: 'building', 'source-layer': 'building' })).toBe('buildings')
    expect(classifyLayer({ id: 'building-3d', type: 'fill-extrusion', 'source-layer': 'building' })).toBe('buildings')
  })
  it('classifies water and landuse', () => {
    expect(classifyLayer({ id: 'water', 'source-layer': 'water' })).toBe('water')
    expect(classifyLayer({ id: 'waterway_river', 'source-layer': 'waterway' })).toBe('water')
    expect(classifyLayer({ id: 'landuse_residential', 'source-layer': 'landuse' })).toBe('landuse')
    expect(classifyLayer({ id: 'landcover_wood', 'source-layer': 'landcover' })).toBe('landuse')
    expect(classifyLayer({ id: 'park', 'source-layer': 'park' })).toBe('landuse')
  })
  it('leaves labels/boundaries/background untoggleable', () => {
    expect(classifyLayer({ id: 'background' })).toBeNull()
    expect(classifyLayer({ id: 'label_city', 'source-layer': 'place' })).toBeNull()
    expect(classifyLayer({ id: 'boundary_2', 'source-layer': 'boundary' })).toBeNull()
    expect(classifyLayer({ id: 'poi_r1', 'source-layer': 'poi' })).toBeNull()
  })
})
