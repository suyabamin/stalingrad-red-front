import { describe,it,expect } from 'vitest'
import { hdriProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase78 hdri',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('procedural PMREM honest',()=>{ const p=hdriProfile('medium',false)
    expect(p.resolution).toBe(512); expect(p.pmrem).toBe(true); expect(p.externalHdrFile).toBe(false) })
})
