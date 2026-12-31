// Phase 22: per-mission graphics look (pure data + helpers, unit-tested).
// Lighting / sky / fog / exposure are tuned per battlefield so each
// mission reads differently: cold Volga dawn, grey ruined streets, dim
// house interior, smoky factory, pale snow steppe, warm Mamayev dusk.
export interface MissionLook {
  skyTop: number; skyHorizon: number; fog: number; fogNear: number; fogFar: number
  sun: number; sunIntensity: number; sunPos: [number, number, number]
  hemiSky: number; hemiGround: number; hemiIntensity: number
  exposure: number; shadowExtent: number; dust: number; clouds: number
}
export const MISSION_LOOKS: Record<string, MissionLook> = {
  river:        { skyTop:0x4f8fc9, skyHorizon:0xc4d8dc, fog:0x9fb4ba, fogNear:58, fogFar:330, sun:0xfff0d0, sunIntensity:2.05, sunPos:[55,38,-30], hemiSky:0xcfe0ec, hemiGround:0x3f3a30, hemiIntensity:0.65, exposure:1.07, shadowExtent:62, dust:140, clouds:10 },
  streets:      { skyTop:0x5d97c6, skyHorizon:0xc9cfc4, fog:0xa8ada0, fogNear:52, fogFar:310, sun:0xfff0d2, sunIntensity:2.05, sunPos:[42,58,28],  hemiSky:0xc2d2de, hemiGround:0x443e32, hemiIntensity:0.6,  exposure:1.07, shadowExtent:58, dust:220, clouds:8 },
  house:        { skyTop:0x6393b8, skyHorizon:0xbcc6b4, fog:0x98a492, fogNear:46, fogFar:290, sun:0xffecc8, sunIntensity:2.05,sunPos:[35,52,20],  hemiSky:0xb4c8d4, hemiGround:0x3e382c, hemiIntensity:0.6,  exposure:1.07, shadowExtent:52, dust:320, clouds:6 },
  factory:      { skyTop:0x548fc4, skyHorizon:0xcabfa8, fog:0xa79a86, fogNear:52, fogFar:320, sun:0xffe9c0, sunIntensity:2.05, sunPos:[-48,44,-20],hemiSky:0xbecdd2, hemiGround:0x40382c, hemiIntensity:0.65, exposure:1.07, shadowExtent:60, dust:300, clouds:7 },
  encirclement: { skyTop:0x5f9fd4, skyHorizon:0xc9d8dc, fog:0xbccdd2, fogNear:60, fogFar:340, sun:0xfff6e0, sunIntensity:2.05, sunPos:[60,34,10],  hemiSky:0xdceaf4, hemiGround:0x6e7268, hemiIntensity:0.72,  exposure:1.07, shadowExtent:66, dust:90,  clouds:12 },
  final:        { skyTop:0x7a7fb8, skyHorizon:0xe0b490, fog:0xbfa088, fogNear:54, fogFar:320, sun:0xffd9a4, sunIntensity:2.05, sunPos:[-58,26,-45],hemiSky:0xd4c2b2, hemiGround:0x453a2e, hemiIntensity:0.6,  exposure:1.07, shadowExtent:62, dust:200, clouds:9 },
  pavlov:       { skyTop:0x5b95c6, skyHorizon:0xc6cbb8, fog:0xa6aa98, fogNear:52, fogFar:310, sun:0xfff0cc, sunIntensity:2.05,sunPos:[48,50,24],  hemiSky:0xc4d6e2, hemiGround:0x423c30, hemiIntensity:0.6,  exposure:1.07, shadowExtent:58, dust:240, clouds:8 },
  airfield:     { skyTop:0x4f96cc, skyHorizon:0xc8d8d8, fog:0xa9bcc0, fogNear:64, fogFar:360, sun:0xfff2d4, sunIntensity:2.05, sunPos:[52,44,-18], hemiSky:0xd2e4ee, hemiGround:0x4a463a, hemiIntensity:0.68, exposure:1.07, shadowExtent:62, dust:120, clouds:12 },
}
export function lookFor(theme: string): MissionLook {
  return MISSION_LOOKS[theme] ?? MISSION_LOOKS.streets
}
/** Instanced detail scatter counts per quality tier (Phase 22). */
export function detailCounts(quality: 'low' | 'medium' | 'high') {
  return quality === 'high'
    ? { beams: 90, planks: 140, casings: 220, poles: 12, balloons: 3, dustScale: 1 }
    : quality === 'medium'
      ? { beams: 38, planks: 58, casings: 70, poles: 6, balloons: 2, dustScale: 0.45 }
      : { beams: 26, planks: 40, casings: 0, poles: 8, balloons: 1, dustScale: 0.35 }
}
/** Shadow map size per quality (0 = shadows off on low). */
export function shadowMapSize(quality: 'low' | 'medium' | 'high') {
  return quality === 'high' ? 2048 : quality === 'medium' ? 768 : 0
}

/** Phase23 per-theme battlefield detail: instanced prop kinds + counts.
 * Edge placement in Game keeps routes clear; counts quality-scaled. */
export function themeDetail(theme:string,quality:'low'|'medium'|'high'){
  const base:Record<string,{kind:string;color:number;count:number}[]>={
    river:[{kind:'reed',color:0x5c6b3e,count:90},{kind:'crate',color:0x6e5638,count:22},{kind:'rubble',color:0x7a7264,count:40}],
    streets:[{kind:'rubble',color:0x8a8074,count:80},{kind:'crate',color:0x6e5638,count:26},{kind:'barrel',color:0x4e5548,count:18}],
    house:[{kind:'rubble',color:0x8a8074,count:36},{kind:'crate',color:0x6e5638,count:14}],
    factory:[{kind:'barrel',color:0x5a4a38,count:30},{kind:'crate',color:0x6e5638,count:24},{kind:'rubble',color:0x7a6a58,count:44}],
    encirclement:[{kind:'rubble',color:0xb8bcb4,count:34},{kind:'crate',color:0x7a6a4e,count:18},{kind:'reed',color:0x8a8d6e,count:50}],
    final:[{kind:'rubble',color:0x8a7a68,count:70},{kind:'crate',color:0x6e5638,count:20},{kind:'barrel',color:0x4e5548,count:14}],
    pavlov:[{kind:'rubble',color:0x8a8074,count:64},{kind:'crate',color:0x6e5638,count:20},{kind:'barrel',color:0x4e5548,count:16}],
  }
  const scale=quality==='high'?1:quality==='medium'?0.65:0.35
  return (base[theme]??base.streets).map(d=>({...d,count:Math.round(d.count*scale)}))
}

/** Phase24: shadow frustum tightened on medium so the same map size
 *  gives sharper shadows near the player (UHD 620 friendly). */
export function shadowExtentFor(quality:'low'|'medium'|'high',look:MissionLook){
  return quality==='high'?look.shadowExtent:quality==='medium'?Math.round(look.shadowExtent*0.72):look.shadowExtent
}
/** Phase24 ground/road tints: darker than Phase22 so texture contrast
 *  reads instead of a washed flat plane. */
export function groundTint(theme:string){ return theme==='encirclement'?0xdde4e4:theme==='river'?0x5f5240:theme==='factory'?0x4c443c:0x655c50 }
export function roadTint(){ return 0x35322e }
/** Phase24 window glass: blue-grey reflective, never pure black. */
export const WINDOW_GLASS=0x35485a
export const WINDOW_BROKEN=0x222a30
/** Phase24 viewmodel lighting: warm fill + cool rim, cheap point lights. */
export function viewmodelLights(){ return { fill:0.85, rim:0.5 } }

/** Phase25 ground depth: each battlefield gets a distinct ground
 *  surface recipe — wet mud, cracked concrete pavement, rubble,
 *  snow — instead of one flat tinted plane everywhere. Pure data. */
export type GroundKind='mud'|'concrete'|'rubble'|'snow'|'ash'
export interface GroundProfile{
  base:string; baseTint:number; normalScale:number; roughness:number
  patches:{kind:GroundKind;count:number}[]
  /** edge terrain undulation amplitude (m); 0 = flat interior */
  relief:number
}
export function groundProfile(theme:string):GroundProfile{
  const P:Record<string,GroundProfile>={
    river:{base:'burned_ground_01',baseTint:0x4c4438,normalScale:1.35,roughness:0.82,relief:0.55,
      patches:[{kind:'mud',count:46},{kind:'rubble',count:34},{kind:'ash',count:18}]},
    streets:{base:'rubble',baseTint:0x55504a,normalScale:1.3,roughness:0.95,relief:0.35,
      patches:[{kind:'concrete',count:64},{kind:'rubble',count:44},{kind:'ash',count:22},{kind:'mud',count:14}]},
    house:{base:'rubble',baseTint:0x524a40,normalScale:1.25,roughness:0.96,relief:0.18,
      patches:[{kind:'concrete',count:36},{kind:'rubble',count:40},{kind:'ash',count:16}]},
    factory:{base:'rubble',baseTint:0x3f3a34,normalScale:1.4,roughness:0.9,relief:0.3,
      patches:[{kind:'concrete',count:72},{kind:'ash',count:30},{kind:'rubble',count:36},{kind:'mud',count:16}]},
    encirclement:{base:'rubble',baseTint:0x87969a,normalScale:1.1,roughness:0.92,relief:0.7,
      patches:[{kind:'snow',count:30},{kind:'mud',count:44},{kind:'rubble',count:30}]},
    final:{base:'burned_ground_01',baseTint:0x4a4038,normalScale:1.45,roughness:0.94,relief:0.85,
      patches:[{kind:'ash',count:40},{kind:'rubble',count:48},{kind:'mud',count:18}]},
    pavlov:{base:'rubble',baseTint:0x59534a,normalScale:1.3,roughness:0.95,relief:0.35,
      patches:[{kind:'concrete',count:58},{kind:'rubble',count:42},{kind:'ash',count:20}]},
    airfield:{base:'burned_ground_01',baseTint:0x5a5546,normalScale:1.15,roughness:0.94,relief:0.5,
      patches:[{kind:'mud',count:40},{kind:'ash',count:24},{kind:'rubble',count:26}]},
  }
  return P[theme]??P.streets
}
/** Phase25 instanced ground-detail counts per quality tier. */
export function groundDetailCounts(quality:'low'|'medium'|'high'){
  return quality==='high'
    ? {patchScale:1,mounds:64,contact:110}
    : quality==='medium'
      ? {patchScale:0.65,mounds:42,contact:72}
      : {patchScale:0.35,mounds:22,contact:38}
}
/** Phase25: a prop of height h sits grounded when its centre is at
 *  most h/2 above the surface (sunk a little reads as settled). */
