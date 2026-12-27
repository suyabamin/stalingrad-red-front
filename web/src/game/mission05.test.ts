import { describe,it,expect } from 'vitest'
import { MISSIONS, MISSION05 } from './data'
import { nextUnlock, FrameStats } from './qa'
import { MISSION_MAP_METADATA } from '../map-reference/historical'
describe('phase13 mission05 encirclement + map status + bench percentiles',()=>{
  const m=MISSIONS[4]
  it('mission5 encirclement, 4 objectives steppe->trench->dugout->rally',()=>{
    expect(m.theme).toBe('encirclement'); expect(m.objectives).toHaveLength(4)
    expect(m.objectives.map(o=>o.enemies)).toEqual([4,4,5,5])
    expect(m.briefing).toContain('Operation Uranus')
    expect(m.briefing).toContain('NOT an exact reconstruction')
    expect(m.briefing).toContain('licence UNKNOWN') })
  it('evidence classified, map point approximate not verified',()=>{
    const levels=MISSION05.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL')
    expect(MISSION05.mapReference.status).toBe('approximate') })
  it('uploaded assets reused with licence status',()=>{
    const keys=MISSION05.uploadedAssets.map(a=>a.key)
    for(const k of ['t34','panzeriv','pillbox','panzergrenadier','sentinel']) expect(keys).toContain(k)
    expect(MISSION05.uploadedAssets.filter(a=>a.licence.includes('UNKNOWN')).length).toBeGreaterThanOrEqual(8) })
  it('spawns match counts/bounds; progression unlocks mission6 only',()=>{
    const b=MISSION05.bounds
    m.objectives.forEach((o,i)=>{ expect(MISSION05.enemySpawns[i]).toHaveLength(o.enemies)
      for(const s of MISSION05.enemySpawns[i]){
        expect(s.x).toBeGreaterThanOrEqual(b.minX); expect(s.x).toBeLessThanOrEqual(b.maxX)
        expect(s.z).toBeGreaterThanOrEqual(b.minZ); expect(s.z).toBeLessThanOrEqual(b.maxZ) } })
    expect(nextUnlock(5,5)).toBe(6); expect(nextUnlock(6,5)).toBe(6) })
  it('map M5 marker status playable/approximate matches data',()=>{
    const m5=MISSION_MAP_METADATA.find(x=>x.missionId===5)!
    expect(m5.status).toBe('playable'); expect(m5.pointKind).toBe('approximate')
    expect(m5.lngLat).toEqual([...MISSION05.mapReference.lngLat])
    for(const mm of MISSION_MAP_METADATA){ expect(mm.status.length).toBeGreaterThan(3); expect(mm.pointKind.length).toBeGreaterThan(3) } })
  it('bench fps percentiles: median/p5/p1 + frame p50',()=>{
    const f=new FrameStats()
    for(let i=0;i<90;i++) f.push(16.7)
    for(let i=0;i<10;i++) f.push(50)
    const s=f.summary()
    expect(s.p50Ms).toBeCloseTo(16.7,1)
    expect(s.medianFps).toBeGreaterThan(55)
    expect(s.p5Fps).toBe(20); expect(s.p1Fps).toBe(20)
    expect(s.p5Fps).toBeLessThan(s.medianFps)
    expect(new FrameStats().summary().medianFps).toBe(0) })
  it('pickups/detail quality scaling incl snow',()=>{
    for(const pk of MISSION05.pickups){ expect(Math.abs(pk.x)).toBeLessThanOrEqual(13); expect(pk.amount).toBeGreaterThan(0) }
    expect(MISSION05.detail.low.snow).toBeLessThan(MISSION05.detail.high.snow)
    expect(MISSION05.detail.low.tufts).toBeLessThan(MISSION05.detail.high.tufts) })
})
