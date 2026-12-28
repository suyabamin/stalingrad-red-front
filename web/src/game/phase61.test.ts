import { describe,it,expect } from 'vitest'
import { phase61Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase61 smooth budget',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase61'))
  it('medium bounded added draws native pixel',()=>{
    const p=phase61Profile('streets','medium')
    expect(p.addedDrawCalls).toBeLessThanOrEqual(20)
    expect(p.mergeBand).toBe(192); expect(p.pixelRatioCap).toBe(1)
    expect(p.shadowMap).toBe(1024); expect(p.adaptiveDegradesDetailFirst).toBe(true) })
})