export function groundedY(height:number,sink=0.18){ return height/2*(1-sink) }

/** Phase26 mission identity: owner said every mission environment
 *  looked the same. Each theme now has a signature prop kind,
 *  accent palette and weather/atmosphere note, on top of its
 *  distinct look (sky/fog/sun) and ground recipe (Phase25). */
export interface EnvIdentity{ signature:string; accent:number; secondary:number; weather:string; skyline:number }
export const ENV_IDENTITY:Record<string,EnvIdentity>={
  river:{signature:'reedbed',accent:0x5c7040,secondary:0x7d94a4,weather:'river mist',skyline:0x5f6d72},
  streets:{signature:'signboard',accent:0x9a4a34,secondary:0x3f6d6a,weather:'street dust',skyline:0x6d6258},
  house:{signature:'furniture',accent:0x7a5a3a,secondary:0x8a9a7c,weather:'interior dust',skyline:0x5d665c},
  factory:{signature:'coalpile',accent:0x2e2a28,secondary:0xb05a2c,weather:'factory smoke',skyline:0x4c423c},
  encirclement:{signature:'iceshard',accent:0xbcd8e4,secondary:0xe8f0f2,weather:'blowing snow',skyline:0x8fa4ae},
  final:{signature:'banner',accent:0x9a1f1f,secondary:0x6d5a4a,weather:'ash fall',skyline:0x5c4a42},
  pavlov:{signature:'lamp',accent:0x3f6d5a,secondary:0xc8b88a,weather:'square haze',skyline:0x66705e},
  airfield:{signature:'windsock',accent:0xd47a2e,secondary:0x7ab8d4,weather:'open sky wind',skyline:0x5d6a66},
}
export function identityFor(theme:string){ return ENV_IDENTITY[theme]??ENV_IDENTITY.streets }

/** Phase27 distinct battlefields: architecture composition, skyline
 *  silhouette profile and one readable landmark per mission, so the
 *  six battlefields differ in built form — not only tint/props.
 *  Pure data; Game builds merged boxes + a few landmark primitives
 *  outside the play corridor (|x|>=19, far end), no colliders. */
export interface Architecture{
  landmark:string; composition:string; roofline:'shed'|'pitched'|'sawtooth'|'hut'|'terrace'|'uniform'|'lowblock'
  wall:number; roof:number; heights:number[]; setback:number; width:number
}
export const ARCHITECTURE:Record<string,Architecture>={
  // low horizontal warehouses + grain silos + harbour crane
  river:{landmark:'grain silos and harbour crane',composition:'low horizontal riverfront sheds',roofline:'shed',
    wall:0x7d7466,roof:0x4c4a44,heights:[5,6,5,7,5,6],setback:24,width:15},
  // tall varied apartment facades, broken pitched roofs, corner tower
  streets:{landmark:'broken corner tower',composition:'tall varied apartment facades',roofline:'pitched',
    wall:0x8a5f4a,roof:0x3f3833,heights:[15,21,12,24,16,19],setback:23,width:11},
  // lower surrounding blocks; church spire over the contested house
  house:{landmark:'church spire',composition:'low surrounding ruined blocks',roofline:'lowblock',
    wall:0x7e6a58,roof:0x45403a,heights:[9,11,8,10,9,11],setback:25,width:12},
  // long sawtooth halls, chimney cluster, water tower
  factory:{landmark:'chimney cluster and water tower',composition:'long sawtooth factory halls',roofline:'sawtooth',
    wall:0x6e5a4c,roof:0x3a3632,heights:[10,12,10,13,10,12],setback:25,width:17},
  // open steppe: sparse low izba huts, dead trees, low hills — no city
  encirclement:{landmark:'low steppe hills and dead trees',composition:'sparse low village huts, open horizon',roofline:'hut',
    wall:0x8a7a62,roof:0x5c5148,heights:[4,5,4,4,5,4],setback:27,width:9},
  // terraced summit walls rising to an obelisk/mast silhouette
  final:{landmark:'summit obelisk and flag mast',composition:'terraced summit strongpoint walls',roofline:'terrace',
    wall:0x77685a,roof:0x4a423c,heights:[7,10,13,16,19,22],setback:23,width:12},
  // uniform square apartment blocks + clock tower
  pavlov:{landmark:'square clock tower',composition:'uniform square apartment blocks',roofline:'uniform',
    wall:0x8d7a64,roof:0x47413c,heights:[14,14,15,14,15,14],setback:24,width:12},
}
export function architectureFor(theme:string){ return ARCHITECTURE[theme]??ARCHITECTURE.streets }

/** Phase28 graphics optimization + night polish (pure, tested).
 * Quality tiers actually change rendering cost; night look is a
 * readable moonlit derivation of each mission look, not black. */
export function qualityProfile(quality:'low'|'medium'|'high'){
  return quality==='high'
    ? { pixelRatioCap:1.25, shadowMap:2048, particleScale:1, anisotropy:16, mergeBand:96, searchlights:2 }
    : quality==='medium'
      ? { pixelRatioCap:1, shadowMap:768, particleScale:0.38, anisotropy:8, mergeBand:192, searchlights:1 }
      : { pixelRatioCap:0.85, shadowMap:0, particleScale:0.3, anisotropy:4, mergeBand:128, searchlights:0 }
}
/** Small/distant decor should not pay shadow-map cost. Large
 * structures, vehicles and characters keep casting. */
export function shouldCastShadow(radius:number,distFromCorridor:number,quality:'low'|'medium'|'high'){
  if(quality==='low') return false
  if(radius<0.38) return false
  if(distFromCorridor>34&&radius<4) return false
  return true
}
const mixHex=(a:number,b:number,t:number)=>{
  const ar=(a>>16)&255,ag=(a>>8)&255,ab=a&255,br=(b>>16)&255,bg=(b>>8)&255,bb=b&255
  const r=Math.round(ar+(br-ar)*t),g=Math.round(ag+(bg-ag)*t),bl=Math.round(ab+(bb-ab)*t)
  return (r<<16)|(g<<8)|bl
}
/** Night operations look: deep blue sky, moonlight sun, warm horizon
 * remnant, readable hemisphere fill, slightly nearer fog. */
export function nightLook(look:MissionLook):MissionLook{
  return { ...look,
    skyTop:mixHex(look.skyTop,0x16263e,0.78), skyHorizon:mixHex(look.skyHorizon,0x3a4c60,0.62),
    fog:mixHex(look.fog,0x33455a,0.62), fogNear:Math.max(26,look.fogNear-8), fogFar:Math.round(look.fogFar*0.82),
    sun:0xbdd2ee, sunIntensity:1.2, hemiSky:0x7d97b8, hemiGround:0x3a362e, hemiIntensity:0.62,
    exposure:1.044, dust:Math.round(look.dust*0.6), clouds:Math.max(3,Math.round(look.clouds*0.6)) }
}
export function lookForMode(theme:string,night:boolean){
  const look=lookFor(theme); return night?nightLook(look):look
}
/** Night local-light boost so fires/lamps read against moonlight. */
export function nightLightBoost(night:boolean){ return night?1.7:1 }

/** Phase29 reference-driven colour grade: the owner reference images
 * are rich, warm-brick / cold-sky, high local contrast — not washed
 * grey. Per-theme grade applied as a canvas CSS filter (compositor,
 * no extra render pass); low quality disables it for UHD 620 cost.
 * Night grade cools shadows and lifts fire warmth via contrast. */
export interface ColorGrade{ saturation:number; contrast:number; warmth:number; brightness:number }
export const COLOR_GRADES:Record<string,ColorGrade>={
  river:{saturation:1.20,contrast:1.07,warmth:0.06,brightness:1.02},
  streets:{saturation:1.22,contrast:1.09,warmth:0.10,brightness:1.01},
  house:{saturation:1.16,contrast:1.10,warmth:0.08,brightness:1.03},
  factory:{saturation:1.26,contrast:1.11,warmth:0.14,brightness:1.01},
  encirclement:{saturation:1.14,contrast:1.06,warmth:0.02,brightness:1.03},
  final:{saturation:1.28,contrast:1.10,warmth:0.16,brightness:1.02},
  pavlov:{saturation:1.21,contrast:1.08,warmth:0.09,brightness:1.02},
}
export function gradeFor(theme:string,night:boolean,quality:'low'|'medium'|'high'):ColorGrade{
  const g=COLOR_GRADES[theme]??COLOR_GRADES.streets
  if(quality==='low') return {saturation:1,contrast:1,warmth:0,brightness:1}
  // Phase47: CSS grade stacks on cinematic lighting grade; cap the
  // combined saturation/contrast so blacks/uniforms are not crushed.
  const cap=(x:ColorGrade):ColorGrade=>quality==='high'
    ? {...x,saturation:Math.min(1.18,x.saturation),contrast:Math.min(1.08,x.contrast)}:x
  return cap(night
    ? {saturation:Math.min(1.3,g.saturation+0.05),contrast:g.contrast+0.04,warmth:Math.max(0,g.warmth-0.05),brightness:g.brightness+0.02}
    : g)
}
export function gradeFilter(theme:string,night:boolean,quality:'low'|'medium'|'high'){
  const g=gradeFor(theme,night,quality)
  if(g.saturation===1&&g.contrast===1&&g.warmth===0) return 'none'
  return `saturate(${g.saturation.toFixed(2)}) contrast(${g.contrast.toFixed(2)}) sepia(${(g.warmth*0.55).toFixed(2)}) brightness(${g.brightness.toFixed(2)})`
}
/** Phase29 per-mission reference dressing: instanced prop kinds drawn
 * from the owner reference set (factory rail yard / bunker / trench
 * dugout / industrial street / aerial city). One InstancedMesh per
 * kind = one draw call each; counts quality-scaled, edge placement. */
