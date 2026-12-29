import { describe,it,expect } from 'vitest'
import { phase69Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase69 antitank gun',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('gun outdoors, brass shells bounded',()=>{ const p=phase69Profile('factory','medium')
    expect(p.gun).toBe(true); expect(phase69Profile('house','medium').gun).toBe(false)
    expect(p.shells).toBeGreaterThan(10); expect(p.brassEnv).toBeGreaterThan(2)
    expect(p.drawCalls).toBeLessThanOrEqual(9) })
})
