import { describe,it,expect } from 'vitest'
import { segmentIntersectsBox,losClear,nearestVisible,pickCover,steerWaypoint,
  WEAPON_FEEL,stepRecoil,reloadStage,reloadPose,switchPose,burstStep,aaStep,aaReloadDone,
  relativeBearing,panForBearing,AA_MAG,type AAGun } from './combat'
import { MISSIONS,WEAPONS } from './data'
import { aircraftInMission } from './combat'

const wall={minX:-1,maxX:1,minY:0,maxY:3,minZ:-6,maxZ:-5}
const lowCover={minX:-2,maxX:2,minY:0,maxY:1.1,minZ:-6,maxZ:-5}

describe('phase19 LOS / cover (no wall shots)',()=>{
  it('tall wall blocks, low cover below eye line does not',()=>{
    const a={x:0,y:1.5,z:0}, b={x:0,y:1.5,z:-12}
    expect(segmentIntersectsBox(a,b,wall)).toBe(true)
    expect(losClear(a,b,[wall])).toBe(false)
    expect(losClear(a,b,[lowCover])).toBe(true)
    expect(losClear(a,{x:6,y:1.5,z:-12},[wall])).toBe(true)
  })
  it('nearestVisible skips walled-off nearest enemy',()=>{
    const from={x:0,y:1.5,z:0}
    const hidden={pos:{x:0,y:1.4,z:-10},id:'hidden'}
    const visible={pos:{x:7,y:1.4,z:-16},id:'visible'}
    expect(nearestVisible(from,[hidden,visible],[wall],50)?.id).toBe('visible')
    expect(nearestVisible(from,[hidden],[wall],50)).toBeUndefined()
  })
  it('pickCover prefers a point hidden from threat',()=>{
    const c=pickCover({x:3.5,y:1.5,z:0},{x:3.5,y:1.5,z:-14},[wall])
    expect(losClear(c,{x:3.5,y:1.5,z:-14},[wall])).toBe(false)
  })
  it('steerWaypoint routes around a blocking wall',()=>{
    const from={x:0,y:0,z:0}, to={x:0,y:0,z:-12}
    const wp=steerWaypoint(from,to,[wall],1)
    expect(wp).not.toEqual(to)
    expect(losClear({x:from.x,y:1,z:from.z},{x:wp.x,y:1,z:wp.z},[wall])).toBe(true)
    expect(steerWaypoint(from,{x:8,y:0,z:-12},[wall],1)).toEqual({x:8,y:0,z:-12})
  })
})

describe('phase19 weapon feel',()=>{
  it('every weapon has distinct hip/ads/recoil profile, ADS centred',()=>{
    for(const w of WEAPONS){ const f=WEAPON_FEEL[w.id]; expect(f).toBeTruthy()
      expect(f.ads[0]).toBe(0); expect(f.switchTime).toBeGreaterThan(0.3) }
    expect(WEAPON_FEEL.mosin.recoilKick).toBeGreaterThan(WEAPON_FEEL.ppsh.recoilKick*2)
  })
  it('recoil spring kicks then recovers to zero',()=>{
    let o=0,v=3.2
    for(let i=0;i<20;i++){ const r=stepRecoil(o,v,1/60,5.2); o=r.offset; v=r.vel }
    expect(o).toBeGreaterThan(0.05)
    for(let i=0;i<240;i++){ const r=stepRecoil(o,v,1/60,5.2); o=r.offset; v=r.vel }
    expect(Math.abs(o)).toBeLessThan(0.01)
  })
  it('reload stages + pose and switch swap midpoint',()=>{
    expect(reloadStage(0)).toBe('start'); expect(reloadStage(0.3)).toBe('mag-out')
    expect(reloadStage(0.6)).toBe('mag-in'); expect(reloadStage(0.85)).toBe('bolt')
    expect(reloadStage(1)).toBe('done')
    expect(reloadPose(0.5).y).toBeLessThan(reloadPose(0).y)
    expect(switchPose(0.4).swap).toBe(false); expect(switchPose(0.6).swap).toBe(true)
    expect(switchPose(0.5).dip).toBeGreaterThan(switchPose(0).dip)
  })
})

describe('phase19 enemy burst discipline',()=>{
  it('MP40 bursts 4 then reloads; rifle single shots; no fire without LOS flag',()=>{
    let s={burstLeft:4,cd:0,reloading:0}, shots=0
    for(let i=0;i<600;i++){ const r=burstStep(s,1/60,4,0.13,2.1,true); s=r.state; if(r.fire)shots++ }
    expect(shots).toBeGreaterThan(8); expect(shots).toBeLessThan(40)
    let s2={burstLeft:1,cd:0,reloading:0}; const r=burstStep(s2,1/60,1,1.15,2.7,false)
    expect(r.fire).toBe(false)
  })
})

describe('phase19 AA full sequence',()=>{
  it('manned -> firing -> overheat -> cool -> reload -> manned',()=>{
    let g:AAGun={state:'manned',ammo:AA_MAG,heat:0}
    let fired=0
    for(let i=0;i<40;i++){ const r=aaStep(g,0.14,true); g=r.gun; if(r.fire)fired++ }
    expect(fired).toBeGreaterThan(15)
    expect(['overheated','firing','reloading']).toContain(g.state)
    // force overheat path
    g={state:'firing',ammo:50,heat:0.99}
    g=aaStep(g,0.14,true).gun; expect(g.state).toBe('overheated')
    expect(aaStep(g,0.14,true).fire).toBe(false)
    for(let i=0;i<80;i++) g=aaStep(g,0.14,false).gun
    expect(g.state).toBe('manned')
    // empty mag -> reloading -> reload done restores
    g={state:'firing',ammo:1,heat:0}; g=aaStep(g,0.14,true).gun as typeof g
    expect(g.state).toBe('reloading'); expect(aaStep(g,0.14,true).fire).toBe(false)
    expect(aaReloadDone(g)).toEqual({state:'manned',ammo:AA_MAG,heat:0})
  })
})

describe('phase19 HUD helpers + mission validation',()=>{
  it('bearing arrow: ahead 0, behind PI, pan follows side',()=>{
    expect(Math.abs(relativeBearing(0,0,0,0,-10))).toBeLessThan(0.01)
    expect(Math.abs(Math.abs(relativeBearing(0,0,0,0,10))-Math.PI)).toBeLessThan(0.01)
    expect(panForBearing(relativeBearing(0,0,0,10,-2))).toBeGreaterThan(0.5)
    expect(panForBearing(relativeBearing(0,0,0,-10,-2))).toBeLessThan(-0.5)
  })
  it('all 7 missions: objectives in bounds, enemy counts sane, AA only where designed',()=>{
    expect(MISSIONS).toHaveLength(7)
    for(const m of MISSIONS){
      expect(m.objectives.length).toBeGreaterThanOrEqual(3)
      for(const o of m.objectives){ expect(Math.abs(o.x)).toBeLessThanOrEqual(13)
        expect(o.z).toBeLessThan(0); expect(o.z).toBeGreaterThanOrEqual(-91)
        expect(o.enemies).toBeGreaterThan(0); expect(o.enemies).toBeLessThanOrEqual(6) }
    }
    expect([1,5,6,7].every(id=>aircraftInMission(id))).toBe(true)
    expect(aircraftInMission(3)).toBe(false)
  })
})
