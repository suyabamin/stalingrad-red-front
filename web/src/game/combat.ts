// Phase 18 combat overhaul: pure logic (unit-tested, no Three.js).
export interface WeaponRegistryEntry {
  id:string; name:string; faction:'soviet'|'german'; category:'rifle'|'smg'|'pistol'
  fireMode:'single'|'auto'; model:string|null; audioFire:string; audioReload:string
  licence:string
}
export const WEAPON_REGISTRY: WeaponRegistryEntry[] = [
  { id:'mosin', name:'Mosin-Nagant', faction:'soviet', category:'rifle', fireMode:'single',
    model:'mosin_viewmodel.glb', audioFire:'mosin_fire.ogg', audioReload:'mosin_reload.ogg',
    licence:'UNKNOWN — owner upload, excluded from release-safe build' },
  { id:'ppsh', name:'PPSh-41', faction:'soviet', category:'smg', fireMode:'auto',
    model:'ppsh41.glb', audioFire:'ppsh_fire.ogg', audioReload:'ppsh_reload.ogg',
    licence:'model CC-BY-4.0 J.AkioHonda WW2 Low Poly Weapons Pack (Phase22 extract); audio UNKNOWN' },
  { id:'mp40', name:'MP 40 (captured)', faction:'german', category:'smg', fireMode:'auto',
    model:'mp40.glb', audioFire:'german_rifle_fire.ogg', audioReload:'ppsh_reload.ogg',
    licence:'UNKNOWN — owner upload, excluded from release-safe build' },
  { id:'tt33', name:'TT-33', faction:'soviet', category:'pistol', fireMode:'single',
    model:'tt33.glb', audioFire:'german_rifle_fire.ogg', audioReload:'ppsh_reload.ogg',
    licence:'model CC-BY-4.0 J.AkioHonda WW2 Low Poly Weapons Pack (Phase22 extract)' },
  { id:'c96', name:'Mauser C96 (captured)', faction:'german', category:'pistol', fireMode:'single',
    model:'mauser_c96.glb', audioFire:'german_rifle_fire.ogg', audioReload:'ppsh_reload.ogg',
    licence:'model CC-BY-4.0 J.AkioHonda WW2 Low Poly Weapons Pack (Phase22 extract); audio UNKNOWN' },
]
/** Phase23 weapon audit: registry ids must match playable weapon ids,
 * every entry needs model+audio+licence, pistols are single-fire. */
export function weaponAudit(playableIds:string[]){
  const ids=WEAPON_REGISTRY.map(w=>w.id)
  return { ids, missing:playableIds.filter(id=>!ids.includes(id)),
    extra:ids.filter(id=>!playableIds.includes(id)),
    incomplete:WEAPON_REGISTRY.filter(w=>!w.model||!w.audioFire||!w.licence).map(w=>w.id),
    pistolAuto:WEAPON_REGISTRY.filter(w=>w.category==='pistol'&&w.fireMode!=='single').map(w=>w.id) }
}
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
export const AIRCRAFT_MISSIONS=[1,5,6,7,8] as const
export function aircraftInMission(id:number){ return (AIRCRAFT_MISSIONS as readonly number[]).includes(id) }

// ---------- Phase 19: professional combat polish (pure logic) ----------
export interface Vec3 { x:number; y:number; z:number }
export interface Box3Like { minX:number; maxX:number; minY:number; maxY:number; minZ:number; maxZ:number }
/** Segment vs AABB (slab test). Used for LOS so placed-asset colliders and
 * walls block shots even when their mesh is a merged/grouped model, and so
 * low cover (below both eye lines) correctly does NOT block. */
