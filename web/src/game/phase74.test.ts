import { describe,it,expect } from 'vitest'
import { bevelProfile, bevelEligible } from './graphics'
import { BUILD_TAG } from './data'
describe('phase74 bevel',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase74'))
  it('medium capped merged bevels',()=>{ const p=bevelProfile('medium')
    expect(p.enabled).toBe(true); expect(p.maxBoxes).toBeLessThanOrEqual(140); expect(p.drawCalls).toBe(0) })
  it('eligibility',()=>{ expect(bevelEligible(2,2,2,0,'medium')).toBe(true)
    expect(bevelEligible(0.2,2,2,0,'medium')).toBe(false)
    expect(bevelEligible(2,2,2,0.5,'medium')).toBe(false) })
})