export type DressKind='bollard'|'ropecoil'|'signboard'|'sandbag'|'wirecoil'|'sleeper'|'pipestack'|'fencepost'|'haystack'|'bannerpole'|'lampglow'|'windowglow'|'puddle'|'smokepuff'
export interface DressItem{kind:DressKind;count:number}
export function dressingProfile(theme:string,quality:'low'|'medium'|'high'):DressItem[]{
  const base:Record<string,DressItem[]>={
    river:[{kind:'bollard',count:16},{kind:'ropecoil',count:14},{kind:'lampglow',count:8},{kind:'puddle',count:6},{kind:'smokepuff',count:4}],
    streets:[{kind:'signboard',count:14},{kind:'wirecoil',count:16},{kind:'sandbag',count:34},{kind:'windowglow',count:36},{kind:'puddle',count:6},{kind:'smokepuff',count:4}],
    house:[{kind:'sandbag',count:26},{kind:'lampglow',count:12},{kind:'windowglow',count:24},{kind:'puddle',count:10}],
    factory:[{kind:'sleeper',count:44},{kind:'pipestack',count:16},{kind:'wirecoil',count:14},{kind:'windowglow',count:40},{kind:'lampglow',count:10},{kind:'puddle',count:7},{kind:'smokepuff',count:4}],
    encirclement:[{kind:'fencepost',count:30},{kind:'haystack',count:10},{kind:'sandbag',count:30},{kind:'puddle',count:16},{kind:'lampglow',count:6}],
    final:[{kind:'bannerpole',count:8},{kind:'sandbag',count:40},{kind:'wirecoil',count:14},{kind:'windowglow',count:16},{kind:'puddle',count:5},{kind:'smokepuff',count:4}],
    pavlov:[{kind:'lampglow',count:12},{kind:'signboard',count:10},{kind:'sandbag',count:30},{kind:'windowglow',count:34},{kind:'puddle',count:6},{kind:'smokepuff',count:4}],
  }
  const scale=quality==='high'?1:quality==='medium'?0.65:0.35
  return (base[theme]??base.streets).map(d=>({...d,count:Math.max(2,Math.round(d.count*scale))}))
}
/** Phase29 night sky: star count per quality (0 by day handled in Game). */
export function starCount(quality:'low'|'medium'|'high'){
  return quality==='high'?700:quality==='medium'?420:180
}
/** Warm window/lamp glow opacity: faint by day, readable at night. */
export function glowOpacity(night:boolean){ return night?0.92:0.28 }

/** Phase30 full-night graphics refinement: material response,
 * light rig and shadow tuning as pure data (unit-tested).
 * Plain materials get shared-grunge bump so brick/concrete/metal
 * catch light differently instead of one flat lambert response;
 * smoother (lower roughness) surfaces reflect more environment. */
export function materialProfile(rough:number){
  const r=Math.min(1,Math.max(0.05,rough))
  return {
    metalness: r<0.45?0.35:r<0.6?0.18:0.02, // Phase47: plain smooth != bare metal
    envMapIntensity: Math.round((1.05-r*0.62)*100)/100,
    bumpScale: Math.round((0.25+r*0.75)*100)/100,
  }
}
/** Texture anisotropy follows the quality tier (low pays less
 * texture bandwidth on UHD 620), capped by hardware support. */
export function anisotropyFor(quality:'low'|'medium'|'high',maxAnisotropy:number){
  return Math.min(qualityProfile(quality).anisotropy,Math.max(1,maxAnisotropy))
}
/** Per-theme light rig: bounce fill colour/strength + hemisphere
 * scale. Warm themes (factory/final) bounce warm brick light;
 * snow/river bounce cool. Night bounce stays low so moonlight
 * and fires keep contrast. */
export function lightRig(theme:string,night:boolean){
  const warm:Record<string,number>={factory:0.52,final:0.5,streets:0.44,pavlov:0.44,house:0.4,river:0.36,encirclement:0.34}
  const bounce=warm[theme]??0.42
  return night
    ? { bounce:Math.round(bounce*0.45*100)/100, hemiScale:0.94 }
    : { bounce, hemiScale:1.04 }
}
/** Shadow tuning per tier: softer radius + larger normal bias on
 * high (acne-free at 2048), tighter on medium. */
export function shadowProfile(quality:'low'|'medium'|'high'){
  return quality==='high'
    ? { radius:6, normalBias:0.035, bias:-0.00025 }
    : quality==='medium' ? { radius:4, normalBias:0.03, bias:-0.0003 } : { radius:2, normalBias:0.025, bias:-0.00035 }
}

/** Phase31 maximum detail + cinematic lighting (pure, tested).
 * Three detail distances: foreground shards/rebar/slabs at the
 * corridor edge (close-up storytelling), midground dressing
 * (Phase29), background smoke columns + skyline silhouettes.
 * All instanced: +4 draw calls total, quality-scaled counts. */
export function foregroundCounts(quality:'low'|'medium'|'high'){
  return quality==='high'
    ? { shards:180, rebar:70, slabs:60, smoke:14 }
    : quality==='medium'
      ? { shards:115, rebar:45, slabs:38, smoke:10 }
      : { shards:55, rebar:20, slabs:18, smoke:6 }
}
/** Foreground shard palette per theme: brick red in the city,
 * pale ice/snow on the steppe, ash-dark at the summit. */
export function shardColor(theme:string){
  const c:Record<string,number>={river:0x7a6a54,streets:0x8a5a44,house:0x7c5a46,
    factory:0x6e4c3a,encirclement:0xc4ccd0,final:0x5e5044,pavlov:0x84604c}
  return c[theme]??0x7a6a54
}
/** Cinematic rim/back light: one extra shadowless directional
 * opposite the sun so silhouettes separate from fog/skyline.
 * Warm at dusk themes, cool moon-rim at night, off on low. */
export function rimLight(theme:string,night:boolean,quality:'low'|'medium'|'high'){
  if(quality==='low') return { intensity:0, color:0xffffff }
  if(night) return { intensity:0.55, color:0x9db8dd }
  const warm:Record<string,{intensity:number;color:number}>={
    final:{intensity:0.85,color:0xffb37a},factory:{intensity:0.7,color:0xffc490},
    river:{intensity:0.6,color:0xcfe0e8},encirclement:{intensity:0.65,color:0xe8f2fa},
    streets:{intensity:0.6,color:0xffe0b8},house:{intensity:0.5,color:0xd8e2c8},
    pavlov:{intensity:0.6,color:0xffe0b8}}
  return warm[theme]??{intensity:0.6,color:0xffe0b8}
}
/** Background smoke column opacity: visible by day, silhouetted
 * darker against night sky; snow theme stays faint. */
export function smokeOpacity(theme:string,night:boolean){
  const base=theme==='encirclement'?0.14:theme==='factory'?0.34:0.26
  return night?Math.round(base*0.75*100)/100:base
}

/** Phase32 professional finishing: generalized static-scene merge.
 * Phase16 merged only box() meshes; pipes, barrels, cones, truck
 * parts, landmark primitives etc. still drew individually (M4 bench
 * 474 calls). At merge time only the static world exists (squad,
 * enemies, interactables, viewmodel are built after), so every
 * opaque MeshStandardMaterial mesh with position/normal/uv can merge
 * by material signature + spatial band. Transparent (smoke, flame,
 * marker), instanced, shader and basic materials stay untouched —
 * they are animated or already single-draw. Pure helpers, tested. */
export interface StaticMeshDesc{
  materialKind:string; transparent:boolean; instanced:boolean
  hasPosition:boolean; hasNormal:boolean; hasUv:boolean; morphTargets:number
}
export function shouldMergeStatic(d:StaticMeshDesc){
  return d.materialKind==='MeshStandardMaterial'&&!d.transparent&&!d.instanced
    &&d.hasPosition&&d.hasNormal&&d.hasUv&&d.morphTargets===0
}
/** Material signature: everything that changes the rendered result.
 * Textured materials merge only with themselves (uuid); plain
 * grunge materials merge across identical colour/rough/metal/emissive. */
export function staticMaterialSig(p:{texUuid:string|null;color:number;roughness:number;
  metalness:number;emissive:number;emissiveIntensity:number;side:number}){
  return p.texUuid?`tex|${p.texUuid}`
    :`plain|${p.color}|${p.roughness}|${p.metalness}|${p.emissive}|${p.emissiveIntensity}|${p.side}`
}
/** Spatial band key: z-band keeps frustum culling useful, y-band
 * keeps sky objects (balloons, skyline tops) out of ground batches
 * so raycast/shadow bounds stay tight; indexed flag because
 * mergeGeometries cannot mix indexed with non-indexed geometry. */
export function staticMergeKey(sig:string,y:number,z:number,band:number,indexed:boolean){
  return `${sig}|${Math.floor(z/band)}|${Math.floor(y/32)}|${indexed?'i':'n'}`
}
/** A merged batch casts shadows only if a member was big enough to
 * cast on its own — small decor must not drag a whole band into
 * the shadow pass (Phase28 policy, applied at batch level). */
export function batchCastShadow(members:{castShadow:boolean;radius:number}[],quality:'low'|'medium'|'high'){
  return quality!=='low'&&members.some(m=>m.castShadow&&m.radius>=0.38)
}

/** Phase33 final detail + static validation + gameplay polish.
 * Shell-crater rims: one instanced torus kind per mission, rim
 * colour follows the ground recipe (ash city, pale snow steppe).
 * Counts quality-scaled; placement keeps the corridor centre clear. */
export function craterProfile(theme:string,quality:'low'|'medium'|'high'){
  const base:Record<string,{count:number;rim:number;scorch:number}>={
    river:{count:16,rim:0x6e5f4c,scorch:0x3c362e},
    streets:{count:22,rim:0x7d6a58,scorch:0x35302a},
    house:{count:12,rim:0x74604e,scorch:0x332e28},
    factory:{count:24,rim:0x6a5544,scorch:0x2e2822},
    encirclement:{count:18,rim:0xc9d2d2,scorch:0x8a9292},
    final:{count:26,rim:0x65523f,scorch:0x2c2620},
    pavlov:{count:20,rim:0x7d6a58,scorch:0x35302a},
  }
  const p=base[theme]??base.streets
  const scale=quality==='high'?1:quality==='medium'?0.65:0.35
  return { count:Math.max(4,Math.round(p.count*scale)), rim:p.rim, scorch:p.scorch }
}
/** Static-merge validation: merging must never lose or gain
 * triangles (same geometry, fewer meshes) — if it does, a batch
 * was dropped or duplicated and the scene is wrong. Pure, tested;
 * Game records it and bench JSON reports it. */
