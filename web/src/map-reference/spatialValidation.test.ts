import { describe, expect, it } from 'vitest'
import { HISTORICAL_FEATURES, verifiedFeatures } from './historical'
import { VOLGOGRAD_CENTER } from './mapConfig'
import {
  CRS, UNCERTAINTY_METERS, auditFactoryOrdering, auditFeatureCoordinates,
  auditGcps, auditRights, haversineMeters, isLngLatInVolgograd,
  looksAxisSwapped, spatialValidationReport, uncertaintyOf,
} from './spatialValidation'

describe('phase6 CRS + axis order', () => {
  it('declares EPSG:4326 lng,lat and centre matches it', () => {
    expect(CRS.epsg).toBe(4326); expect(CRS.axisOrder).toBe('lng,lat')
    expect(isLngLatInVolgograd(VOLGOGRAD_CENTER)).toBe(true)
    expect(looksAxisSwapped([48.708, 44.513])).toBe(true) // [lat,lng] detected
    expect(looksAxisSwapped(VOLGOGRAD_CENTER)).toBe(false)
  })
  it('no feature coordinate errors (axis/bbox/null rules)', () => {
    expect(auditFeatureCoordinates().filter(i => i.severity === 'error')).toEqual([])
  })
})

describe('phase6 confidence + uncertainty', () => {
  it('every verified feature declares uncertainty; unlocated has none', () => {
    for (const f of verifiedFeatures()) expect(uncertaintyOf(f)).toBeGreaterThan(0)
    const grain = HISTORICAL_FEATURES.find(f => f.id === 'grain-elevator')!
    expect(grain.lngLat).toBeNull(); expect(uncertaintyOf(grain)).toBeNull()
    expect(Object.keys(UNCERTAINTY_METERS).sort())
      .toEqual(HISTORICAL_FEATURES.map(f => f.id).sort())
  })
  it('building points tighter than factory site points', () => {
    expect(UNCERTAINTY_METERS['univermag']!).toBeLessThan(UNCERTAINTY_METERS['tractor-factory']!)
  })
  it('haversine sanity: Univermag to Pavlov house ~1.3 km', () => {
    const u = HISTORICAL_FEATURES.find(f => f.id === 'univermag')!.lngLat!
    const p = HISTORICAL_FEATURES.find(f => f.id === 'pavlovs-house')!.lngLat!
    const d = haversineMeters(u, p)
    expect(d).toBeGreaterThan(900); expect(d).toBeLessThan(1800)
  })
})

describe('phase6 GCP / checkpoint audit', () => {
  it('innenstadt underdetermined, industrie zero-redundancy, no check points', () => {
    const inn = auditGcps('innenstadt-1942')
    expect(inn.gcpCount).toBe(2); expect(inn.affineSolvable).toBe(false)
    expect(inn.status).toBe('INSUFFICIENT')
    const ind = auditGcps('industrie-planquadrate')
    expect(ind.gcpCount).toBe(3); expect(ind.affineSolvable).toBe(true)
    expect(ind.redundancy).toBe(0); expect(ind.collinear).toBe(false)
    expect(ind.pixelSpread).toBeGreaterThan(0.5)
    for (const a of [inn, ind]) {
      expect(a.checkPointCount).toBe(0)
      expect(a.issues.some(i => i.code === 'no-check-point')).toBe(true)
      expect(a.issues.filter(i => i.severity === 'error')).toEqual([])
    }
    expect(ind.issues.some(i => i.code === 'zero-redundancy')).toBe(true)
  })
})

describe('phase6 rights + ordering + report', () => {
  it('rights audit: no usable-with-unknown-rights, CC BY-SA flagged', () => {
    const issues = auditRights()
    expect(issues.filter(i => i.severity === 'error')).toEqual([])
    expect(issues.some(i => i.code === 'share-alike')).toBe(true)
  })
  it('factory north-south ordering and spacing plausible', () => {
    expect(auditFactoryOrdering()).toEqual([])
  })
  it('report is PARTIAL with zero errors and no RMSE claim', () => {
    const r = spatialValidationReport()
    expect(r.status).toBe('PARTIAL'); expect(r.errors).toBe(0)
    expect(r.warnings).toBeGreaterThan(0)
    expect(r.conclusion).toContain('no RMSE claim')
    expect(r.gcpAudits).toHaveLength(2)
  })
})
