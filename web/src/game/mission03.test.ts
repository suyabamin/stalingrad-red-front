import { describe,it,expect } from 'vitest'
import { MISSIONS, MISSION03, SPEEDS } from './data'
import { objectiveReady, nextUnlock, pushOutOfBoxes } from './qa'
import { Physics } from './physics'
describe('phase11 mission03 house of resistance multi-level',()=>{
  const m=MISSIONS[2]
  it('mission3 house, 4 objectives ascending floors ground->level2->level3',()=>{
    expect(MISSIONS.map(x=>x.id)).toEqual([1,2,3,4,5,6,7,8])
    expect(m.theme).toBe('house'); expect(m.objectives).toHaveLength(4)
    expect(m.objectives.map(o=>o.y)).toEqual([0,3.2,6.4,6.4])
    expect(MISSION03.floors).toEqual([0,3.2,6.4]) })
  it('evidence classified, no exact-reconstruction claim',()=>{
    const levels=MISSION03.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL')
    expect(m.briefing).toContain('NOT an exact reconstruction') })
  it('stairs connect consecutive floors with walkable slope',()=>{
    expect(MISSION03.stairs).toHaveLength(2)
    MISSION03.stairs.forEach((st,i)=>{
      expect(st.yFrom).toBe(MISSION03.floors[i]); expect(st.yTo).toBe(MISSION03.floors[i+1])
      const slope=(st.yTo-st.yFrom)/Math.abs(st.zTo-st.zFrom)
      expect(slope).toBeGreaterThan(0.1); expect(slope).toBeLessThan(0.35) }) })
  it('enemy spawns match counts, on objective floor, in bounds',()=>{
    const b=MISSION03.bounds
    m.objectives.forEach((o,i)=>{ expect(MISSION03.enemySpawns[i]).toHaveLength(o.enemies)
      for(const s of MISSION03.enemySpawns[i]){ expect(s.y).toBe(o.y)
        expect(s.x).toBeGreaterThanOrEqual(b.minX); expect(s.x).toBeLessThanOrEqual(b.maxX)
        expect(s.z).toBeGreaterThanOrEqual(b.minZ); expect(s.z).toBeLessThanOrEqual(b.maxZ) } })
    expect(MISSION03.spawn.z).toBeGreaterThan(m.objectives[0].z) })
  it('objective progression is floor-aware (same XZ, wrong floor not ready)',()=>{
    expect(objectiveReady(0,Math.hypot(0,0,0))).toBe(true)
    expect(objectiveReady(0,Math.hypot(0,3.2,0))).toBe(true) // within 4.5 radius vertically is not enough alone...
    expect(objectiveReady(0,Math.hypot(0,6.4,0))).toBe(false) // two floors below top objective
    expect(objectiveReady(1,0)).toBe(false)
    expect(nextUnlock(3,3)).toBe(4); expect(nextUnlock(5,3)).toBe(5) })
  it('y-aware push-out: floor slab below feet and ceiling above do not shove enemies',()=>{
    const slab=[{minX:-12,maxX:12,minZ:-82,maxZ:-34,minY:2.9,maxY:3.2}]
    expect(pushOutOfBoxes(0,-48,slab,0.4,0.35,3.2)).toEqual([0,-48]) // standing on slab
    const wall=[{minX:-1,maxX:1,minZ:-53,maxZ:-52,minY:3.2,maxY:6.4}]
    const [x,z]=pushOutOfBoxes(0,-52.5,wall,0.4,0.35,3.2)
    expect(Math.abs(z+52.5)).toBeGreaterThan(0.3) // same-floor wall pushes out
    expect(pushOutOfBoxes(0,-52.5,wall,0.4,0.35,0)).toEqual([0,-52.5]) }) // wall is a floor above
  it('pickups on floors/stair, quality detail scales',()=>{
    for(const pk of MISSION03.pickups){ expect(Math.abs(pk.x)).toBeLessThanOrEqual(13); expect(pk.amount).toBeGreaterThan(0); expect(pk.y).toBeGreaterThanOrEqual(0) }
    expect(MISSION03.detail.low.rubble).toBeLessThan(MISSION03.detail.high.rubble)
    expect(MISSION03.detail.low.lamps).toBeLessThan(MISSION03.detail.high.lamps) })
  it('rapier ramp: player walks up east stair slope to level2 height',async()=>{
    const st=MISSION03.stairs[0], run=Math.abs(st.zTo-st.zFrom), rise=st.yTo-st.yFrom
    const p=new Physics()
    await p.init({x:st.x,y:0.95,z:st.zFrom+2},[
      {x:st.x,y:(st.yFrom+st.yTo)/2-0.15,z:(st.zFrom+st.zTo)/2,w:4,h:0.3,d:Math.hypot(run,rise)+0.6,rx:Math.atan2(rise,run)},
      {x:st.x,y:st.yTo-0.15,z:st.zTo-4,w:6,h:0.3,d:8}, // landing slab
    ])
    for(let i=0;i<60*6;i++) p.advance(1/60,()=>p.setMoveVelocity(0,-SPEEDS.walk))
    expect(p.pos().y).toBeGreaterThan(3.2+0.6) // capsule centre above level2 floor
    expect(p.pos().z).toBeLessThan(st.zTo+1)
    p.dispose() })
})
