import { describe,it,expect } from 'vitest'
import { phase66Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase66 overnight budget',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase66'))
  it('bounded draws native pixel stronger grade',()=>{ const p=phase66Profile('streets','medium')
    expect(p.addedDrawCalls).toBeLessThanOrEqual(32); expect(p.pixelRatioCap).toBe(1)
    expect(p.shadowMap).toBe(1024); expect(p.tealShadow).toBeGreaterThanOrEqual(0.3)
    expect(p.cssFilter).toBe(false) })
})
