import { describe,it,expect } from 'vitest'
import { phase68Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase68 destroyed tram',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase68'))
  it('tram outdoors only, pbr glass/paint',()=>{ const p=phase68Profile('streets','medium')
    expect(p.tram).toBe(true); expect(phase68Profile('house','medium').tram).toBe(false)
    expect(p.glassRoughness).toBeLessThan(0.1); expect(p.paintEnv).toBeGreaterThan(1.5)
    expect(p.drawCalls).toBeLessThanOrEqual(10) })
})
