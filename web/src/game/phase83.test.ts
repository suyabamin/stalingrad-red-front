import { describe,it,expect } from 'vitest'
import { dofProfile, dofOpacity } from './graphics'
import { BUILD_TAG } from './data'
describe('phase83 depth of field',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('ADS only honest approximation',()=>{ const p=dofProfile('medium')
    expect(p.adsOnly).toBe(true); expect(p.bokehPass).toBe(false)
    expect(dofOpacity(true,'medium')).toBe(1); expect(dofOpacity(false,'medium')).toBe(0)
    expect(dofOpacity(true,'low')).toBe(0) })
})
