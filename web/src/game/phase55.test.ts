import { describe,it,expect } from 'vitest'
import { phase55Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase55 ground foreground',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase55'))
  it('medium ruts bricks rims tufts',()=>{
    const p=phase55Profile('streets','medium')
    expect(p.ruts).toBe(4); expect(p.bricks).toBeGreaterThanOrEqual(200)
    expect(p.craterRims).toBe(10); expect(p.tufts).toBeGreaterThanOrEqual(100)
    expect(p.drawCalls).toBeLessThanOrEqual(5) })
  it('house no ruts/rims',()=>{
    expect(phase55Profile('house','medium').ruts).toBe(0)
    expect(phase55Profile('house','medium').craterRims).toBe(0) })
})
