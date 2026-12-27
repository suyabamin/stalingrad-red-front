import { describe,it,expect } from 'vitest'
import { DIFFICULTIES, difficultyFor, scaledEnemyHp, scaledEnemyDamage,
  ENCOUNTERS, encounterFor, roleForEncounter, compositionFor,
  canUseInteract, capReserve, RESERVE_CAPS, artilleryDamage,
  makeCheckpoint, checkpointLabel, regroupPlan, formationSlot } from './gameplay'
import { MISSIONS } from './data'
import { ENEMY_ROLES } from './presentation'
import { parseSave, serializeSave, DEFAULT_SETTINGS } from './campaign'

describe('phase21 mission gameplay',()=>{
  it('every mission/objective has a distinct encounter beat',()=>{
    for(const m of MISSIONS){ expect(ENCOUNTERS[m.id]).toHaveLength(m.objectives.length)
      const labels=ENCOUNTERS[m.id].map(e=>e.label); expect(new Set(labels).size).toBe(labels.length) }
    expect(encounterFor(1,0).kind).toBe('landing'); expect(encounterFor(6,3).kind).toBe('final')
    expect(encounterFor(99,0)).toBeDefined() })
  it('role balance: no specialists first objective, at most one each later',()=>{
    for(const m of MISSIONS) m.objectives.forEach((o,oi)=>{
      const comp=compositionFor(m.id,oi,o.enemies)
      expect(comp).toHaveLength(o.enemies)
      if(oi===0){ expect(comp).not.toContain('officer'); expect(comp).not.toContain('marksman') }
      expect(comp.filter(r=>r==='officer').length).toBeLessThanOrEqual(1)
      expect(comp.filter(r=>r==='marksman').length).toBeLessThanOrEqual(1) })
    expect(roleForEncounter(2,1,0,4)).toBe('rifleman') // flank: no officer
    expect(roleForEncounter(6,3,0,6)).toBe('officer') })
  it('difficulty scales hp/damage/regen monotonically, sanitize save',()=>{
    expect(scaledEnemyHp(100,'recruit')).toBeLessThan(scaledEnemyHp(100,'soldier'))
    expect(scaledEnemyHp(100,'veteran')).toBeGreaterThan(100)
    expect(scaledEnemyDamage(10,'recruit')).toBeLessThan(scaledEnemyDamage(10,'veteran'))
    expect(DIFFICULTIES.recruit.playerRegen).toBeGreaterThan(DIFFICULTIES.veteran.playerRegen)
    expect(difficultyFor('veteran')).toBe('veteran'); expect(difficultyFor('x')).toBe('soldier')
    const bad=parseSave(JSON.stringify({settings:{difficulty:'nightmare'}}))
    expect(bad.settings.difficulty).toBe('soldier')
    const rt=parseSave(serializeSave({...bad,settings:{...DEFAULT_SETTINGS,difficulty:'veteran'}}))
    expect(rt.settings.difficulty).toBe('veteran') })
  it('interactions cannot bypass: gates + caps + artillery never one-shots',()=>{
    const base={health:50,reserve:[10,10,10,10,10] as [number,number,number,number,number],enemiesAlive:3,objectiveDist:10,allyHurt:true,squadHolding:false}
    expect(canUseInteract('field-radio',base).allowed).toBe(true)
    expect(canUseInteract('field-radio',{...base,objectiveDist:60}).allowed).toBe(false)
    expect(canUseInteract('field-radio',{...base,enemiesAlive:0}).allowed).toBe(false)
    expect(canUseInteract('field-dressing',{...base,health:100}).allowed).toBe(false)
    expect(canUseInteract('ammo-crate',{...base,reserve:RESERVE_CAPS}).allowed).toBe(false)
    expect(canUseInteract('field-phone',{...base,allyHurt:false}).allowed).toBe(false)
    expect(capReserve([999,999,999,999,999])).toEqual(RESERVE_CAPS)
    for(const r of Object.values(ENEMY_ROLES)) expect(artilleryDamage(0)).toBeLessThan(r.hp)
    expect(artilleryDamage(20)).toBe(0) })
  it('checkpoint snapshot is immutable copy with sane health',()=>{
    const c=makeCheckpoint({objectiveIdx:2,x:1,y:0,z:-40,yaw:0.5,health:5,
      ammo:[5,35,32,8,10],reserve:[999,10,10,10,10],kills:7,allyHp:[0,80]})
    expect(c.health).toBe(35); expect(c.reserve[0]).toBe(RESERVE_CAPS[0])
    expect(checkpointLabel(2,4)).toBe('Checkpoint 3/4') })
  it('regroup: far allies rejoin, near form up, down wait for checkpoint',()=>{
    expect(regroupPlan(30,80).teleport).toBe(true)
    expect(regroupPlan(5,80).teleport).toBe(false)
    expect(regroupPlan(30,0).teleport).toBe(false)
    const s=formationSlot(0,0,0,-1); expect(s.z).toBeCloseTo(2.6); expect(s.x).toBeCloseTo(-2) })
})
