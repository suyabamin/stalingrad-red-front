import { describe,it,expect } from 'vitest'
import { phase60Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase60 skyline',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase60'))
  it('skyline chimneys towers',()=>{
    const p=phase60Profile('factory','medium')
    expect(p.skyline).toBeGreaterThanOrEqual(20); expect(p.chimneys).toBe(6)
    expect(p.towers).toBe(2); expect(p.depthZ).toBeLessThan(-100) })
})