export function mergeValidation(before:{meshes:number;triangles:number},
  after:{meshes:number;triangles:number}){
  const triangleDelta=after.triangles-before.triangles
  return {
    ok: triangleDelta===0&&after.meshes<=before.meshes,
    meshesBefore:before.meshes, meshesAfter:after.meshes,
    meshReduction:before.meshes-after.meshes, triangleDelta,
  }
}
/** Low-health vignette opacity (gameplay readability polish):
 * none above 35 HP, deepening to 0.55 near death; the existing
 * damage flash stays the hit feedback, this is the state cue. */
export function lowHealthVignette(hp:number){
  if(hp>=35) return 0
  return Math.round(Math.min(0.55,(35-Math.max(0,hp))/35*0.55)*100)/100
}
/** Phase34 health-state contract behind the vignette: healthy shows
 * nothing, low warns, critical (<15) is strongest, dead/respawn
 * resets through healthy. Pure so heal/death/respawn are testable. */
export function healthState(hp:number):'healthy'|'low'|'critical'|'dead'{
  if(hp<=0) return 'dead'
  if(hp<15) return 'critical'
  if(hp<35) return 'low'
  return 'healthy'
}

/** Phase39 big visual pass (owner: "no change as it was"): dense
 * street-level ruin layer close to the corridor — broken facade
 * walls with window holes, sandbag lines, rubble mounds, leaning
 * beams, hanging banners, sagging wires — big silhouettes at eye
 * level, not small scatter. Counts quality-scaled; placement in
 * Game keeps the route centre clear. Pure data, tested. */
export function bigVisualProfile(theme:string,quality:'low'|'medium'|'high'){
  // Phase40 (owner: "make this type of environment all over the
  // game, for all mission"): the Phase39 dense ruin layer now has
  // a distinct recipe per mission — style, density, facade height,
  // wall/mound/sandbag tints, cap colour (snow/ash), backdrop row —
  // so M1 river warehouses, M2 tall apartments, M3 house blocks,
  // M4 factory halls, M5 snow walls, M6 ash summit and M7 square
  // blocks all read differently at eye level, not one street copied.
  const T:Record<string,{style:string;facades:number;sandbagLines:number;
    mounds:number;beams:number;banners:number;wires:number;backdrop:number;
    heightMul:number;accent:number;wallTint:number;moundTint:number;
    sandTint:number;capTint:number;bannerH:number}>={
    river:        {style:'warehouse',facades:16,sandbagLines:12,mounds:14,beams:22,banners:10,wires:8, backdrop:12,heightMul:0.8, accent:0x2e7d8c,wallTint:0x9a8468,moundTint:0xa89878,sandTint:0x8a7a58,capTint:0x6e6250,bannerH:2.4},
    streets:      {style:'apartment',facades:18,sandbagLines:12,mounds:18,beams:18,banners:12,wires:10,backdrop:14,heightMul:1.35,accent:0x9a3324,wallTint:0xa89074,moundTint:0xb8a48c,sandTint:0x8a7a58,capTint:0x7a6a54,bannerH:2.8},
    house:        {style:'houseblock',facades:14,sandbagLines:10,mounds:14,beams:14,banners:8, wires:6, backdrop:10,heightMul:1.15,accent:0x5c7a4a,wallTint:0xa8a07c,moundTint:0xb0a084,sandTint:0x857452,capTint:0x6e6250,bannerH:2.4},
    factory:      {style:'factoryhall',facades:18,sandbagLines:12,mounds:18,beams:20,banners:12,wires:10,backdrop:14,heightMul:1.2, accent:0xb05a2c,wallTint:0x9c7a5c,moundTint:0xa8886c,sandTint:0x7d6e50,capTint:0x4c443c,bannerH:2.8},
    encirclement: {style:'snowvillage',facades:16,sandbagLines:16,mounds:20,beams:16,banners:8, wires:5, backdrop:12,heightMul:1.0, accent:0x2e6d8c,wallTint:0x8a6a4e,moundTint:0x9a8a74,sandTint:0x8a7a58,capTint:0xe8eef0,bannerH:2.4},
    final:        {style:'ashsummit',facades:14,sandbagLines:16,mounds:20,beams:18,banners:16,wires:8, backdrop:12,heightMul:1.0, accent:0xc01f1f,wallTint:0x8f7a64,moundTint:0x9a8a76,sandTint:0x7a6a50,capTint:0x55504a,bannerH:3.2},
    pavlov:       {style:'squareblock',facades:16,sandbagLines:12,mounds:16,beams:16,banners:10,wires:8,backdrop:12,heightMul:1.25,accent:0x2e6d4f,wallTint:0xa29478,moundTint:0xb4a48a,sandTint:0x8a7a58,capTint:0x6e6250,bannerH:2.6},
  }
  const t=T[theme]??T.streets
  const scale=quality==='high'?1:quality==='medium'?0.75:0.45
  const n=(v:number)=>Math.max(2,Math.round(v*scale))
  return { style:t.style, facades:n(t.facades), sandbagLines:n(t.sandbagLines),
    mounds:n(t.mounds), beams:n(t.beams), banners:n(t.banners), wires:n(t.wires),
    backdrop:n(t.backdrop), heightMul:t.heightMul, accent:t.accent,
    wallTint:t.wallTint, moundTint:t.moundTint, sandTint:t.sandTint,
    capTint:t.capTint, bannerH:t.bannerH }
}
/** Phase39 viewmodel scale: gun reads big in frame (was a plank). */
export function viewmodelScale(){ return 0.92 }

/** Phase41 player-view fixes (owner screenshot): subtle objective
 * marker (ground ring + diamond, no yellow cylinder), bigger
 * visible hands, window glass/frame variation. */
export function markerProfile(){ return {ringInner:1.25,ringOuter:1.65,ringOpacity:0.55,diamondY:2.3,beamOpacity:0.16} }
export function handProfile(){ return {scale:1.12,skin:0xa87c5c,foreRadius:0.05,foreLen:0.5} }
export const WINDOW_VARIANTS=[0x4a6478,0x5d7686,0x3d5468,0x6b7d84,0x2e3d47]
export function windowVariant(i:number){ return WINDOW_VARIANTS[Math.abs(i)%WINDOW_VARIANTS.length] }
export const WINDOW_FRAME=0x8a7a62

/** Phase43 visual realism overhaul (pure, tested). Seven systems
 * scaled for UHD 620: PBR profiles, soft shadows (existing PCFSoft
 * + radius/bias), procedural PMREM environment (no external HDRI
 * licence risk), selective planar-reflection fallback (env-mapped
 * puddles, no second render pass on medium), height-fog layers,
 * mission weather, cinematic teal-orange grade. */
export type PbrKind='paint'|'armor'|'glass'|'rubber'|'metal'|'concrete'|'brick'|'wood'|'wet'
export function pbrProfile(kind:PbrKind){
  const P:Record<PbrKind,{roughness:number;metalness:number;envMapIntensity:number}>={
    paint:{roughness:0.4,metalness:0.25,envMapIntensity:1.7},
    armor:{roughness:0.55,metalness:0.55,envMapIntensity:1.15},
    glass:{roughness:0.06,metalness:0.1,envMapIntensity:2.6},
    rubber:{roughness:0.94,metalness:0,envMapIntensity:0.25},
    metal:{roughness:0.38,metalness:0.8,envMapIntensity:1.2},
    concrete:{roughness:0.95,metalness:0,envMapIntensity:0.35},
    brick:{roughness:0.92,metalness:0,envMapIntensity:0.35},
    wood:{roughness:0.85,metalness:0,envMapIntensity:0.4},
    wet:{roughness:0.12,metalness:0.05,envMapIntensity:2.2},
  }
  return P[kind]
}
export function envProfile(quality:'low'|'medium'|'high',night:boolean){
  return { resolution:quality==='high'?512:quality==='medium'?256:128,
    intensity:night?0.5:quality==='low'?0.5:quality==='medium'?0.78:0.9 } // Phase47 night env lift
}
export function reflectionProfile(quality:'low'|'medium'|'high'){
  // Planar camera only justified on high; medium/low use the
  // documented env-mapped puddle fallback (no extra render pass).
  return quality==='high'
    ? { mode:'env-fallback-hd' as const,resolution:512,puddleEnv:1.7,puddleOpacity:0.9 }
    : quality==='medium'
      ? { mode:'env-fallback' as const,resolution:256,puddleEnv:1.45,puddleOpacity:0.86 }
      : { mode:'env-fallback' as const,resolution:0,puddleEnv:1.1,puddleOpacity:0.8 }
}
export function fogProfile(theme:string,quality:'low'|'medium'|'high',night:boolean){
  const base:Record<string,number>={river:0.16,streets:0.1,house:0.04,factory:0.15,encirclement:0.12,final:0.11,pavlov:0.1}
  const density=(base[theme]??0.1)*(night?1.25:1)
  return { layers:quality==='high'?5:quality==='medium'?2:1,
    opacity:Math.round(density*100)/100, height:2.6 }
}
export function weatherProfile(theme:string,quality:'low'|'medium'|'high'){
  // Rain only where it fits the mission; house interior none,
  // encirclement keeps snow, final ash/dust instead of rain.
  const rainThemes:Record<string,number>={river:1,streets:0.8,factory:0.6,pavlov:0.7,house:0,encirclement:0,final:0}
  const scale=quality==='high'?1:quality==='medium'?0.2:0.1
  const rain=Math.round(900*(rainThemes[theme]??0)*scale)
  return { rain, splashes:rain?Math.round(140*scale):0, wind:theme==='river'?-1.6:-0.9,
    ash:theme==='final'?Math.round(220*scale):0 }
}
export function cinematicGrade(mode:'neutral'|'cinematic'|undefined,night:boolean){
  if(mode==='neutral') return { tealShadow:0,warmHighlight:0,saturation:1,contrast:1 }
  return night
    ? { tealShadow:0.34,warmHighlight:0.16,saturation:1.12,contrast:1.08 }
    : { tealShadow:0.3,warmHighlight:0.27,saturation:1.22,contrast:1.09 }
}

