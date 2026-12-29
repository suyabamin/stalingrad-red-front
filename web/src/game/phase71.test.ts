import { describe,it,expect } from 'vitest'
import { phase71Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase71 street structure',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('sidewalks outdoors, bounded',()=>{ const p=phase71Profile('factory','medium')
    expect(p.sidewalks).toBe(true); expect(phase71Profile('house','medium').sidewalks).toBe(false)
    expect(p.drawCalls).toBeLessThanOrEqual(6) })
})
