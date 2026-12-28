import { describe,it,expect } from 'vitest'
import { phase59Profile, lookFor } from './graphics'
import { BUILD_TAG } from './data'
describe('phase59 scale fix',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase59'))
  it('smaller puddles smoke fog',()=>{
    const p=phase59Profile('medium')
    expect(p.puddleMaxWidth).toBeLessThan(2); expect(p.smokeOpacity).toBeLessThan(0.12)
    expect(p.heightFogScale).toBe(0.5); expect(p.fogOpacity).toBeLessThanOrEqual(0.05) })
  it('exposure capped all themes',()=>{
    for(const t of ['river','streets','house','factory','encirclement','final','pavlov'])
      expect(lookFor(t).exposure).toBeLessThanOrEqual(1.08) })
})