/** Phase44 integration validation + UHD budget: all seven visual
 * systems together must stay inside one cost envelope. Medium is
 * the owner UHD 620 tier (32 FPS measured Phase41): shadow map
 * 1536->1024, pixel ratio 1.25->1.15, fog layers 5->3, rain
 * 0.55->0.4 — same look, less fill/overdraw. Pure, tested. */
export function visualBudget(quality:'low'|'medium'|'high'){
  const q=qualityProfile(quality)
  return { pixelRatioCap:q.pixelRatioCap, shadowMap:q.shadowMap,
    fogLayers:fogProfile('streets',quality,false).layers,
    rainMax:weatherProfile('river',quality).rain,
    envResolution:envProfile(quality,false).resolution,
    reflectionMode:reflectionProfile(quality).mode,
    gradeCost:quality==='high'?'css-filter':'lighting-only' }
}

/** Phase45 adaptive rendering intelligence: frame-time driven
 * quality scaling with hysteresis so a UHD 620 at ~32 FPS
 * (owner-measured) holds playability instead of oscillating.
 * Levels 0=full tier budget .. 3=floor. Downgrade only after
 * sustained slow windows, upgrade only after longer fast
 * windows, with cooldown between changes. Pure + tested;
 * Game applies pixel ratio / fog layers / rain draw range /
 * env intensity / shadow map size at runtime. */
export type AdaptiveLevel=0|1|2|3
export function adaptiveProfile(quality:'low'|'medium'|'high',level:AdaptiveLevel){
  const q=qualityProfile(quality)
  const pixelScale=[1,0.9,0.8,0.7][level]
  const fogCap=[99,4,2,1][level]
  const rainScale=[1,0.7,0.45,0.25][level]
  const envScale=[1,0.9,0.75,0.6][level]
  const shadowMap=level>=3?Math.min(q.shadowMap,512):level>=2?Math.min(q.shadowMap,768):q.shadowMap
  return { level, pixelRatioCap:Math.round(q.pixelRatioCap*pixelScale*100)/100,
    fogLayerCap:fogCap, rainScale, envScale, shadowMap,
    splashVisible:level<2 }
}
export class AdaptiveController{
  level:AdaptiveLevel=0
  changes=0
  reversals=0
  manual:AdaptiveLevel|null=null // Phase46 manual override wins over auto
  private emaMs=0; private slowWindows=0; private fastWindows=0
  private windowT=0; private cooldown=0; private frames=0
  private elapsed=0; private lastDir=0; private lastChangeAt=-999
  private changeTimes:number[]=[]
  /** Manual override priority: owner choice locks level until cleared. */
  setManual(level:AdaptiveLevel|null):AdaptiveLevel|null{
    this.manual=level
    if(level!==null&&level!==this.level){ this.level=level; this.changes++
      this.slowWindows=0; this.fastWindows=0; return level }
    return null }
  /** Oscillation damping widens the hysteresis band after reversals. */
  thresholds(){ const d=Math.min(3,this.reversals)
    return { slow:24+d*2, fast:18-d*1.5 } } // Phase72 owner 21FPS: react sooner
  /** Feed real frame ms; returns new level when it changes. */
  update(dtMs:number,dtSec:number):AdaptiveLevel|null{
    if(!(dtMs>0)||dtMs>1000||!(dtSec>0)) return null
    this.elapsed+=dtSec
    if(this.manual!==null) return null // manual override priority
    this.emaMs=this.emaMs===0?dtMs:this.emaMs*0.92+dtMs*0.08
    this.windowT+=dtSec; this.frames++
    if(this.cooldown>0) this.cooldown-=dtSec
    if(this.windowT<1||this.frames<10) return null
    this.windowT=0; this.frames=0
    const th=this.thresholds()
    if(this.emaMs>th.slow){ this.slowWindows++; this.fastWindows=0 }
    else if(this.emaMs<th.fast){ this.fastWindows++; this.slowWindows=0 }
    else { this.slowWindows=0; this.fastWindows=0 }
    if(this.cooldown>0) return null
    // Long-session rate cap: max 4 changes per rolling 180s.
    this.changeTimes=this.changeTimes.filter(t=>this.elapsed-t<180)
    if(this.changeTimes.length>=4) return null
    const tryChange=(dir:1|-1):AdaptiveLevel|null=>{
      // Oscillation prevention: reversing direction needs a settle
      // period (20s after downgrade, 12s after upgrade).
      const settle=this.lastDir===1?20:12
      if(this.lastDir!==0&&dir!==this.lastDir&&this.elapsed-this.lastChangeAt<settle) return null
      if(this.lastDir!==0&&dir!==this.lastDir) this.reversals++
      this.level=(this.level+dir) as AdaptiveLevel; this.changes++
      this.lastDir=dir; this.lastChangeAt=this.elapsed
      this.changeTimes.push(this.elapsed)
      this.slowWindows=0; this.fastWindows=0
      this.cooldown=dir===1?2.5:6; return this.level }
    if((this.slowWindows>=2||(this.slowWindows>=1&&this.emaMs>34))&&this.level<3) return tryChange(1) // severe lag: one window
    if(this.fastWindows>=5&&this.level>0) return tryChange(-1)
    return null
  }
  get ema(){ return Math.round(this.emaMs*10)/10 }
}
/** Phase46 visual floor: adaptive scaling may never go below this,
 * whatever the frame time — sharpness/identity preserved. */
export function visualFloor(quality:'low'|'medium'|'high'){
  const q=qualityProfile(quality)
  return { minPixelRatioCap:Math.round(q.pixelRatioCap*0.7*100)/100,
    minFogLayers:1, minRainScale:0.25, minEnvScale:0.6,
    minShadowMap:quality==='low'?0:512 }
}
export function respectsVisualFloor(quality:'low'|'medium'|'high',level:AdaptiveLevel){
  const ap=adaptiveProfile(quality,level), f=visualFloor(quality)
  return ap.pixelRatioCap>=f.minPixelRatioCap&&ap.fogLayerCap>=f.minFogLayers
    &&ap.rainScale>=f.minRainScale&&ap.envScale>=f.minEnvScale
    &&ap.shadowMap>=f.minShadowMap
}
/** Phase46 bench reliability: a bench run is only evidence when it
 * captured enough real frames with sane spread; otherwise say why. */
export function benchReliability(s:{frames:number;avgMs:number;p95Ms:number;p99Ms:number;drawCalls:number}){
  const reasons:string[]=[]
  if(s.frames<60) reasons.push(`frames ${s.frames}<60`)
  if(!(s.avgMs>0)) reasons.push('no frame time')
  if(s.avgMs>0&&s.p95Ms>s.avgMs*3) reasons.push('p95 spread >3x avg (unstable run)')
  if(s.avgMs>0&&s.p99Ms>s.avgMs*5) reasons.push('p99 spike >5x avg (hitch/tab switch)')
  if(!(s.drawCalls>0)) reasons.push('no draw calls captured')
  return { reliable:reasons.length===0, reasons }
}
/** Long-session campaign check: adaptive state stays bounded. */
export function adaptiveLongSession(c:AdaptiveController,elapsedSec:number){
  return { changes:c.changes, reversals:c.reversals, level:c.level,
    changesPerHour:elapsedSec>0?Math.round(c.changes/(elapsedSec/3600)*10)/10:0,
    bounded:c.level>=0&&c.level<=3 }
}
/** Phase45 benchmark readiness: per-mission budgets the owner
 * bench JSON is judged against (draw calls from Phase32-40
 * headless trend + headroom; frame budget = 30fps floor). */
export function benchBudget(missionId:number){
  const draw:Record<number,number>={1:420,2:480,3:420,4:520,5:480,6:460,7:500}
  return { mission:missionId, maxDrawCalls:draw[missionId]??500,
    maxTriangles:900000, targetAvgMs:33.3, targetP95Ms:50 }
}
export function benchBudgetVerdict(missionId:number,s:{drawCalls:number;triangles:number;avgMs:number;p95Ms:number}){
  const b=benchBudget(missionId)
  const fails:string[]=[]
  if(s.drawCalls>b.maxDrawCalls) fails.push(`drawCalls ${s.drawCalls}>${b.maxDrawCalls}`)
  if(s.triangles>b.maxTriangles) fails.push(`triangles ${s.triangles}>${b.maxTriangles}`)
  if(s.avgMs>b.targetAvgMs) fails.push(`avgMs ${s.avgMs}>${b.targetAvgMs}`)
  if(s.p95Ms>b.targetP95Ms) fails.push(`p95Ms ${s.p95Ms}>${b.targetP95Ms}`)
  return { budget:b, withinBudget:fails.length===0, fails }
}
/** Bench matrix readiness: which of M1-7 still lack evidence. */
export function benchMatrixReadiness(covered:number[]){
  const all=[1,2,3,4,5,6,7]
  const missing=all.filter(m=>!covered.includes(m))
  return { covered:all.filter(m=>covered.includes(m)), missing,
    complete:missing.length===0 }
}

/** Phase47 campaign-wide visual consistency + adaptive acceptance.
 * One profile per mission/theme/quality/night aggregating every
 * visual system, an audit that fails on inconsistency (exposure
 * drift, crushed grade, interior rain/fog, plastic PBR, floor
 * breach), the Auto/Full/Balanced/Performance acceptance matrix,
 * and bench regression comparison (Phase46 vs 47 same conditions).
 * Pure + tested; Game records the profile fields in BENCH JSON. */
export const CAMPAIGN_THEMES=['river','streets','house','factory','encirclement','final'] as const
export type AdaptiveMode='auto'|'full'|'balanced'|'performance'
export function adaptiveModeLevel(mode:AdaptiveMode|undefined):AdaptiveLevel|null{
  return mode==='full'?0:mode==='balanced'?1:mode==='performance'?3:null }
