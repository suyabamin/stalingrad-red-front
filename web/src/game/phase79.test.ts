import { describe,it,expect } from 'vitest'
import { softShadowProfile, shadowSnap } from './graphics'
import { BUILD_TAG } from './data'
describe('phase79 soft shadows',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('phase86 medium shadows off, high PCF follow',()=>{ const p=softShadowProfile('medium')
    expect(p.type).toBe('off'); expect(p.mapSize).toBe(0); expect(p.mediumShadows).toBe(false)
    const h=softShadowProfile('high'); expect(h.type).toBe('PCF'); expect(h.followPlayer).toBe(true) })
  it('snap',()=>{ expect(shadowSnap(3.1,2)).toBe(4); expect(shadowSnap(-5,2)).toBe(-4) })
})