export function segmentIntersectsBox(a:Vec3,b:Vec3,box:Box3Like):boolean{
  let tmin=0.02, tmax=0.98
  for(const ax of ['x','y','z'] as const){
    const lo=ax==='x'?box.minX:ax==='y'?box.minY:box.minZ
    const hi=ax==='x'?box.maxX:ax==='y'?box.maxY:box.maxZ
    const d=b[ax]-a[ax]
    if(Math.abs(d)<1e-9){ if(a[ax]<lo||a[ax]>hi) return false; continue }
    let t1=(lo-a[ax])/d, t2=(hi-a[ax])/d
    if(t1>t2){ const t=t1; t1=t2; t2=t }
    tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2)
    if(tmin>tmax) return false
  }
  return true
}
export function losClear(a:Vec3,b:Vec3,boxes:Box3Like[]):boolean{
  return !boxes.some(box=>segmentIntersectsBox(a,b,box))
}
/** Nearest candidate with clear LOS (fixes picking a walled-off nearest). */
export function nearestVisible<T extends {pos:Vec3}>(from:Vec3,cands:T[],boxes:Box3Like[],maxDist:number):T|undefined{
  let best:T|undefined, bd=maxDist
  for(const c of cands){ const d=Math.hypot(c.pos.x-from.x,c.pos.y-from.y,c.pos.z-from.z)
    if(d<bd&&losClear(from,c.pos,boxes)){ bd=d; best=c } }
  return best
}
/** Cover candidate scoring: prefer a nearby point whose eye line to the
 * threat is blocked by a tall collider, without running far. */
export function coverScore(cand:Vec3,threat:Vec3,from:Vec3,boxes:Box3Like[]):number{
  const travel=Math.hypot(cand.x-from.x,cand.z-from.z)
  const blocked=!losClear(cand,threat,boxes)
  const distThreat=Math.hypot(cand.x-threat.x,cand.z-threat.z)
  return (blocked?100:0)-travel*4+(distThreat>9&&distThreat<34?12:0)
}
export function pickCover(from:Vec3,threat:Vec3,boxes:Box3Like[]):Vec3{
  let best=from, bs=-Infinity
  const consider=(cand:Vec3)=>{
    if(boxes.some(b=>cand.x>b.minX-0.4&&cand.x<b.maxX+0.4&&cand.z>b.minZ-0.4&&cand.z<b.maxZ+0.4&&b.maxY>cand.y-1.2)) return
    const sc=coverScore(cand,threat,from,boxes); if(sc>bs){ bs=sc; best=cand } }
  // points directly behind tall colliders, away from the threat
  for(const b of boxes){ if(b.maxY<1.3) continue
    const cx=(b.minX+b.maxX)/2, cz=(b.minZ+b.maxZ)/2
    const dx=cx-threat.x, dz=cz-threat.z, d=Math.hypot(dx,dz)||1
    if(d>40) continue
    const back=Math.max(b.maxX-b.minX,b.maxZ-b.minZ)/2+0.85
    for(const lat of [0,-1.4,1.4])
      consider({x:cx+dx/d*back-dz/d*lat,y:from.y,z:cz+dz/d*back+dx/d*lat}) }
  for(let i=0;i<12;i++){ const ang=i/12*Math.PI*2
    for(const r of [2.2,3.8]){ const cand={x:from.x+Math.cos(ang)*r,y:from.y,z:from.z+Math.sin(ang)*r}
      consider(cand) } }
  return best
}
/** Steering waypoint: if direct path is blocked, go via a side offset. */
export function steerWaypoint(from:Vec3,to:Vec3,boxes:Box3Like[],side=1):Vec3{
  if(losClear({x:from.x,y:from.y+1,z:from.z},{x:to.x,y:to.y+1,z:to.z},boxes)) return to
  const dx=to.x-from.x, dz=to.z-from.z, d=Math.hypot(dx,dz)||1
  const px=-dz/d*side, pz=dx/d*side
  for(const off of [3,5.5,-3,-5.5]){
    const wp={x:from.x+dx*0.45+px*off,y:to.y,z:from.z+dz*0.45+pz*off}
    if(losClear({x:from.x,y:from.y+1,z:from.z},{x:wp.x,y:wp.y+1,z:wp.z},boxes)) return wp
  }
  return to
}

// Weapon feel: per-weapon viewmodel placement + recoil + reload staging.
export interface WeaponFeel { hip:[number,number,number]; ads:[number,number,number];
  recoilKick:number; recoilSide:number; recover:number; sway:number; bob:number; switchTime:number }
