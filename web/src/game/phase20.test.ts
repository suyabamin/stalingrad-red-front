import { describe,it,expect } from 'vitest'
import { MISSION_PRESENTATION, presentationFor, enemyRoleFor, ENEMY_ROLES,
  interactablesFor, resolveInteract, nearestInteractable, introLineAt, introDone, AMBIENCE } from './presentation'
import { parseSave, serializeSave, DEFAULT_SETTINGS } from './campaign'
import { MISSIONS } from './data'

describe('phase20 presentation',()=>{
  it('every mission has identity, intro and ambience',()=>{
    for(const m of MISSIONS){ const p=presentationFor(m.id)
      expect(p.date.length).toBeGreaterThan(3); expect(p.intro.length).toBe(3)
      expect(AMBIENCE[p.ambience]).toBeDefined() }
    expect(Object.keys(MISSION_PRESENTATION)).toHaveLength(8) })
  it('enemy roles deterministic with distinct stats',()=>{
    expect(enemyRoleFor(0,0,3)).toBe('rifleman'); expect(enemyRoleFor(0,1,3)).toBe('assault')
    expect(enemyRoleFor(1,0,4)).toBe('officer'); expect(enemyRoleFor(2,3,4)).toBe('marksman')
    expect(ENEMY_ROLES.marksman.range).toBeGreaterThan(ENEMY_ROLES.assault.range)
    expect(ENEMY_ROLES.officer.hp).toBeGreaterThan(ENEMY_ROLES.rifleman.hp) })
  it('interactables resolve effects',()=>{
    expect(interactablesFor('factory')).toHaveLength(5)
    expect(resolveInteract('field-dressing',30,[0,0,0,0,0],3).health).toBe(85)
    expect(resolveInteract('ammo-crate',50,[0,0,0,0,0],3).reserve).toEqual([15,105,64,32,30])
    expect(resolveInteract('field-radio',50,[0,0,0,0,0],2).artillery).toBe(true)
    expect(resolveInteract('field-radio',50,[0,0,0,0,0],0).artillery).toBe(false)
    expect(resolveInteract('field-phone',50,[0,0,0,0,0],2).allyHeal).toBe(45) })
  it('nearest interactable respects distance and cooldown',()=>{
    const list=interactablesFor('river')
    const near=nearestInteractable(list,new Map(),100,-3.2,0,4)
    expect(near?.def.kind).toBe('field-dressing')
    expect(nearestInteractable(list,new Map(),100,0,0,-30)).toBeNull()
    const radio=nearestInteractable(list,new Map([[2,100]]),110,-8.6,0,-38)
    expect(radio?.readyIn).toBe(35) })
  it('intro lines advance and finish (skippable in UI)',()=>{
    expect(introLineAt(['a','b','c'],0)).toBe(0)
    expect(introLineAt(['a','b','c'],5000)).toBe(2)
    expect(introDone(['a','b','c'],7199)).toBe(false)
    expect(introDone(['a','b','c'],7200)).toBe(true) })
  it('save audit: new settings sanitize + round-trip, legacy save migrates',()=>{
    const legacy=parseSave(JSON.stringify({unlocked:3,campaignDone:false,settings:{quality:'low',sensitivity:1.2,volume:0.5}}))
    expect(legacy.settings).toMatchObject({quality:'low',fov:75,invertY:false,showFps:true,hudScale:1})
    const bad=parseSave(JSON.stringify({settings:{fov:999,hudScale:9,invertY:'yes',showFps:false}}))
    expect(bad.settings.fov).toBe(100); expect(bad.settings.hudScale).toBe(1.3)
    expect(bad.settings.invertY).toBe(false); expect(bad.settings.showFps).toBe(false)
    const rt=parseSave(serializeSave({...legacy,settings:{...DEFAULT_SETTINGS,fov:90,invertY:true}}))
    expect(rt.settings.fov).toBe(90); expect(rt.settings.invertY).toBe(true) })
})
