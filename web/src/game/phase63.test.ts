import { describe,it,expect } from 'vitest'
import { phase63Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase63 facade realism',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase63'))
  it('dense facade detail medium',()=>{ const p=phase63Profile('streets','medium')
    expect(p.balconies).toBe(16); expect(p.glassShards).toBe(120)
    expect(p.drawCalls).toBeLessThanOrEqual(6)
    expect(phase63Profile('encirclement','medium').balconies).toBe(0) })
})
