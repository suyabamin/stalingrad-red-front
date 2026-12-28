import { describe,it,expect } from 'vitest'
import { viewmodelYaw, reloadStageAudible, planeCircuit, hudDue, WEAPON_AUDIO } from './combat'
import { BUILD_TAG } from './data'
describe('phase42 owner playtest fixes',()=>{
  it('MP40 points forward like other pack guns',()=>{
    expect(viewmodelYaw('mp40')).toBeCloseTo(Math.PI/2)
    expect(viewmodelYaw('ppsh')).toBeCloseTo(Math.PI/2)
    expect(viewmodelYaw('mosin')).toBe(0)
  })
  it('recorded reload has no synth stage tones over it',()=>{
    expect(reloadStageAudible(true)).toBe(false)
    expect(reloadStageAudible(false)).toBe(true)
    expect(WEAPON_AUDIO.mosin.reload).toBe('mosin_reload')
    expect(WEAPON_AUDIO.mp40.reload).toBe('ppsh_reload')
  })
  it('plane flies fast circuit with spinning prop speed',()=>{
    const a=planeCircuit(0), b=planeCircuit(1)
    expect(a.speed).toBeGreaterThan(20)
    expect(Math.hypot(b.x-a.x,b.z-a.z)).toBeGreaterThan(15) // ~26m in 1s, not floating
    expect(a.propSpeed).toBeGreaterThan(50)
    expect(a.bank).toBeGreaterThan(0.3)
  })
  it('HUD throttled but urgent flashes immediate',()=>{
    expect(hudDue(0.01,false)).toBe(false)
    expect(hudDue(0.07,false)).toBe(true)
    expect(hudDue(0,true)).toBe(true)
  })
  it('build tag updated',()=>{ expect(BUILD_TAG).toContain('phase42') })
})
