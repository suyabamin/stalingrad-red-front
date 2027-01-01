// Phase 20 — professional experience layer: pure, testable presentation
// data/logic (mission identity, enemy roles, interactables, intros).
// Historical framing stays DOCUMENTED / INSPIRED / FICTIONAL per briefing;
// dates/locations below are broad documented context, layouts compressed.

export interface MissionPresentation {
  date: string; location: string; unit: string; accent: string
  tagline: string; intro: string[]; ambience: AmbienceProfile
}
export type AmbienceProfile = 'river'|'streets'|'house'|'factory'|'steppe'|'summit'|'pavlov'|'airfield'

export const MISSION_PRESENTATION: Record<number, MissionPresentation> = {
  1:{date:'September 1942',location:'Volga west bank landing',unit:'62nd Army crossing party',accent:'#7fb2c9',
     tagline:'Cross the river. Hold the bank. Enter the burning city.',
     intro:['The Volga is black under shellfire.','Barges grind into the west bank — the city is already burning.','Volkov, Zorynka: with me. We take the jetty first.'],ambience:'river'},
  2:{date:'October 1942',location:'Ruined central streets',unit:'62nd Army assault group',accent:'#c9a86a',
     tagline:'Every street is a front line. Every doorway, a firing slit.',
     intro:['The tram lines run nowhere now.','German strongpoints hold the courtyard ahead.','Use the alley if the street is too hot.'],ambience:'streets'},
  3:{date:'October 1942',location:'Contested apartment house',unit:'62nd Army house garrison',accent:'#b08a6a',
     tagline:'Floor by floor. Room by room. Stairwell by stairwell.',
     intro:['They hold the upper floors. We hold the breach.','East stair first — watch the landings.','No floor is safe until it is cleared.'],ambience:'house'},
  4:{date:'October 1942',location:'Factory district (Red October reference)',unit:'62nd Army factory detachment',accent:'#d08a4e',
     tagline:'Halls, furnaces and railway sidings — fought over metre by metre.',
     intro:['The factory still stands, and so does its garrison.','Gate yard first, then the production hall.','Mind the siding — armour died there before us.'],ambience:'factory'},
  5:{date:'19 November 1942',location:'North-west flank, open steppe',unit:'Operation Uranus spearhead',accent:'#a9c6d8',
     tagline:'Operation Uranus: break the flank and close the ring.',
     intro:['Snow, wind, and the whole flank in front of us.','The pincers are moving. We are the tip.','Break the trench line — the ring must close.'],ambience:'steppe'},
  6:{date:'January 1943',location:'Mamayev Kurgan summit (reference)',unit:'62nd Army summit strongpoint',accent:'#c0392b',
     tagline:'Hold the height. Stalingrad holds with you.',
     intro:['The height has changed hands too many times.','Today it stays ours.','Sandbags, wire, and no step back.'],ambience:'summit'},
  7:{date:'Sep–Nov 1942',location:"Pavlov's House vicinity (slice)",unit:'House garrison — QA slice',accent:'#8fae7a',
     tagline:'Vertical slice: one house, one square, one garrison.',
     intro:['A four-storey house by the square.','They came for it again and again.','Hold the frontage.'],ambience:'pavlov'},
  8:{date:'January 1943',location:'Soviet airfield strip (inspired)',unit:'Soviet fighter regiment — Yak',accent:'#7ab8d4',
     tagline:'Take their fighter. Own their sky. Land it home.',
     intro:['Your Soviet Yak, fuelled and armed on the strip.','E to climb in — W throttle, mouse steer, A/D bank.','Two waves of Bf 109s inbound. Wingmen Orlov and Petrov cover you.'],ambience:'airfield'},
}
export const presentationFor=(missionId:number):MissionPresentation=>MISSION_PRESENTATION[missionId]??MISSION_PRESENTATION[1]

// ---- Enemy roles (Phase 20): deterministic per objective spawn index ----
export type EnemyRole='rifleman'|'assault'|'marksman'|'officer'
export interface RoleDef{role:EnemyRole;label:string;hp:number;burst:number;interval:number;reload:number;
  damage:[number,number];range:number;hitBonus:number;speed:number;cap:number;armband:number}
export const ENEMY_ROLES:Record<EnemyRole,RoleDef>={
  rifleman:{role:'rifleman',label:'Rifleman',hp:100,burst:1,interval:1.15,reload:2.7,damage:[5,10],range:58,hitBonus:0,speed:2.0,cap:0x3f4638,armband:0x6b6250},
  assault:{role:'assault',label:'Assault (MP40)',hp:95,burst:4,interval:0.13,reload:2.1,damage:[3,7],range:42,hitBonus:0.03,speed:2.5,cap:0x333a2e,armband:0x8a3324},
  marksman:{role:'marksman',label:'Marksman',hp:85,burst:1,interval:2.3,reload:3.2,damage:[10,16],range:72,hitBonus:0.16,speed:1.5,cap:0x2c332a,armband:0x3a5a7c},
  officer:{role:'officer',label:'Officer',hp:130,burst:2,interval:0.5,reload:2.4,damage:[5,9],range:52,hitBonus:0.06,speed:1.8,cap:0x22261f,armband:0xc9a86a},
}
/** Deterministic composition: first spawn of later objectives is an officer,
 * every 3rd an assault, last spawn (obj>=2) a marksman, rest riflemen. */
