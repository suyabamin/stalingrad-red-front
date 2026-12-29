import { describe,it,expect } from 'vitest'
import { phase62Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase62 vehicle realism',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase62'))
  it('pbr paint glass tyre chrome',()=>{ const p=phase62Profile('streets','medium')
    expect(p.cars).toBe(2); expect(p.glassEnv).toBeGreaterThan(p.paintEnv)
    expect(p.tyreRoughness).toBeGreaterThan(0.9); expect(p.chromeEnv).toBeGreaterThan(2)
    expect(phase62Profile('house','medium').cars).toBe(0) })
})
