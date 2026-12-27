export interface WeaponDef { id:string; name:string; damage:number; fireInterval:number; mag:number; reserve:number; reloadTime:number; auto:boolean; spread:number; adsFov:number }
export const WEAPONS: WeaponDef[] = [
  { id:'mosin', name:'Mosin-Nagant', damage:80, fireInterval:1.15, mag:5, reserve:40, reloadTime:2.6, auto:false, spread:0.0015, adsFov:38 },
  { id:'ppsh', name:'PPSh-41', damage:18, fireInterval:0.085, mag:35, reserve:175, reloadTime:2.2, auto:true, spread:0.016, adsFov:55 },
]
export interface ObjectiveDef { text:string; x:number; z:number; enemies:number }
export interface MissionDef { id:number; title:string; briefing:string; theme:'river'|'streets'|'house'|'factory'|'encirclement'|'final'; sky:number; fog:number; ground:number; objectives:ObjectiveDef[] }
const O=(text:string,x:number,z:number,enemies:number):ObjectiveDef=>({text,x,z,enemies})
export const MISSIONS: MissionDef[] = [
 { id:1,title:'Across the Volga',theme:'river',sky:0x8fb4c9,fog:0xa8bfc9,ground:0x6b6248,briefing:'INSPIRED — Cross the landing, reach the bank defences and push into the ruined city edge.',objectives:[O('Reach the landing point',0,-18,2),O('Clear the bank defences',-8,-42,3),O('Advance to the city edge',6,-66,3)] },
 { id:2,title:'The Ruined Streets',theme:'streets',sky:0x9db3bd,fog:0xb0b6b0,ground:0x5d5648,briefing:'INSPIRED — Fight street to street through the destroyed blocks. Use rubble and sandbags as cover.',objectives:[O('Enter the ruined street',0,-20,3),O('Clear the tram crossing',10,-45,4),O('Secure the far barricade',-6,-70,4)] },
 { id:3,title:'House of Resistance',theme:'house',sky:0x93a7b4,fog:0xa9ada6,ground:0x5a5145,briefing:'FICTIONAL building, INSPIRED context — Clear the contested house room by room.',objectives:[O('Breach the ground floor',0,-22,3),O('Clear the stairwell',8,-46,4),O('Hold the upper floor',-4,-68,4)] },
 { id:4,title:'Factory District',theme:'factory',sky:0x8ea3ad,fog:0xa3a49c,ground:0x55504a,briefing:'INSPIRED — Push through the factory halls, machinery and railway yard.',objectives:[O('Enter the factory yard',0,-20,3),O('Clear the production hall',-10,-46,4),O('Secure the railway siding',8,-70,5)] },
 { id:5,title:'Encirclement',theme:'encirclement',sky:0xa7b8c2,fog:0xb4bab2,ground:0x66604e,briefing:'INSPIRED by Operation Uranus context — Break the trench line as the battlefield changes around you.',objectives:[O('Cross the open ground',0,-22,4),O('Break the trench line',-8,-48,4),O('Reach the rally point',6,-72,5)] },
 { id:6,title:'The Final Stand',theme:'final',sky:0xb0a89b,fog:0xb8b0a2,ground:0x5e564a,briefing:'FICTIONAL finale, INSPIRED context — Hold the strongpoint and finish the campaign.',objectives:[O('Man the sandbag line',0,-20,4),O('Repel the assault',10,-46,5),O('Hold the strongpoint',0,-70,6)] },
]
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export function damageFalloff(damage:number,distance:number){ return distance<=30?damage:Math.max(damage*0.4,damage-(distance-30)*0.8) }

export const SPEEDS={walk:3.2,sprint:5.2,crouch:1.8,jump:4.5,gravity:9.81}
