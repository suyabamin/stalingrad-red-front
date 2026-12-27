// Phase35 — campaign gameplay refinement / combat reliability regression.
import { describe, it, expect } from 'vitest'
import { capReserve, RESERVE_CAPS, makeCheckpoint, canUseInteract } from './gameplay'
import { burstStep, spreadFactor } from './combat'
import { resolveInteract } from './presentation'
import { WEAPONS } from './data'

describe('phase35 reserve integrity (5 weapons)', () => {
  it('caps cover every playable weapon incl. C96', () => {
    expect(RESERVE_CAPS.length).toBe(WEAPONS.length)
    expect(capReserve([999,999,999,999,999])).toEqual(RESERVE_CAPS)
    expect(capReserve([10,20,30,40,50])[4]).toBe(50) // C96 slot survives
    expect(capReserve([10,20,30,40])).toEqual([10,20,30,40,0]) // legacy save safe
  })
  it('checkpoint preserves C96 ammo+reserve', () => {
    const c=makeCheckpoint({objectiveIdx:2,x:0,y:0,z:-40,yaw:0,health:80,
      ammo:[5,35,32,8,7],reserve:[40,175,128,64,55],kills:3,allyHp:[100,100]})
    expect(c.ammo[4]).toBe(7); expect(c.reserve[4]).toBe(55)
  })
  it('ammo crate refills C96 and gate sees all five slots', () => {
    const r=resolveInteract('ammo-crate',100,[0,0,0,0,0],3)
    expect(r.reserve[4]).toBeGreaterThan(0)
    const full={health:50,reserve:RESERVE_CAPS,enemiesAlive:3,objectiveDist:10,allyHurt:true,squadHolding:false}
    expect(canUseInteract('ammo-crate',full).allowed).toBe(false)
    expect(canUseInteract('ammo-crate',{...full,reserve:[80,350,256,128,0]}).allowed).toBe(true)
  })
})
describe('phase35 combat reliability', () => {
  it('enemy cannot fire instantly when LOS opens (reaction time)', () => {
    let s={burstLeft:3,cd:0,reloading:0}
    for(let i=0;i<30;i++) s=burstStep(s,0.1,3,0.15,2,false).state // no target 3s
    expect(s.cd).toBeGreaterThanOrEqual(0.35)
    expect(burstStep(s,0.1,3,0.15,2,true).fire).toBe(false) // still reacting
  })
  it('burst/reload discipline unchanged under fire', () => {
    let s={burstLeft:2,cd:0,reloading:0}; let shots=0
    for(let i=0;i<100;i++){ const r=burstStep(s,0.05,2,0.15,1,true); s=r.state; if(r.fire)shots++ }
    expect(shots).toBeGreaterThan(2); expect(shots).toBeLessThan(20)
  })
  it('spread: ADS < hip < moving < sprinting; crouch steadies', () => {
    expect(spreadFactor(true,false,false,false)).toBeLessThan(spreadFactor(false,false,false,false))
    expect(spreadFactor(false,false,false,true)).toBeGreaterThan(1)
    expect(spreadFactor(false,false,true,true)).toBeGreaterThan(spreadFactor(false,false,false,true))
    expect(spreadFactor(false,true,false,false)).toBeLessThan(1)
  })
})
