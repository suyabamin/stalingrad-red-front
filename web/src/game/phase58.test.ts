import { describe,it,expect } from 'vitest'
import { phase58Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase58 framing fix',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase58'))
  it('toned streak sheen fog, framing facades',()=>{
    const p=phase58Profile('medium')
    expect(p.streakOpacity).toBeLessThanOrEqual(0.2)
    expect(p.sheenOpacity).toBeLessThanOrEqual(0.18)
    expect(p.fogOpacity).toBeLessThanOrEqual(0.08)
    expect(p.framingFacades).toBe(4); expect(p.puddleOpacity).toBeLessThan(0.9) })
})
