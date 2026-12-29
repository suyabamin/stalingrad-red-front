import { describe,it,expect } from 'vitest'
import { phase72Profile, AdaptiveController } from './graphics'
import { BUILD_TAG } from './data'
describe('phase72 smooth distinct budget',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('medium cheaper, fewer wires/discs',()=>{ const p=phase72Profile('factory','medium')
    expect(p.shadowMap).toBe(768); expect(p.crossWires).toBeLessThanOrEqual(3)
    expect(p.puddles).toBeLessThanOrEqual(7); expect(p.landmark).toBe('chimney-hall') })
  it('adaptive reacts fast at 21fps',()=>{ const c=new AdaptiveController()
    let lvl=null; for(let i=0;i<90&&lvl===null;i++) lvl=c.update(47,1/21)
    expect(lvl).toBe(1) })
})