export const WEAPON_FEEL:Record<string,WeaponFeel>={
  mosin:{ hip:[0.17,-0.145,-0.48], ads:[0,-0.115,-0.42], recoilKick:1.0, recoilSide:0.25, recover:5.2, sway:0.6, bob:0.7, switchTime:0.55 },
  ppsh:{ hip:[0.16,-0.14,-0.46], ads:[0,-0.125,-0.4], recoilKick:0.34, recoilSide:0.5, recover:9, sway:1, bob:1, switchTime:0.42 },
  mp40:{ hip:[0.15,-0.135,-0.44], ads:[0,-0.12,-0.4], recoilKick:0.3, recoilSide:0.42, recover:10, sway:1.05, bob:1.05, switchTime:0.4 },
  tt33:{ hip:[0.14,-0.12,-0.4], ads:[0,-0.105,-0.36], recoilKick:0.55, recoilSide:0.35, recover:8, sway:1.15, bob:1.15, switchTime:0.34 },
  c96:{ hip:[0.14,-0.12,-0.41], ads:[0,-0.108,-0.37], recoilKick:0.48, recoilSide:0.3, recover:8.5, sway:1.1, bob:1.1, switchTime:0.36 },
}
/** Recoil spring: impulse on shot, exponential recovery. Returns offset. */
export function stepRecoil(offset:number,vel:number,dt:number,recover:number){
  const acc=-offset*recover*recover-vel*recover*1.6
  const v=vel+acc*dt, o=offset+v*dt
  return { offset:Math.abs(o)<0.0005&&Math.abs(v)<0.005?0:o, vel:v }
}
export type ReloadStage='start'|'mag-out'|'mag-in'|'bolt'|'done'
export function reloadStage(progress:number):ReloadStage{
  return progress<0.08?'start':progress<0.42?'mag-out':progress<0.72?'mag-in':progress<0.96?'bolt':'done'
}
/** Viewmodel pose during reload: dip + cant, deepest at mag-out. */
export function reloadPose(progress:number){
  const dip=Math.sin(Math.PI*Math.min(1,Math.max(0,progress)))
  return { y:-0.09*dip, pitch:-0.62*dip, roll:0.38*dip, z:0.05*dip }
}
/** Weapon switch: lower (0..0.5), swap at midpoint, raise (0.5..1). */
export function switchPose(progress:number){
  const p=Math.min(1,Math.max(0,progress))
  return { dip:Math.sin(Math.PI*p), swap:p>=0.5 }
}
// Enemy burst/reload discipline.
export interface BurstState { burstLeft:number; cd:number; reloading:number }
export function burstStep(s:BurstState,dt:number,burstSize:number,interval:number,reloadTime:number,canFire:boolean){
  const next={...s}; let fire=false
  if(next.reloading>0){ next.reloading-=dt; if(next.reloading<=0) next.burstLeft=burstSize; return {state:next,fire} }
  next.cd-=dt
  // Phase35 reaction time: without a visible target the cooldown cannot
  // drain to zero, so an enemy never fires the instant LOS opens.
  if(!canFire) next.cd=Math.max(next.cd,0.35)
  if(canFire&&next.cd<=0&&next.burstLeft>0){ fire=true; next.burstLeft--; next.cd=interval
    if(next.burstLeft<=0) next.reloading=reloadTime }
  return {state:next,fire}
}
// AA gun sequence: idle -> manned -> firing -> (overheat|reload) -> exit.
export type AAState='idle'|'manned'|'firing'|'overheated'|'reloading'
export interface AAGun { state:AAState; ammo:number; heat:number }
export const AA_MAG=60
export function aaStep(g:AAGun,dt:number,trigger:boolean):{gun:AAGun;fire:boolean}{
  const next={...g}; let fire=false
  next.heat=Math.max(0,next.heat-dt*(next.state==='overheated'?0.22:0.1))
  if(next.state==='overheated'&&next.heat<=0.25) next.state='manned'
  if(next.state==='reloading'){ next.heat=0; return {gun:next,fire} }
  if(trigger&&(next.state==='manned'||next.state==='firing')&&next.ammo>0&&next.heat<1){
    fire=true; next.ammo--; next.heat=Math.min(1,next.heat+0.045); next.state='firing'
    if(next.heat>=1) next.state='overheated'
    else if(next.ammo<=0) next.state='reloading'
  } else if(next.state==='firing') next.state='manned'
  return {gun:next,fire}
}
export function aaReloadDone(g:AAGun):AAGun{ return {state:'manned',ammo:AA_MAG,heat:0} }
/** Phase35 spread discipline: ADS tightens, crouch steadies, sprinting
 * and moving widen — firing on the sprint is possible but inaccurate. */
