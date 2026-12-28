import { describe,it,expect } from 'vitest'
import { phase54Profile, roofTeethFor } from './graphics'
import { BUILD_TAG } from './data'
describe('phase54 building realism',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase54'))
  it('medium teeth slabs rebar awnings, low off',()=>{
    const p=phase54Profile('medium')
    expect(p.roofTeeth).toBeGreaterThanOrEqual(6); expect(p.floorSlabs).toBe(true)
    expect(p.rebar).toBeGreaterThan(0); expect(p.awnings).toBe(true)
    expect(phase54Profile('low').roofTeeth).toBe(0) })
  it('teeth scale with width capped',()=>{
    expect(roofTeethFor(16,'medium')).toBe(7)
    expect(roofTeethFor(4,'medium')).toBe(2)
    expect(roofTeethFor(16,'low')).toBe(0) })
})
