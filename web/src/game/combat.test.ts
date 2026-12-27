import { describe,it,expect } from 'vitest'
import { WEAPON_REGISTRY,AUDIO_REGISTRY,SQUAD,allyFollowTarget,allyStep,canDamage,aircraftDamage,aaHit,aircraftInMission } from './combat'
import { WEAPONS } from './data'
describe('phase18 combat',()=>{
  it('weapon registry matches playable weapons, factions sane',()=>{
    expect(WEAPON_REGISTRY.map(w=>w.id)).toEqual(WEAPONS.map(w=>w.id))
    expect(WEAPON_REGISTRY[2].faction).toBe('german')
    expect(WEAPONS[2].auto).toBe(true); expect(WEAPONS[2].mag).toBe(32)
  })
  it('audio registry files unique',()=>{
    expect(new Set(AUDIO_REGISTRY.map(a=>a.file)).size).toBe(AUDIO_REGISTRY.length)
  })
  it('squad has male+female Red Army allies',()=>{
    expect(SQUAD).toHaveLength(2)
    expect(SQUAD[0].role).toContain('male'); expect(SQUAD[1].role).toContain('female')
  })
  it('ally follow/step/rejoin',()=>{
    const t=allyFollowTarget(0,0,0,1); expect(t.z).toBeGreaterThan(0)
    const s=allyStep(0,0,10,0,0.1); expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(1)
    expect(allyStep(0,0,100,0,0.1).x).toBe(100)
    expect(allyStep(0,0,0.1,0,0.1).moving).toBe(false)
  })
  it('friendly fire protection',()=>{
    expect(canDamage('player','ally')).toBe(false)
    expect(canDamage('ally','enemy')).toBe(true)
    expect(canDamage('enemy','ally')).toBe(true)
    expect(canDamage('enemy','enemy')).toBe(false)
  })
  it('aircraft damage states',()=>{
    expect(aircraftDamage({hp:100,state:'attack'},60).state).toBe('smoking')
    expect(aircraftDamage({hp:30,state:'smoking'},40).state).toBe('crashing')
    expect(aircraftDamage({hp:0,state:'crashing'},40).hp).toBe(0)
    expect(aircraftInMission(1)).toBe(true); expect(aircraftInMission(3)).toBe(false)
  })
  it('aa hit cone',()=>{
    // target straight ahead (-z) and up: yaw 0, pitch atan(20/100)
    expect(aaHit(0,Math.atan2(20,100),0,21,-100,0,1,0).hit).toBe(true)
    expect(aaHit(1.2,0,0,21,-100,0,1,0).hit).toBe(false)
  })
})
