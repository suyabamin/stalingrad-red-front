import { describe,it,expect } from 'vitest'
import { MISSIONS, MISSION04 } from './data'
import { nextUnlock } from './qa'
import { MISSION_MAP_METADATA, HISTORICAL_FEATURES } from '../map-reference/historical'
describe('phase12 mission04 factory district + uploaded assets + map metadata',()=>{
  const m=MISSIONS[3]
  it('mission4 factory, 4 objectives yard->hall->siding->furnace',()=>{
    expect(m.theme).toBe('factory'); expect(m.objectives).toHaveLength(4)
    expect(m.objectives.map(o=>o.enemies)).toEqual([3,4,5,5])
    expect(m.briefing).toContain('NOT an exact reconstruction')
    expect(m.briefing).toContain('licence UNKNOWN') })
  it('evidence classified',()=>{
    const levels=MISSION04.evidence.map(e=>e.level)
    expect(levels).toContain('DOCUMENTED'); expect(levels).toContain('INSPIRED'); expect(levels).toContain('FICTIONAL') })
  it('owner uploaded assets registered with licence status each',()=>{
    expect(MISSION04.uploadedAssets.length).toBeGreaterThanOrEqual(10)
    const keys=MISSION04.uploadedAssets.map(a=>a.key)
    for(const k of ['t34','panzeriv','pillbox','panzergrenadier','sentinel']) expect(keys).toContain(k)
    for(const a of MISSION04.uploadedAssets){ expect(a.file.endsWith('.glb')).toBe(true); expect(a.licence.length).toBeGreaterThan(3) }
    expect(MISSION04.uploadedAssets.filter(a=>a.licence.includes('UNKNOWN')).length).toBeGreaterThanOrEqual(8) })
  it('enemy spawns match counts and bounds; progression unlocks mission5',()=>{
    const b=MISSION04.bounds
    m.objectives.forEach((o,i)=>{ expect(MISSION04.enemySpawns[i]).toHaveLength(o.enemies)
      for(const s of MISSION04.enemySpawns[i]){
        expect(s.x).toBeGreaterThanOrEqual(b.minX); expect(s.x).toBeLessThanOrEqual(b.maxX)
        expect(s.z).toBeGreaterThanOrEqual(b.minZ); expect(s.z).toBeLessThanOrEqual(b.maxZ) } })
    expect(nextUnlock(4,4)).toBe(5); expect(nextUnlock(5,4)).toBe(5) })
  it('map metadata: missions 1,2,3,4,5,7 with valid lngLat and feature refs',()=>{
    expect(MISSION_MAP_METADATA.map(x=>x.missionId)).toEqual([1,2,3,4,5,6,7])
    const featIds=new Set(HISTORICAL_FEATURES.map(f=>f.id))
    for(const mm of MISSION_MAP_METADATA){
      expect(mm.lngLat[0]).toBeGreaterThan(44.4); expect(mm.lngLat[0]).toBeLessThan(44.7)
      expect(mm.lngLat[1]).toBeGreaterThan(48.6); expect(mm.lngLat[1]).toBeLessThan(48.9)
      for(const fid of mm.featureIds) expect(featIds.has(fid)).toBe(true)
      expect(mm.note.length).toBeGreaterThan(20) }
    const m4=MISSION_MAP_METADATA.find(x=>x.missionId===4)!
    expect(m4.lngLat).toEqual([44.5610,48.7540]) // Red October verified site point
    expect(MISSION04.mapReference.lngLat).toEqual(m4.lngLat) })
  it('pickups in bounds, detail scales with quality',()=>{
    for(const pk of MISSION04.pickups){ expect(Math.abs(pk.x)).toBeLessThanOrEqual(13); expect(pk.amount).toBeGreaterThan(0) }
    expect(MISSION04.detail.low.rubble).toBeLessThan(MISSION04.detail.high.rubble) })
})
