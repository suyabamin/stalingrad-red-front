import { describe,it,expect } from 'vitest'
import { phase49Profile, qualityProfile, fogProfile, weatherProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase49 smooth visual',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase49'))
  it('medium native pixel ratio, wider merge, shadow alternate',()=>{
    const p=phase49Profile('medium')
    expect(p.pixelRatioCap).toBe(1); expect(p.mergeBand).toBeGreaterThan(72)
    expect(p.shadowEveryNFrames).toBe(2); expect(p.sandbagWall).toBe(true) })
  it('medium light budget pruned',()=>{
    const p=phase49Profile('medium')
    expect(p.maxDirectionalLights).toBe(1); expect(p.maxPointLights).toBe(2)
    expect(phase49Profile('high').maxPointLights).toBeGreaterThan(p.maxPointLights) })
  it('overdraw cut vs phase48 medium',()=>{
    expect(fogProfile('streets','medium',false).layers).toBeLessThan(3)
    expect(weatherProfile('river','medium').rain).toBeLessThan(360)
    expect(qualityProfile('low').pixelRatioCap).toBeLessThan(qualityProfile('medium').pixelRatioCap) })
  it('visible contrast boost',()=>{
    expect(phase49Profile('medium').sunBoost).toBeGreaterThan(1)
    expect(phase49Profile('medium').hemiScale).toBeLessThan(1) })
})
