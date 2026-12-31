import { describe,it,expect } from 'vitest'
import { roughnessMapProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase76 roughness map',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('shared variation texture',()=>{ const p=roughnessMapProfile('medium')
    expect(p.size).toBe(256); expect(p.min).toBeLessThan(p.max); expect(p.extraTextures).toBe(1) })
})
