import { describe,it,expect } from 'vitest'
import { MISSIONS, MISSION02 } from './data'
import { objectiveReady, nextUnlock } from './qa'
describe('phase10 mission02 ruined streets',()=>{
  const m=MISSIONS[1]
  it('mission2 streets with 4 stages after mission1, before mission3',()=>{
    expect(MISSIONS.map(x=>x.id)).toEqual([1,2,3,4,5,6,7,8])
    expect(m.theme).toBe('streets'); expect(m.objectives).toHaveLength(4)
    const zs=m.objectives.map(o=>o.z); expect(zs).toEqual([...zs].sort((a,b)=>b-a)) })
  it('evidence classified, no exact-reconstruction claim',()=>{
    const levels=MISSION02.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL')
    expect(m.briefing).toContain('NOT an exact reconstruction') })
  it('alternate alley route distinct from main street and in bounds',()=>{
    const a=MISSION02.routes.alley, main=MISSION02.routes.main, b=MISSION02.bounds
    expect(a.minX).toBeGreaterThan(main.maxX) // alley is a separate corridor
    expect(a.maxX).toBeLessThanOrEqual(b.maxX); expect(a.minZ).toBeGreaterThan(b.minZ)
    // a pickup rewards the alley route
    expect(MISSION02.pickups.some(pk=>pk.x>=a.minX&&pk.x<=a.maxX&&pk.z>=a.minZ&&pk.z<=a.maxZ)).toBe(true) })
  it('deterministic enemy spawns match objective counts and stay in bounds',()=>{
    const b=MISSION02.bounds
    m.objectives.forEach((o,i)=>{ expect(MISSION02.enemySpawns[i]).toHaveLength(o.enemies)
      for(const s of MISSION02.enemySpawns[i]){ expect(s.x).toBeGreaterThanOrEqual(b.minX); expect(s.x).toBeLessThanOrEqual(b.maxX)
        expect(Math.abs(s.z-o.z)).toBeLessThanOrEqual(8) } })
    expect(MISSION02.spawn.z).toBeGreaterThan(m.objectives[0].z) })
  it('pickups in bounds, quality detail scales, completion unlocks mission3, replay safe',()=>{
    for(const pk of MISSION02.pickups){ expect(Math.abs(pk.x)).toBeLessThanOrEqual(13); expect(pk.amount).toBeGreaterThan(0) }
    expect(MISSION02.detail.low.rubble).toBeLessThan(MISSION02.detail.high.rubble)
    expect(objectiveReady(0,1)).toBe(true); expect(objectiveReady(1,1)).toBe(false)
    expect(nextUnlock(2,2)).toBe(3); expect(nextUnlock(4,2)).toBe(4) })
})
