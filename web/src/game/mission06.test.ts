import { describe,it,expect } from 'vitest'
import { MISSIONS, MISSION06 } from './data'
import { nextUnlock } from './qa'
import { MISSION_MAP_METADATA, HISTORICAL_FEATURES } from '../map-reference/historical'
describe('phase14 mission06 final stand + campaign audit',()=>{
  const m=MISSIONS[5]
  it('mission6 final, 4 objectives line->slope->bunker->summit',()=>{
    expect(m.theme).toBe('final'); expect(m.objectives).toHaveLength(4)
    expect(m.objectives.map(o=>o.enemies)).toEqual([4,5,5,6])
    expect(m.briefing).toContain('Mamayev Kurgan')
    expect(m.briefing).toContain('NOT an exact reconstruction')
    expect(m.briefing).toContain('licence UNKNOWN') })
  it('evidence + verified-site map marker + campaign ending',()=>{
    const levels=MISSION06.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL')
    expect(MISSION06.mapReference.status).toBe('verified-site')
    expect(MISSION06.campaignEnding.title).toContain('Campaign Complete')
    const m6=MISSION_MAP_METADATA.find(x=>x.missionId===6)!
    expect(m6.status).toBe('playable'); expect(m6.pointKind).toBe('verified-site')
    expect(m6.lngLat).toEqual([...MISSION06.mapReference.lngLat])
    expect(HISTORICAL_FEATURES.some(f=>f.id==='mamaev-kurgan')).toBe(true) })
  it('spawns/pickups bounds; uploaded assets licence warning',()=>{
    const b=MISSION06.bounds
    m.objectives.forEach((o,i)=>{ expect(MISSION06.enemySpawns[i]).toHaveLength(o.enemies)
      for(const s of MISSION06.enemySpawns[i]){
        expect(s.x).toBeGreaterThanOrEqual(b.minX); expect(s.x).toBeLessThanOrEqual(b.maxX)
        expect(s.z).toBeGreaterThanOrEqual(b.minZ); expect(s.z).toBeLessThanOrEqual(b.maxZ) } })
    for(const pk of MISSION06.pickups){ expect(Math.abs(pk.x)).toBeLessThanOrEqual(13); expect(pk.amount).toBeGreaterThan(0) }
    expect(MISSION06.uploadedAssets.filter(a=>a.licence.includes('UNKNOWN')).length).toBeGreaterThanOrEqual(8)
    expect(MISSION06.detail.low.rubble).toBeLessThan(MISSION06.detail.high.rubble) })
  it('campaign audit: 6 campaign missions + slice, unlock chain, map markers all',()=>{
    expect(MISSIONS.map(x=>x.id)).toEqual([1,2,3,4,5,6,7,8])
    for(const mm of MISSIONS.slice(0,6)){ expect(mm.objectives.length).toBeGreaterThanOrEqual(3)
      expect(mm.briefing.length).toBeGreaterThan(80) }
    let u=1; for(let id=1;id<=6;id++) u=nextUnlock(u,id)
    expect(u).toBe(6); expect(nextUnlock(6,7)).toBe(6)
    expect(MISSION_MAP_METADATA.map(x=>x.missionId)).toEqual([1,2,3,4,5,6,7])
    for(const mm of MISSION_MAP_METADATA){ expect(mm.lngLat[0]).toBeGreaterThan(44); expect(mm.lngLat[0]).toBeLessThan(45)
      expect(mm.lngLat[1]).toBeGreaterThan(48); expect(mm.lngLat[1]).toBeLessThan(49) } })
})