export function adaptiveMatrix(quality:'low'|'medium'|'high'){
  return (['auto','full','balanced','performance'] as AdaptiveMode[]).map(mode=>{
    const level=adaptiveModeLevel(mode)
    return { mode, manual:level!==null, lockedLevel:level,
      profile:adaptiveProfile(quality,level??0),
      floorRespected:level===null
        ? ([0,1,2,3] as AdaptiveLevel[]).every(l=>respectsVisualFloor(quality,l))
        : respectsVisualFloor(quality,level) } })
}
export function missionVisualProfile(theme:string,quality:'low'|'medium'|'high',
  night:boolean,gradeMode:'neutral'|'cinematic'|undefined){
  const look=lookForMode(theme,night)
  return { theme, quality, night,
    exposure:look.exposure, sunIntensity:look.sunIntensity,
    hemiIntensity:look.hemiIntensity, fogNear:look.fogNear, fogFar:look.fogFar,
    ground:groundProfile(theme), fog:fogProfile(theme,quality,night),
    weather:weatherProfile(theme,quality), env:envProfile(quality,night),
    reflection:reflectionProfile(quality), grade:gradeFor(theme,night,quality),
    cinematic:cinematicGrade(gradeMode,night), budget:visualBudget(quality) }
}
export function visualConsistencyAudit():string[]{
  const issues:string[]=[]
  for(const theme of [...CAMPAIGN_THEMES,'pavlov'])
    for(const quality of ['low','medium','high'] as const)
      for(const night of [false,true]){
        const p=missionVisualProfile(theme,quality,night,'cinematic')
        const at=`${theme}/${quality}/${night?'night':'day'}`
        if(p.exposure<1.0||p.exposure>1.25) issues.push(`${at} exposure ${p.exposure}`)
        if(p.fogFar<=p.fogNear+100) issues.push(`${at} fog range too short`)
        if(p.grade.saturation>1.3||p.grade.contrast>1.16) issues.push(`${at} grade crush`)
        if(quality==='high'&&(p.grade.saturation>1.18||p.grade.contrast>1.08))
          issues.push(`${at} double-grade not capped`)
        if(theme==='house'&&p.weather.rain>0) issues.push(`${at} interior rain`)
        if(theme==='house'&&p.fog.opacity>0.06) issues.push(`${at} interior fog ${p.fog.opacity}`)
        if(theme==='encirclement'&&p.weather.rain>0) issues.push(`${at} snow theme rain`)
        if(p.env.intensity<0.4||p.env.intensity>1.05) issues.push(`${at} env intensity ${p.env.intensity}`)
        if(p.reflection.puddleEnv<=0) issues.push(`${at} puddle reflection dead`)
      }
  // PBR sanity: rubber/concrete/brick non-metal, glass/wet reflective,
  // armor never chrome, paint never plastic-mirror.
  if(pbrProfile('rubber').metalness!==0) issues.push('rubber metallic')
  if(pbrProfile('concrete').metalness!==0||pbrProfile('brick').metalness!==0)
    issues.push('masonry metallic')
  if(pbrProfile('glass').envMapIntensity<=pbrProfile('paint').envMapIntensity)
    issues.push('glass not more reflective than paint')
  if(pbrProfile('armor').roughness<0.45) issues.push('armor chrome')
  if(pbrProfile('paint').roughness<0.3) issues.push('paint plastic-mirror')
  if(materialProfile(0.4).metalness>0.4) issues.push('plain smooth material over-metallic')
  for(const quality of ['low','medium','high'] as const)
    for(const row of adaptiveMatrix(quality))
      if(!row.floorRespected) issues.push(`${quality}/${row.mode} visual floor breach`)
  return issues
}
/** Bench regression: same mission/quality, Phase46 baseline vs new.
 * Frame regression >10% or draw-call growth >5% is flagged; the
 * adaptive level used is reported, never hidden behind a PASS. */
export function benchRegression(
  before:{avgMs:number;p95Ms:number;drawCalls:number;triangles:number},
  after:{avgMs:number;p95Ms:number;drawCalls:number;triangles:number;adaptiveLevel:number}){
  const pct=(a:number,b:number)=>a>0?Math.round((b-a)/a*1000)/10:0
  const d={ avgMsPct:pct(before.avgMs,after.avgMs), p95MsPct:pct(before.p95Ms,after.p95Ms),
    drawCallsPct:pct(before.drawCalls,after.drawCalls),
    trianglesPct:pct(before.triangles,after.triangles) }
  const flags:string[]=[]
  if(d.avgMsPct>10) flags.push(`avgMs +${d.avgMsPct}%`)
  if(d.p95MsPct>10) flags.push(`p95Ms +${d.p95MsPct}%`)
  if(d.drawCallsPct>5) flags.push(`drawCalls +${d.drawCallsPct}%`)
  return { ...d, adaptiveLevel:after.adaptiveLevel, regressed:flags.length>0, flags }
}

/** Phase49 owner verdict: lagging + blocky, no visible upgrade.
 * Smoothness first on Medium (UHD 620): native pixel ratio (was
 * 1.15 = 32% extra pixels), shadow map every 2nd frame, extra
 * directional/point lights pruned, fog/rain overdraw cut, wider
 * static merge band. Visible: real stacked sandbag walls instead
 * of tan boxes, stronger sun/shadow contrast, larger ground
 * texture features. Pure profile, tested. */
export function phase49Profile(quality:'low'|'medium'|'high'){
  const q=qualityProfile(quality)
  return { pixelRatioCap:q.pixelRatioCap, mergeBand:q.mergeBand,
    shadowEveryNFrames:quality==='high'?1:quality==='medium'?2:0,
    maxDirectionalLights:quality==='high'?4:1,
    maxPointLights:quality==='high'?6:quality==='medium'?2:1,
    fogLayers:fogProfile('streets',quality,false).layers,
    rainMax:weatherProfile('river',quality).rain,
    sunBoost:1.12, hemiScale:0.86, sandbagWall:true }
}

/** Phase50 anti-blockiness root causes (owner: blocky, no upgrade):
 * (1) Medium anisotropy 4 blurred ground/walls at grazing angles;
 * (2) 256px grunge stretched over whole facades; (3) flat box
 * silhouettes with no plinth/cornice/pilaster depth; (4) texture
 * filtering left implicit. Fixes are cheap on UHD 620: anisotropy
 * 8, 512 grunge, explicit trilinear mipmaps, merged facade trim.
 * Pixel ratio stays 1.0 Medium (lag complaint) — sharpness comes
 * from filtering/materials/geometry, not more pixels. */
export function phase50Profile(quality:'low'|'medium'|'high'){
  const q=qualityProfile(quality)
  return { anisotropy:q.anisotropy, pixelRatioCap:q.pixelRatioCap,
    grungeSize:512, grungeRepeat:3, trilinearMipmaps:true,
    facadeTrim:quality!=='low', antialias:quality!=='low',
    srgbOutput:true, longFrameMs:50 }
}
/** Facade trim eligibility: big flat walls get depth detail. */
export function facadeTrimFor(w:number,h:number,d:number,ry:number){
  return ry===0&&h>=5.5&&w>=5&&d>=2
}

/** Phase51 owner: details not visible. Large wet-street reflection
 * layer in spawn view: glossy puddles (env reflection), elongated
 * light streaks (planar-reflection look, no second render pass),
 * wet asphalt sheen, contact grounding under vehicle footprints.
 * Instanced = 4 draw calls total, Medium-safe on UHD 620. */
export function phase51Profile(theme:string,quality:'low'|'medium'|'high'){
  const snow=theme==='encirclement', interior=theme==='house'
  const base=quality==='low'?4:quality==='medium'?7:16
  return { puddles:interior?0:snow?Math.round(base*0.5):base,
    streaks:interior?0:base, wetSheen:!interior, ice:snow,
    puddleRoughness:0.05, puddleEnv:2.4, streakOpacity:quality==='low'?0.12:0.18,
    sheenOpacity:snow?0.08:0.1, contactDiscs:interior?0:4,
    drawCalls:interior?0:5, planarCamera:false }
}

/** Phase52 dense street dressing every outdoor mission, spawn view:
 * PBR trucks (paint clearcoat-look/glass/rubber), crate+barrel stacks,
 * overhead cross wires, hanging signs, big posters. Static merged. */
export function phase52Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house'
  return { trucks:interior?0:quality==='low'?1:2,
    stacks:interior?4:quality==='low'?6:12,
    crossWires:interior?0:quality==='low'?2:3,
    signs:interior?0:6, posters:interior?2:8,
    paintRoughness:0.42, paintMetalness:0.25, paintEnv:1.6,
    glassRoughness:0.08, glassEnv:2.6, rubberRoughness:0.96, rubberEnv:0.25 }
}

/** Phase53 atmosphere visibility: vertical fog depth billboards,
 * longer/brighter rain streaks, splash rings on wet ground, warm
 * lamp glow. Counts unchanged (lag) — visibility from size/alpha. */
export function phase53Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house'
  return { fogBillboards:interior?0:quality==='low'?1:2,
    fogOpacity:0.008, rainStreakLen:0.95, rainOpacity:0.6,
    splashRings:interior||theme==='encirclement'?0:quality==='low'?4:8,
    splashSize:0.2, lampGlows:interior?0:6, lampGlowOpacity:0.3 }
}

/** Phase54 building realism: jagged broken roofline teeth, exposed
 * floor slabs, rebar stubs, awnings on big facades. Merged static,
 * Medium on, Low off (silhouette detail, no collider change). */
export function phase54Profile(quality:'low'|'medium'|'high'){
  return { roofTeeth:quality==='low'?0:quality==='medium'?7:10,
    floorSlabs:quality!=='low', rebar:quality==='high'?8:quality==='medium'?5:0,
    awnings:quality!=='low', toothHeight:1.1 }
}
export function roofTeethFor(w:number,quality:'low'|'medium'|'high'){
  return Math.min(phase54Profile(quality).roofTeeth,Math.max(0,Math.floor(w/1.6)))
}

/** Phase55 ground foreground: tank-track ruts down the street,
 * dense instanced bricks/debris near spawn, raised crater rims,
 * reed/grass tufts at edges. Instanced, few draw calls. */
export function phase55Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house'
  return { ruts:interior?0:4, bricks:quality==='low'?90:quality==='medium'?220:340,
    craterRims:interior?0:quality==='low'?5:10,
    tufts:interior?0:quality==='low'?40:110, drawCalls:5 }
}

/** Phase56 HDRI/PBR visibility: env canvas gains building
 * silhouettes + warm bounce so paint/glass reflect a city, not a
 * plain gradient; asset materials classified by name keywords. */
