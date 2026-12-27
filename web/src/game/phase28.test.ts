import { describe,it,expect } from 'vitest'
import { qualityProfile, shouldCastShadow, nightLook, lookFor, lookForMode, nightLightBoost } from './graphics'
import { parseSave } from './campaign'
describe('phase28 optimization + night',()=>{
  it('quality tiers change real rendering cost',()=>{
    expect(qualityProfile('low').shadowMap).toBe(0)
    expect(qualityProfile('low').pixelRatioCap).toBeLessThan(qualityProfile('medium').pixelRatioCap)
    expect(qualityProfile('medium').mergeBand).toBeGreaterThan(32) // wider than Phase16 band
    expect(qualityProfile('high').particleScale).toBeGreaterThan(qualityProfile('low').particleScale)
  })
  it('shadow policy keeps large structures, drops small/distant decor',()=>{
    expect(shouldCastShadow(6,10,'medium')).toBe(true)
    expect(shouldCastShadow(0.2,5,'medium')).toBe(false)
    expect(shouldCastShadow(2,60,'medium')).toBe(false)
    expect(shouldCastShadow(6,10,'low')).toBe(false)
  })
  it('night look is moonlit and readable, identity preserved',()=>{
    for(const t of ['river','streets','house','factory','encirclement','final','pavlov']){
      const day=lookFor(t), night=nightLook(day)
      expect(night.sunIntensity).toBeLessThan(day.sunIntensity)
      expect(night.sunIntensity).toBeGreaterThan(0.5) // not black
      expect(night.hemiIntensity).toBeGreaterThan(0.4)
      expect(night.exposure).toBeGreaterThan(1)
      expect(night.fogFar).toBeLessThan(day.fogFar)
      expect(lookForMode(t,false)).toEqual(day)
    }
    expect(nightLightBoost(true)).toBeGreaterThan(1)
    expect(nightLightBoost(false)).toBe(1)
  })
  it('night setting persists and sanitizes',()=>{
    expect(parseSave(JSON.stringify({settings:{night:true}})).settings.night).toBe(true)
    expect(parseSave(JSON.stringify({settings:{night:'yes'}})).settings.night).toBe(false)
    expect(parseSave(null).settings.night).toBe(false)
  })
})
