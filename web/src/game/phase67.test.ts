import { describe,it,expect } from 'vitest'
import { phase67Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase67 screenshot correction',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('fainter decals softer contact',()=>{ const p=phase67Profile('medium')
    expect(p.scorchOpacity).toBeLessThan(0.4); expect(p.contactOpacity).toBeLessThanOrEqual(0.6)
    expect(p.fogBankOpacity).toBeLessThan(0.1) })
})
