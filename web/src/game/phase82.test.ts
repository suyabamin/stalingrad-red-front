import { describe,it,expect } from 'vitest'
import { volumetricProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase82 volumetric light',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('bounded shafts honest approximation',()=>{ const p=volumetricProfile('factory','medium',false)
    expect(p.shafts).toBe(4); expect(p.rayMarched).toBe(false); expect(p.drawCalls).toBe(1) })
  it('interior none',()=>expect(volumetricProfile('house','medium',false).shafts).toBe(0))
})
