import { describe,it,expect } from 'vitest'
import { MISSIONS, PAVLOV_SLICE } from './data'
describe('phase7 pavlov vertical slice',()=>{
  const m=MISSIONS.find(x=>x.theme==='pavlov')!
  it('is a separate slice, campaign 1-6 preserved',()=>{
    expect(MISSIONS.slice(0,6).map(x=>x.id)).toEqual([1,2,3,4,5,6]); expect(m.id).toBe(7) })
  it('evidence classified, no exact-reconstruction claim',()=>{
    const levels=PAVLOV_SLICE.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL')
    expect(m.briefing).toContain('NOT an exact reconstruction') })
  it('spawn, objectives and pickups inside bounds, objectives advance north',()=>{
    const b=PAVLOV_SLICE.bounds
    const inside=(x:number,z:number)=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ
    expect(inside(PAVLOV_SLICE.spawn.x,PAVLOV_SLICE.spawn.z)).toBe(true)
    for(const o of m.objectives) expect(inside(o.x,o.z)).toBe(true)
    for(const pk of PAVLOV_SLICE.pickups){ expect(inside(pk.x,pk.z)).toBe(true); expect(pk.amount).toBeGreaterThan(0) }
    const zs=m.objectives.map(o=>o.z); expect(zs).toEqual([...zs].sort((a,b2)=>b2-a)) })
  it('quality tiers scale detail and fire lights',()=>{
    const d=PAVLOV_SLICE.detail
    expect(d.low.rubble).toBeLessThan(d.medium.rubble); expect(d.medium.rubble).toBeLessThan(d.high.rubble)
    expect(d.low.fireLights).toBe(0); expect(d.high.fireLights).toBeLessThanOrEqual(2) })
})
