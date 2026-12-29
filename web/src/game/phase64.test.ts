import { describe,it,expect } from 'vitest'
import { phase64Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase64 street trench',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('tram hedgehog wire medium',()=>{ const p=phase64Profile('streets','medium')
    expect(p.tramRails).toBe(true); expect(p.hedgehogs).toBe(9)
    expect(p.railEnv).toBeGreaterThan(2); expect(phase64Profile('house','medium').tramRails).toBe(false) })
})