export function enemyRoleFor(objectiveIdx:number,spawnIdx:number,spawnCount:number):EnemyRole{
  if(objectiveIdx>=1&&spawnIdx===0) return 'officer'
  if(objectiveIdx>=1&&spawnIdx===spawnCount-1&&spawnCount>=4) return 'marksman'
  if(spawnIdx%3===1) return 'assault'
  return 'rifleman'
}
/** Officer presence steadies nearby enemies (small accuracy bonus). */
export const officerAuraBonus=(officerAliveNear:boolean)=>officerAliveNear?0.05:0

// ---- Environmental interactables (Phase 20) ----
export type InteractKind='field-dressing'|'ammo-crate'|'field-radio'|'field-phone'
export interface InteractDef{kind:InteractKind;x:number;z:number;y?:number;label:string;cooldown:number}
const I=(kind:InteractKind,x:number,z:number,label:string,cooldown=0,y=0):InteractDef=>({kind,x,z,label,cooldown,y})
/** Same readable spots every mission (near spawn / mid / late), themed label. */
export function interactablesFor(theme:string):InteractDef[]{
  const radioLabel=theme==='factory'?'field radio — call artillery on current objective'
    :theme==='encirclement'?'field radio — call artillery on current objective'
    :'field radio — call artillery on current objective'
  return [
    I('field-dressing',-3.2,4,'field dressing — restore health'),
    I('ammo-crate',3.4,-16,'ammo crate — refill reserve ammunition'),
    I('field-radio',-8.6,-38,radioLabel,45),
    I('field-phone',8.6,-58,'field phone — squad regroup + heal allies',30),
    I('ammo-crate',-4,-72,'ammo crate — refill reserve ammunition'),
  ]
}
export interface InteractResult{health:number;reserve:[number,number,number,number,number];allyHeal:number;artillery:boolean;notice:string}
/** Pure effect resolution; Game applies it. Artillery only with enemies up. */
export function resolveInteract(kind:InteractKind,health:number,reserve:[number,number,number,number,number],enemiesAlive:number):InteractResult{
  const r=[...reserve] as [number,number,number,number,number]
  switch(kind){
    case 'field-dressing': return {health:Math.min(100,health+55),reserve:r,allyHeal:0,artillery:false,notice:'Field dressing applied — health restored.'}
    case 'ammo-crate': r[0]+=15;r[1]+=105;r[2]+=64;r[3]+=32;r[4]=(r[4]??0)+30 // Phase35: C96 included
      return {health,reserve:r,allyHeal:0,artillery:false,notice:'Reserve ammunition refilled.'}
    case 'field-radio': return {health,reserve:r,allyHeal:0,artillery:enemiesAlive>0,
      notice:enemiesAlive>0?'Artillery called on the objective position!':'Radio: no target — objective area clear.'}
    case 'field-phone': return {health,reserve:r,allyHeal:45,artillery:false,notice:'Squad regrouped — Volkov & Zorynka patched up.'}
  }
}
export const nearestInteractable=(list:InteractDef[],usedAt:Map<number,number>,now:number,
  px:number,py:number,pz:number,maxDist=2.6):{def:InteractDef;index:number;readyIn:number}|null=>{
  let best:{def:InteractDef;index:number;readyIn:number}|null=null; let bd=maxDist
  list.forEach((def,index)=>{ const d=Math.hypot(px-def.x,py-(def.y??0),pz-def.z)
    if(d<bd){ bd=d; const readyIn=Math.max(0,(usedAt.get(index)??-1e9)+def.cooldown-now); best={def,index,readyIn} } })
  return best
}

// ---- Skippable mission intro (Phase 20) ----
export const INTRO_LINE_MS=2400
export const introLineAt=(lines:string[],elapsedMs:number):number=>
  Math.min(lines.length-1,Math.floor(Math.max(0,elapsedMs)/INTRO_LINE_MS))
export const introDone=(lines:string[],elapsedMs:number):boolean=>elapsedMs>=lines.length*INTRO_LINE_MS

// ---- Ambience profiles (Phase 20): wind + distant battle character ----
export interface AmbienceDef{windGain:number;windFreq:number;artilleryEvery:[number,number];artilleryGain:number}
export const AMBIENCE:Record<AmbienceProfile,AmbienceDef>={
  river:{windGain:0.20,windFreq:520,artilleryEvery:[9,18],artilleryGain:0.10},
  streets:{windGain:0.12,windFreq:380,artilleryEvery:[7,14],artilleryGain:0.13},
  house:{windGain:0.06,windFreq:260,artilleryEvery:[12,22],artilleryGain:0.07},
  factory:{windGain:0.10,windFreq:340,artilleryEvery:[6,12],artilleryGain:0.15},
  steppe:{windGain:0.30,windFreq:700,artilleryEvery:[10,20],artilleryGain:0.09},
  summit:{windGain:0.24,windFreq:620,artilleryEvery:[5,11],artilleryGain:0.16},
  pavlov:{windGain:0.13,windFreq:400,artilleryEvery:[8,15],artilleryGain:0.12},
  airfield:{windGain:0.26,windFreq:660,artilleryEvery:[10,20],artilleryGain:0.08},
}
