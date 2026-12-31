import { describe,it,expect } from 'vitest'
import { softShadowProfile, shadowSnap } from './graphics'
import { BUILD_TAG } from './data'
describe('phase79 soft shadows',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('medium PCFSoft follow budget',()=>{ const p=softShadowProfile('medium')
    expect(p.type).toBe('PCFSoft'); expect(p.mapSize).toBe(768); expect(p.followPlayer).toBe(true); expect(p.everyNFrames).toBe(2) })
  it('snap',()=>{ expect(shadowSnap(3.1,2)).toBe(4); expect(shadowSnap(-5,2)).toBe(-4) })
})
