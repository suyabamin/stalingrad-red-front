import { describe,it,expect } from 'vitest'
import { motionBlurProfile, motionBlurStrength } from './graphics'
import { BUILD_TAG } from './data'
describe('phase84 motion blur',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('velocity driven capped honest',()=>{ const p=motionBlurProfile('medium')
    expect(p.velocityBuffer).toBe(false); expect(p.centreSharp).toBe(true)
    expect(motionBlurStrength(0,'medium')).toBe(0)
    expect(motionBlurStrength(10,'medium')).toBe(1)
    expect(motionBlurStrength(10,'low')).toBe(0) })
})
