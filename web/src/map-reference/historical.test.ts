import { describe, expect, it } from 'vitest'
import { HISTORICAL_FEATURES, HISTORICAL_SOURCES, verifiedFeatures } from './historical'
describe('historical register', () => {
  it('only verified features carry coordinates', () => {
    for (const f of HISTORICAL_FEATURES)
      if (f.confidence !== 'verified') expect(f.lngLat).toBeNull()
    expect(verifiedFeatures().length).toBeGreaterThanOrEqual(3)
  })
  it('every feature cites a registered source with https url', () => {
    const ids = new Set(HISTORICAL_SOURCES.map(s=>s.id))
    for (const f of HISTORICAL_FEATURES) for (const id of f.sourceIds) expect(ids.has(id as never)).toBe(true)
    for (const s of HISTORICAL_SOURCES) expect(s.url.startsWith('https://')).toBe(true)
  })
  it('verified coords are inside Volgograd bbox', () => {
    for (const f of verifiedFeatures()) {
      expect(f.lngLat![0]).toBeGreaterThan(44.3); expect(f.lngLat![0]).toBeLessThan(44.7)
      expect(f.lngLat![1]).toBeGreaterThan(48.5); expect(f.lngLat![1]).toBeLessThan(48.9)
    }
  })
})
import { MAP_CANDIDATES, GEOREFERENCE_GCPS } from './historical'
describe('phase5 map candidates', () => {
  it('every candidate has checked rights and https url', () => {
    expect(MAP_CANDIDATES.length).toBeGreaterThanOrEqual(5)
    for (const c of MAP_CANDIDATES) { expect(c.rights.length).toBeGreaterThan(3); expect(c.url.startsWith('https://')).toBe(true) }
  })
  it('factories and univermag located with evidence', () => {
    for (const id of ['tractor-factory','barrikady','red-october','univermag']) {
      const f = HISTORICAL_FEATURES.find(x=>x.id===id)!; expect(f.lngLat).not.toBeNull(); expect(f.sourceIds.length).toBeGreaterThanOrEqual(2)
    }
    expect(HISTORICAL_FEATURES.find(x=>x.id==='grain-elevator')!.lngLat).toBeNull()
  })
  it('gcps reference verified features inside bbox', () => {
    for (const g of GEOREFERENCE_GCPS) {
      expect(g.pixel[0]).toBeGreaterThanOrEqual(0); expect(g.pixel[0]).toBeLessThanOrEqual(1)
      const f = HISTORICAL_FEATURES.find(x=>x.id===g.featureId)!; expect(f.confidence).toBe('verified')
    }
  })
})