export function spreadFactor(ads:boolean,crouch:boolean,sprint:boolean,moving:boolean){
  return (ads?0.35:1)*(crouch?0.7:1)*(sprint&&moving?2.6:moving?1.5:1)
}
/** Objective bearing relative to camera yaw, for HUD direction arrow. */
export function relativeBearing(px:number,pz:number,yaw:number,tx:number,tz:number){
  const world=Math.atan2(-(tx-px),-(tz-pz)) // yaw convention: forward=(-sin,-cos)
  let rel=-(world-yaw) // screen convention: + = target to the right
  while(rel>Math.PI)rel-=Math.PI*2; while(rel<-Math.PI)rel+=Math.PI*2
  return rel
}
/** Stereo pan from relative bearing (-1 left .. 1 right). */
export function panForBearing(rel:number){ return Math.max(-0.85,Math.min(0.85,Math.sin(rel))) }

// ---------- Phase 36: audio/feedback edge-case contracts ----------
/** Per-weapon recorded-audio routing: every playable weapon has an
 * explicit fire sample + gain/rate so pistols do not sound like rifles. */
export const WEAPON_AUDIO:Record<string,{fire:string;gain:number;rate:number;reload:string}> = {
  mosin:{fire:'mosin_fire',gain:0.9,rate:1,reload:'mosin_reload'},
  ppsh:{fire:'ppsh_fire',gain:0.6,rate:1,reload:'ppsh_reload'},
  mp40:{fire:'german_rifle_fire',gain:0.55,rate:1.12,reload:'ppsh_reload'},
  tt33:{fire:'german_rifle_fire',gain:0.5,rate:1.35,reload:'ppsh_reload'},
  c96:{fire:'german_rifle_fire',gain:0.52,rate:1.25,reload:'ppsh_reload'},
}
export function weaponAudio(id:string){ return WEAPON_AUDIO[id] ?? WEAPON_AUDIO.mosin }
/** Phase42: pack models lie along +X; yaw so muzzle points forward (-Z).
 * MP40 was 0 and pointed sideways in owner playtest. */
export const VIEWMODEL_YAW:Record<string,number>={mosin:0,ppsh:Math.PI/2,mp40:Math.PI/2,tt33:Math.PI/2,c96:Math.PI/2}
export function viewmodelYaw(id:string){ return VIEWMODEL_YAW[id]??0 }
/** Recorded reload is the original sound: never layer synth stage
 * tones over it. Synth stages only when no recording loaded. */
export function reloadStageAudible(recorded:boolean){ return !recorded }
/** Phase42 aircraft circuit: ~26 m/s (was ~8, looked like floating),
 * bank into the turn, gentle altitude. Pure for tests. */
export function planeCircuit(t:number){
  const a=t*0.45, r=58
  return { x:Math.sin(a)*r, y:32+Math.sin(t*0.5)*3, z:-48+Math.cos(a)*r,
    speed:r*0.45, bank:0.5, propSpeed:70 }
}
/** HUD React state at ~15Hz, not every frame (lag on UHD 620);
 * urgent flashes still go through immediately. */
export function hudDue(acc:number,urgent:boolean){ return urgent||acc>=1/15 }
/** Voice cap: repeated sounds (auto fire, many enemies) never stack
 * unbounded WebAudio sources. */
export function canStartVoice(activeForId:number,activeTotal:number){
  return activeForId<6 && activeTotal<24
}
export function clampVolume(v:number){ return Math.max(0,Math.min(1,Number.isFinite(v)?v:0.8)) }
/** Empty-magazine behaviour: reload only if reserve exists; otherwise
 * a clear no-ammo state instead of dry-click spam + futile reload. */
export function dryFireAction(ammo:number,reserve:number):'fire'|'reload'|'no-ammo'{
  if(ammo>0) return 'fire'
  return reserve>0?'reload':'no-ammo'
}
/** Kill feedback is stronger/longer than a plain hit, exactly once. */
export function hitmarkDuration(killed:boolean){ return killed?0.32:0.18 }