export function phase56Profile(quality:'low'|'medium'|'high'){
  return { envIntensity:envProfile(quality,false).intensity,
    envSilhouettes:quality!=='low', envResolution:envProfile(quality,false).resolution,
    paintEnv:pbrProfile('paint').envMapIntensity, glassEnv:pbrProfile('glass').envMapIntensity }
}
export function pbrKindForName(name:string,roughness:number,metalness:number):PbrKind{
  const n=name.toLowerCase()
  if(/glass|window|windshield|lens/.test(n)) return 'glass'
  if(/tyre|tire|rubber|track/.test(n)) return 'rubber'
  if(/armor|armour|hull|turret|steel/.test(n)) return 'armor'
  if(/paint|body|cab|door|fender/.test(n)) return 'paint'
  if(/wood|plank|crate/.test(n)) return 'wood'
  if(/brick/.test(n)) return 'brick'
  if(/concrete|stone/.test(n)) return 'concrete'
  return roughness<0.2?'glass':roughness>0.85?'rubber':metalness>0.4?'armor':'paint'
}

/** Phase57 teal-orange + soft shadow visibility, no CSS filter
 * cost on Medium: stronger teal hemisphere shadows, warm sun,
 * PCFSoft radius 4 Medium, darker contact grounding. */
export function phase57Profile(quality:'low'|'medium'|'high'){
  const cg=cinematicGrade('cinematic',false)
  return { tealShadow:cg.tealShadow, warmHighlight:cg.warmHighlight,
    shadowRadius:shadowProfile(quality).radius, cssFilter:quality==='high',
    contactOpacity:0.08 }
}

/** Phase58 screenshot correction: SwiftShader spawn shot showed
 * washed-out ground, over-bright streak beams, dark puddle discs.
 * Toned sheen/streak/fog/glow/env, lighter puddles, closer
 * foreground framing facades so spawn view is not empty centre. */
export function phase58Profile(quality:'low'|'medium'|'high'){
  return { framingFacades:quality==='low'?2:4, puddleOpacity:0.2,
    streakOpacity:phase51Profile('streets',quality).streakOpacity,
    sheenOpacity:phase51Profile('streets',quality).sheenOpacity,
    fogOpacity:phase53Profile('streets',quality).fogOpacity }
}

/** Phase59 screenshot scale fix: puddles/smoke/fog were oversized
 * in spawn view. Smaller puddles, thinner smoke, half height-fog,
 * darker road, lower exposure for contrast. */
export function phase59Profile(quality:'low'|'medium'|'high'){
  return { puddleMaxWidth:1.9, smokeOpacity:0.09, heightFogScale:0.5,
    fogOpacity:phase53Profile('streets',quality).fogOpacity, exposureCap:1.08 }
}

/** Phase60 skyline depth: distant ruined skyline, chimneys,
 * church/factory silhouettes behind fog for scene depth. Merged. */
export function phase60Profile(theme:string,quality:'low'|'medium'|'high'){
  return { skyline:quality==='low'?10:18, chimneys:theme==='factory'?5:2,
    towers:2, depthZ:-150 }
}

/** Phase61 smoothness budget for phases51-60 detail: everything
 * instanced/merged, added draw calls bounded, Medium pixel native,
 * merge band widened to 192 for fewer static batches. */
export function phase61Profile(theme:string,quality:'low'|'medium'|'high'){
  const added=phase51Profile(theme,quality).drawCalls+phase55Profile(theme,quality).drawCalls+8
  return { addedDrawCalls:added, mergeBand:qualityProfile(quality).mergeBand,
    pixelRatioCap:qualityProfile(quality).pixelRatioCap,
    shadowMap:qualityProfile(quality).shadowMap, adaptiveDegradesDetailFirst:true }
}

/** Phase62 vehicle realism close to spawn: detailed armored car /
 * staff car + motorcycle sidecar silhouettes with PBR paint, glass,
 * rubber tyres with tread rings, chrome-ish trim, mudguards, spare
 * tyre, headlight glow discs and contact grounding. Static merged
 * opaque parts; glass transparent stays separate (few draws). */
export function phase62Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house'
  return { cars:interior?0:quality==='low'?1:2, bikes:interior?0:quality==='low'?1:2,
    paintRoughness:0.36, paintMetalness:0.3, paintEnv:1.9,
    glassRoughness:0.05, glassEnv:3.0, tyreRoughness:0.97, tyreEnv:0.2,
    chromeRoughness:0.22, chromeEnv:2.2, treadRings:quality==='low'?0:6,
    headlightGlow:!interior, contactDiscs:interior?0:4 }
}

/** Phase63 facade realism: balconies with rails, drainpipes,
 * shutters, reflective broken-glass shards, scorch/bullet decals
 * and doorway depth along both street walls. Instanced. */
export function phase63Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house', snow=theme==='encirclement'
  const base=quality==='low'?8:quality==='medium'?16:24
  return { balconies:interior||snow?0:base, drainpipes:interior?0:base,
    shutters:interior?6:base*2, glassShards:quality==='low'?40:120,
    scorchDecals:quality==='low'?20:54, doorways:interior?0:8,
    glassEnv:3.0, drawCalls:6 }
}

/** Phase64 street/trench realism: shiny tram rails + sleepers,
 * steel hedgehogs, barbed-wire coils, Maxim nest, bent lamp posts,
 * manhole covers, ribbed fuel drums. Instanced/merged. */
export function phase64Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house'
  return { tramRails:!interior&&theme!=='encirclement', sleepers:interior?0:quality==='low'?30:64,
    hedgehogs:interior?0:quality==='low'?4:9, wireCoils:interior?0:quality==='low'?6:14,
    maximNest:!interior, lampPosts:interior?0:5, manholes:interior?0:10,
    railEnv:2.4, railRoughness:0.18, drawCalls:7 }
}

/** Phase65 living atmosphere: drifting fog banks (soft sprites),
 * searchlight beams, ember/dust motes. Animated in weather tick,
 * counts bounded, Medium-safe. Fog is documented approximation. */
export function phase65Profile(theme:string,quality:'low'|'medium'|'high',night:boolean){
  const interior=theme==='house'
  return { fogBanks:interior||!night?0:quality==='low'?2:4, fogBankOpacity:night?0.07:0,
    driftSpeed:0.35, searchlights:interior||!night?0:2,
    beamOpacity:night?0.2:0.07, embers:interior?0:quality==='low'?30:70,
    emberSize:0.07 }
}

/** Phase66 overnight budget + grade: phases62-65 detail bounded,
 * Medium native pixel/shadow1024 alternate-frame kept, teal-orange
 * stronger via lighting only (no CSS filter cost on Medium). */
export function phase66Profile(theme:string,quality:'low'|'medium'|'high'){
  const added=phase63Profile(theme,quality).drawCalls+phase64Profile(theme,quality).drawCalls
    +phase65Profile(theme,quality,false).fogBanks+8
  const cg=cinematicGrade('cinematic',false)
  return { addedDrawCalls:added, pixelRatioCap:qualityProfile(quality).pixelRatioCap,
    shadowMap:qualityProfile(quality).shadowMap,
    shadowEveryNFrames:phase49Profile(quality).shadowEveryNFrames,
    tealShadow:cg.tealShadow, warmHighlight:cg.warmHighlight,
    cssFilter:quality==='high', adaptiveDegradesDetailFirst:true }
}

/** Phase67 screenshot correction: bench shot showed floating dark
 * scorch discs, over-black contact discs, heavy fog banks.
 * Smaller/lower/fainter decals, softer contact, thinner fog. */
export function phase67Profile(quality:'low'|'medium'|'high'){
  return { scorchMaxY:3.2, scorchOpacity:0.14, scorchMaxScale:0.7,
    contactOpacity:phase57Profile(quality).contactOpacity,
    fogBankOpacity:phase65Profile('streets',quality,false).fogBankOpacity }
}

/** Phase68 destroyed tram in spawn view: big PBR paint/glass/
 * steel/rubber silhouette on the rails, broken windows, roof
 * pantograph, contact grounding. One group, merged statics. */
export function phase68Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house', snow=theme==='encirclement'
  return { tram:!interior&&!snow, windows:quality==='low'?6:10,
    paintRoughness:0.34, paintEnv:2.0, glassRoughness:0.05, glassEnv:3.2,
    steelRoughness:0.38, steelEnv:1.6, contactOpacity:0.5, drawCalls:9 }
}

/** Phase69 anti-tank gun position near spawn: long barrel,
 * split trail, gun shield, spoked wheels, shell crates with
 * brass shells, camo poles. PBR steel/paint/brass. */
export function phase69Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house'
  return { gun:!interior, shells:quality==='low'?8:20, crates:quality==='low'?3:6,
    steelRoughness:0.34, steelEnv:1.8, brassRoughness:0.24, brassEnv:2.6,
    paintRoughness:0.44, paintEnv:1.5, drawCalls:8 }
}

/** Phase70 owner screenshot fix: tan desert wash, dark discs,
 * white splash rings, fog towers, empty corridor, 21 FPS.
 * Distinct close landmark per theme + bounded counts. */
export function phase70Profile(theme:string,quality:'low'|'medium'|'high'){
  const landmark:Record<string,string>={river:'crane-barge',streets:'corner-tower',
    house:'church-house',factory:'chimney-hall',encirclement:'izba-trees',
    final:'obelisk-flag',pavlov:'clock-block'}
  return { landmark:landmark[theme]??'corner-tower',
    closeBuildings:quality==='low'?4:6, buildingX:10.4,
    splashOpacity:0.07, contactScale:0.4, shadowMap:qualityProfile(quality).shadowMap,
    distinctGround:true, drawCalls:10 }
}

/** Phase71 street structure: raised sidewalks, curbs, drain
 * grates, cobble strips so ground reads as a city street,
 * not flat desert. Instanced, bounded. */
export function phase71Profile(theme:string,quality:'low'|'medium'|'high'){
  const interior=theme==='house', snow=theme==='encirclement'
  return { sidewalks:!interior&&!snow, slabs:quality==='low'?28:56,
    curbs:!interior, drains:interior?0:quality==='low'?6:12,
    cobble:!interior&&!snow, drawCalls:5 }
}

/** Phase72 overnight budget after owner 21FPS screenshot:
 * adaptive reacts in ~1-3s at severe lag, medium shadow 768,
 * fewer wires/poles/discs, distinct dark ground. */
