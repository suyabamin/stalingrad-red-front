import { describe,it,expect } from 'vitest'
import { particleProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase80 particles',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('bounded one draw',()=>{ const p=particleProfile('factory','medium')
    expect(p.kind).toBe('ash'); expect(p.count).toBeLessThanOrEqual(320); expect(p.drawCalls).toBe(1) })
  it('snow theme',()=>expect(particleProfile('encirclement','medium').kind).toBe('snow'))
})
