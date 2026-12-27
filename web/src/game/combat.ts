// Phase 18 combat overhaul: pure logic (unit-tested, no Three.js).
export interface WeaponRegistryEntry {
  id:string; name:string; faction:'soviet'|'german'; category:'rifle'|'smg'
  fireMode:'single'|'auto'; model:string|null; audioFire:string; audioReload:string
  licence:string
}
export const WEAPON_REGISTRY: WeaponRegistryEntry[] = [
  { id:'mosin', name:'Mosin-Nagant', faction:'soviet', category:'rifle', fireMode:'single',
    model:'mosin_viewmodel.glb', audioFire:'mosin_fire.ogg', audioReload:'mosin_reload.ogg',
    licence:'UNKNOWN — owner upload, excluded from release-safe build' },
  { id:'ppsh', name:'PPSh-41', faction:'soviet', category:'smg', fireMode:'auto',
    model:null, audioFire:'ppsh_fire.ogg', audioReload:'ppsh_reload.ogg',
    licence:'audio UNKNOWN — owner upload; viewmodel original procedural' },
  { id:'mp40', name:'MP 40 (captured)', faction:'german', category:'smg', fireMode:'auto',
    model:'mp40.glb', audioFire:'german_rifle_fire.ogg', audioReload:'ppsh_reload.ogg',
    licence:'UNKNOWN — owner upload, excluded from release-safe build' },
]
export const AUDIO_REGISTRY = [
  { id:'mosin_fire', file:'mosin_fire.ogg', use:'Mosin fire (player + allies)', licence:'UNKNOWN owner upload' },
  { id:'ppsh_fire', file:'ppsh_fire.ogg', use:'PPSh fire', licence:'UNKNOWN owner upload' },
  { id:'german_rifle_fire', file:'german_rifle_fire.ogg', use:'Enemy rifle / MP40 fire', licence:'UNKNOWN owner upload' },
  { id:'mosin_reload', file:'mosin_reload.ogg', use:'Mosin reload (trimmed 2.6s)', licence:'UNKNOWN owner upload' },
  { id:'ppsh_reload', file:'ppsh_reload.ogg', use:'PPSh/MP40 reload', licence:'UNKNOWN owner upload' },
  { id:'dry_fire', file:'dry_fire.ogg', use:'Empty magazine click', licence:'UNKNOWN owner upload' },
  { id:'distant_artillery', file:'distant_artillery.ogg', use:'Distant artillery ambience loop', licence:'UNKNOWN owner upload' },
] as const

export interface AllyDef { id:string; name:string; role:string; model:string|null; licence:string }
export const SQUAD: AllyDef[] = [
  { id:'volkov', name:'Pvt. Volkov', role:'Red Army rifleman (male)', model:'soviet_teammate.glb',
    licence:'CC0 1.0 mint.gg WWII Soldier per Godot integration report' },
  { id:'zorynka', name:'Zorynka', role:'Red Army sentinel (female)', model:'red_star_sentinel.glb',
    licence:'UNKNOWN — owner upload, procedural replacement in release-safe build' },
]

/** Ally follow target: offset behind/side of player, facing player yaw. */
export function allyFollowTarget(px:number,pz:number,yaw:number,side:number){
  const back=3.2, lat=side*2.1
  return { x:px+Math.sin(yaw)*back+Math.cos(yaw)*lat,
           z:pz+Math.cos(yaw)*back-Math.sin(yaw)*lat }
}
/** Move ally toward target; returns new pos + whether moving. Speed capped. */
export function allyStep(x:number,z:number,tx:number,tz:number,dt:number,speed=4.6){
  const dx=tx-x, dz=tz-z, d=Math.hypot(dx,dz)
  if(d<0.35) return {x,z,moving:false,dist:d}
  if(d>18) return {x:tx,z:tz,moving:true,dist:d} // rejoin teleport, never stuck forever
  const step=Math.min(d,speed*dt)
  return { x:x+dx/d*step, z:z+dz/d*step, moving:true, dist:d }
}
/** Friendly fire protection: player/ally shots never damage allies. */
export function canDamage(shooter:'player'|'ally'|'enemy',target:'player'|'ally'|'enemy'){
  if(shooter==='enemy') return target!=='enemy'
  return target==='enemy'
}

export interface AircraftState { hp:number; state:'incoming'|'attack'|'smoking'|'crashing'|'gone' }
export function aircraftDamage(a:AircraftState,dmg:number):AircraftState{
  if(a.state==='gone'||a.state==='crashing') return a
  const hp=Math.max(0,a.hp-dmg)
  return { hp, state: hp<=0?'crashing':hp<45?'smoking':a.state }
}
/** AA hit test: angular error (rad) between aim dir and target dir. */
export function aaHit(aimYaw:number,aimPitch:number,tx:number,ty:number,tz:number,gx:number,gy:number,gz:number){
  const dx=tx-gx, dy=ty-gy, dz=tz-gz, d=Math.hypot(dx,dy,dz)||1
  const aim=[-Math.sin(aimYaw)*Math.cos(aimPitch),Math.sin(aimPitch),-Math.cos(aimYaw)*Math.cos(aimPitch)]
  const dot=(aim[0]*dx+aim[1]*dy+aim[2]*dz)/d
  return { hit:dot>0.9965, dot, dist:d } // ~4.8 degree cone, flak burst
}
export const AIRCRAFT_MISSIONS=[1,5,6,7] as const
export function aircraftInMission(id:number){ return (AIRCRAFT_MISSIONS as readonly number[]).includes(id) }