export function phase72Profile(theme:string,quality:'low'|'medium'|'high'){
  return { shadowMap:qualityProfile(quality).shadowMap,
    pixelRatioCap:qualityProfile(quality).pixelRatioCap,
    crossWires:phase52Profile(theme,quality).crossWires,
    lampPosts:phase64Profile(theme,quality).lampPosts,
    puddles:phase51Profile(theme,quality).puddles,
    splashRings:phase53Profile(theme,quality).splashRings,
    landmark:phase70Profile(theme,quality).landmark,
    adaptiveSevereMs:40, adaptiveSlowMs:26 }
}

/** Phase74 bevel (owner list #1): chamfered edge strips on solid
 * boxes so corners catch a highlight line instead of razor-sharp
 * CG edges. Strips are static-merged; count capped per mission,
 * Low gets wider-but-fewer bevels. No collider change. */
export function bevelProfile(quality:'low'|'medium'|'high'){
  return { enabled:true, width:quality==='low'?0.09:0.07,
    maxBoxes:quality==='low'?60:quality==='medium'?140:220,
    minDim:0.45, edgeLighten:0.32, drawCalls:0 }
}
export function bevelEligible(w:number,h:number,d:number,ry:number,quality:'low'|'medium'|'high'){
  const p=bevelProfile(quality)
  return ry===0&&w>=p.minDim&&h>=p.minDim&&d>=p.minDim
}

/** Phase75 normal map (owner list #2): procedural tangent-space
 * normal map derived (Sobel) from the shared grunge height field,
 * applied to every plain material; textured materials already
 * carry Poly Haven nor_gl maps. One shared 256px texture. */
export function normalMapProfile(quality:'low'|'medium'|'high'){
  return { size:quality==='low'?128:256, strength:quality==='low'?0.55:0.9,
    plainMaterials:true, texturedMaterials:'polyhaven-nor_gl', extraTextures:1 }
}

/** Phase76 roughness map (owner list #3): procedural roughness
 * variation (worn shiny patches vs matte grime) multiplied into
 * material roughness, so sun/env highlights break up instead of
 * one uniform value per surface. One shared 256px texture. */
export function roughnessMapProfile(quality:'low'|'medium'|'high'){
  return { size:quality==='low'?128:256, min:0.45, max:1.0,
    plainMaterials:true, texturedMaterials:true, extraTextures:1 }
}

/** Phase77 ambient occlusion (owner list #4): baked-style AO —
 * procedural cavity/edge darkening aoMap on plain+textured
 * materials plus corner AO strips at building bases. Not SSAO
 * (screen-space pass too costly on UHD 620 Medium); documented. */
export function aoProfile(quality:'low'|'medium'|'high'){
  return { size:quality==='low'?128:256, intensity:quality==='low'?0.55:0.85,
    cornerStrips:quality!=='low', ssao:false, extraTextures:1 }
}

/** Phase78 HDRI (owner list #5): richer procedural equirect
 * environment -> PMREM (sky gradient, sun disc+halo, cloud bands,
 * city skyline, warm lit windows, ground bounce). Honest: this is
 * a generated PMREM environment, NOT an external .hdr file. */
export function hdriProfile(quality:'low'|'medium'|'high',night:boolean){
  return { resolution:quality==='low'?256:quality==='medium'?512:1024,
    intensity:night?0.55:quality==='low'?0.55:0.85,
    sunDisc:true, clouds:quality!=='low', litWindows:true,
    externalHdrFile:false, pmrem:true }
}

/** Phase79 soft shadows (owner list #6): PCFSoft with larger
 * radius, shadow camera follows the player (snapped to 2m grid
 * to avoid swimming) with tighter extent so the same 768 map
 * gives softer, sharper-edged shadows near the action. Medium
 * still updates shadow map every 2nd frame (Phase49 budget). */
export function softShadowProfile(quality:'low'|'medium'|'high'){
  // Phase86: Medium shadow map hid the whole decorated environment on
  // owner PC + SwiftShader (buildings/ground vanished, 14 FPS). Shadows
  // are High-only now; Medium keeps contact grounding + env light.
  return { type:quality==='high'?'PCF':'off', radius:quality==='high'?3:0,
    mapSize:quality==='high'?1536:0,
    followPlayer:quality==='high', snap:2, extent:62,
    everyNFrames:1, mediumShadows:false }
}
export function shadowSnap(v:number,snap:number){ return Math.round(v/snap)*snap }

/** Phase80 particles (owner list #7): unified ambient particle
 * layer — drifting dust/ash/snow motes with soft round sprite,
 * wind drift + wrap, one Points draw call, counts bounded for
 * UHD 620 Medium. Combat bursts/tracers already pooled. */
export function particleProfile(theme:string,quality:'low'|'medium'|'high'){
  const kind=theme==='encirclement'?'snow':theme==='final'||theme==='factory'?'ash':'dust'
  return { kind, count:quality==='low'?90:quality==='medium'?170:420,
    size:kind==='snow'?0.09:0.07, opacity:0.35, wind:theme==='river'?-0.8:-0.45,
    drawCalls:1, softSprite:true }
}

/** Phase81 reflections (owner list #8): true planar Reflector
 * puddle strip on High (second render pass, 512px); Medium keeps
 * env-mapped puddles + streaks (Phase51) with stronger fresnel-
 * look env intensity — planar pass too costly on UHD 620. */
export function reflectionPhase81(quality:'low'|'medium'|'high'){
  return { planar:quality==='high', planarRes:quality==='high'?512:0,
    mode:quality==='high'?'planar-reflector':'env-fallback',
    puddleEnv:quality==='high'?2.6:quality==='medium'?2.4:1.6,
    streakOpacity:quality==='low'?0.12:0.22 }
}

/** Phase82 volumetric light (owner list #9): additive light-shaft
 * cones from sun gaps / searchlights + layered height fog.
 * Honest approximation — not ray-marched volumetrics (too costly
 * on UHD 620). Shaft count/opacity bounded, interior none. */
export function volumetricProfile(theme:string,quality:'low'|'medium'|'high',night:boolean){
  const interior=theme==='house'
  return { shafts:interior||!night?0:quality==='low'?2:quality==='medium'?4:6,
    opacity:night?0.13:0, rayMarched:false,
    searchlightShafts:night&&!interior?2:0, drawCalls:interior?0:1 }
}

/** Phase83 depth of field (owner list #10): ADS focus effect —
 * edge-blur overlay (backdrop-filter, radial mask) + slight FOV
 * tightening while aiming; centre stays sharp. Honest: not a
 * BokehPass depth-buffer blur (too costly on UHD 620 Medium). */
export function dofProfile(quality:'low'|'medium'|'high'){
  return { enabled:quality!=='low', blurPx:quality==='high'?5:3,
    focusRadius:42, adsOnly:true, bokehPass:false }
}
export function dofOpacity(ads:boolean,quality:'low'|'medium'|'high'){
  return ads&&dofProfile(quality).enabled?1:0
}

/** Phase84 motion blur (owner list #11): camera angular-velocity
 * driven edge blur overlay + sprint speed lines feel. Honest:
 * not per-object velocity-buffer motion blur (too costly on
 * UHD 620 Medium); centre stays sharp, strength capped. */
export function motionBlurProfile(quality:'low'|'medium'|'high'){
  return { enabled:quality!=='low', maxBlurPx:quality==='high'?6:4,
    velocityBuffer:false, centreSharp:true }
}
export function motionBlurStrength(angVel:number,quality:'low'|'medium'|'high'){
  if(!motionBlurProfile(quality).enabled) return 0
  return Math.round(Math.min(1,Math.max(0,(angVel-1.2)/5))*100)/100
}

/** Phase85 color grading (owner list #12, final): unified final
 * grade — ACES tone mapping + teal-orange lighting (Phase43/57)
 * + per-theme saturation/contrast/warmth filter now on Medium
 * too (capped, neutral setting respected), vignette overlay.
 * Completes the 12-item owner graphics list (74-85). */
export function finalGradeProfile(theme:string,quality:'low'|'medium'|'high',
  night:boolean,mode:'neutral'|'cinematic'|undefined){
  const g=gradeFor(theme,night,quality)
  return { saturation:mode==='neutral'?1:Math.min(1.24,g.saturation),
    contrast:mode==='neutral'?1:Math.min(1.12,g.contrast),
    warmth:mode==='neutral'?0:g.warmth, brightness:g.brightness,
    vignette:quality==='low'?0.12:0.2, aces:true,
    filter:quality==='high'&&mode!=='neutral' }
}
export function finalGradeFilter(theme:string,quality:'low'|'medium'|'high',
  night:boolean,mode:'neutral'|'cinematic'|undefined){
  const p=finalGradeProfile(theme,quality,night,mode)
  if(!p.filter) return 'none'
  return `saturate(${p.saturation.toFixed(2)}) contrast(${p.contrast.toFixed(2)}) sepia(${(p.warmth*0.55).toFixed(2)}) brightness(${p.brightness.toFixed(2)})`
}
export const GRAPHICS_LIST_PHASES=[74,75,76,77,78,79,80,81,82,83,84,85]

/** Phase86 owner restore ("give me back"): old decorated city
 * spawn view returned, harmful Phase74-85 side effects tamed.
 * Dense buildings both sides close to spawn + tank/crates in
 * first view for every outdoor mission; encirclement becomes a
 * dark snow village (trench/dugouts/izba), not empty white.
 * Daytime light shafts, fog-bank discs, big contact/scorch discs
 * and Medium CSS filter removed (look + FPS). Safe graphics
 * kept: bevel, normal/roughness/AO maps, PMREM HDRI, soft
 * shadows, particles, reflections, night volumetrics, ADS DOF,
 * motion blur, lighting color grade. */
export function phase86Profile(theme:string,quality:'low'|'medium'|'high',night:boolean){
  const interior=theme==='house', snow=theme==='encirclement'
  return { spawnBuildings:interior?0:quality==='low'?8:12,
    buildingX:8.6, buildingInnerFace:6.3,
    village:snow, tank:!interior, crateStacks:interior?0:6,
    sandbagLines:interior?0:4, banners:interior?0:6,
    daytimeShafts:0, daytimeFogBanks:0,
    contactOpacity:0.1, scorchOpacity:0.14,
    cssFilterMedium:false, shafts:night&&!interior?4:0,
    drawCalls:0 }
}
