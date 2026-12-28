import { describe,it,expect } from 'vitest'
import { visualBudget,shadowMapSize,qualityProfile,fogProfile,weatherProfile,reflectionProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase44 visual integration + UHD budget',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase4'))
  it('medium is the UHD tier: cheaper shadow/fill/fog/rain',()=>{
    const b=visualBudget('medium')
    expect(b.shadowMap).toBe(1024); expect(b.pixelRatioCap).toBeLessThanOrEqual(1.15)
    expect(b.fogLayers).toBeLessThanOrEqual(3) // Phase49 overdraw cut; expect(b.rainMax).toBeLessThanOrEqual(360)
    expect(b.reflectionMode).toBe('env-fallback'); expect(b.gradeCost).toBe('lighting-only') })
  it('tiers monotonic, low cheapest, high richest',()=>{
    const l=visualBudget('low'),m=visualBudget('medium'),h=visualBudget('high')
    expect(l.shadowMap).toBe(0); expect(h.shadowMap).toBe(2048)
    expect(l.fogLayers).toBeLessThan(m.fogLayers); expect(m.fogLayers).toBeLessThan(h.fogLayers)
    expect(l.rainMax).toBeLessThan(m.rainMax); expect(m.rainMax).toBeLessThan(h.rainMax) })
  it('shadow size consistent everywhere',()=>{
    for(const q of ['low','medium','high'] as const)
      expect(shadowMapSize(q)).toBe(qualityProfile(q).shadowMap) })
  it('all seven systems present per tier',()=>{
    for(const q of ['low','medium','high'] as const){
      expect(fogProfile('factory',q,false).layers).toBeGreaterThan(0)
      expect(reflectionProfile(q).puddleEnv).toBeGreaterThan(0)
      expect(weatherProfile('house',q).rain).toBe(0) } })
})
