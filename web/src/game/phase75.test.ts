import { describe,it,expect } from 'vitest'
import { normalMapProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase75 normal map',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('one shared texture, medium 256',()=>{ const p=normalMapProfile('medium')
    expect(p.size).toBe(256); expect(p.extraTextures).toBe(1); expect(p.plainMaterials).toBe(true) })
  it('low cheaper',()=>expect(normalMapProfile('low').size).toBeLessThan(normalMapProfile('high').size))
})
