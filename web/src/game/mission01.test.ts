import { describe,it,expect } from 'vitest'
import { MISSIONS, MISSION01 } from './data'
import { objectiveReady, nextUnlock } from './qa'
describe('phase9 mission01 across the volga',()=>{
  const m=MISSIONS[0]
  it('campaign order preserved, mission1 is river landing with 4 stages',()=>{
    expect(MISSIONS.map(x=>x.id)).toEqual([1,2,3,4,5,6,7,8])
    expect(m.theme).toBe('river'); expect(m.objectives).toHaveLength(4)
    const zs=m.objectives.map(o=>o.z); expect(zs).toEqual([...zs].sort((a,b)=>b-a)) })
  it('evidence classified, no exact-reconstruction claim',()=>{
    const levels=MISSION01.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL')
    expect(m.briefing).toContain('NOT an exact reconstruction') })
  it('deterministic enemy spawns match objective counts and stay in bounds',()=>{
    const b=MISSION01.bounds
    m.objectives.forEach((o,i)=>{ expect(MISSION01.enemySpawns[i]).toHaveLength(o.enemies)
      for(const s of MISSION01.enemySpawns[i]){ expect(s.x).toBeGreaterThanOrEqual(b.minX); expect(s.x).toBeLessThanOrEqual(b.maxX)
        expect(Math.abs(s.z-o.z)).toBeLessThanOrEqual(8) } })
    expect(MISSION01.spawn.z).toBeGreaterThan(m.objectives[0].z) })
  it('pickups in bounds, quality detail scales, completion unlocks mission2',()=>{
    for(const pk of MISSION01.pickups){ expect(Math.abs(pk.x)).toBeLessThanOrEqual(13); expect(pk.amount).toBeGreaterThan(0) }
    expect(MISSION01.detail.low.rubble).toBeLessThan(MISSION01.detail.high.rubble)
    expect(objectiveReady(0,1)).toBe(true); expect(objectiveReady(1,1)).toBe(false)
    expect(nextUnlock(1,1)).toBe(2) })
})
