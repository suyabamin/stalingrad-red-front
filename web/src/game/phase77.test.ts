import { describe,it,expect } from 'vitest'
import { aoProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase77 ambient occlusion',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('baked AO not SSAO on medium',()=>{ const p=aoProfile('medium')
    expect(p.ssao).toBe(false); expect(p.intensity).toBeGreaterThan(0.5); expect(p.extraTextures).toBe(1) })
})
