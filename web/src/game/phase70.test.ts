import { describe,it,expect } from 'vitest'
import { phase70Profile, groundProfile, phase51Profile, phase53Profile, qualityProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase70 owner screenshot fix',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase70'))
  it('distinct landmark per theme',()=>{ const ls=['river','streets','house','factory','encirclement','final','pavlov']
    .map(t=>phase70Profile(t,'medium').landmark); expect(new Set(ls).size).toBe(7) })
  it('ground not tan desert, discs/rings reduced, medium cheaper',()=>{
    expect(groundProfile('factory').baseTint).toBeLessThan(0x808080)
    expect(phase51Profile('factory','medium').puddles).toBeLessThanOrEqual(12)
    expect(phase53Profile('factory','medium').splashRings).toBeLessThanOrEqual(18)
    expect(qualityProfile('medium').shadowMap).toBe(768) })
})
