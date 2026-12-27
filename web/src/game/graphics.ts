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
  river:        { skyTop:0x9fc2da, skyHorizon:0xd8e2da, fog:0xc2d0c8, fogNear:46, fogFar:240, sun:0xffe7c4, sunIntensity:2.9, sunPos:[55,38,-30], hemiSky:0xcfe0ec, hemiGround:0x57503e, hemiIntensity:0.95, exposure:1.16, shadowExtent:62, dust:140, clouds:10 },
  streets:      { skyTop:0xaec4d2, skyHorizon:0xcfd0c2, fog:0xbfc2b2, fogNear:38, fogFar:215, sun:0xffebce, sunIntensity:2.6, sunPos:[42,58,28],  hemiSky:0xc2d2de, hemiGround:0x60543f, hemiIntensity:1.0,  exposure:1.14, shadowExtent:58, dust:220, clouds:8 },
  house:        { skyTop:0x9db4c2, skyHorizon:0xbcc4ba, fog:0xadb6ac, fogNear:32, fogFar:195, sun:0xffe3bc, sunIntensity:2.35,sunPos:[35,52,20],  hemiSky:0xb4c8d4, hemiGround:0x554b39, hemiIntensity:1.1,  exposure:1.18, shadowExtent:52, dust:320, clouds:6 },
  factory:      { skyTop:0xa8b8c0, skyHorizon:0xc6bba6, fog:0xb7ab96, fogNear:36, fogFar:210, sun:0xffdfb2, sunIntensity:2.7, sunPos:[-48,44,-20],hemiSky:0xbecdd2, hemiGround:0x594d3c, hemiIntensity:0.95, exposure:1.15, shadowExtent:60, dust:300, clouds:7 },
  encirclement: { skyTop:0xbcd4e6, skyHorizon:0xe2eaec, fog:0xd6e0e0, fogNear:48, fogFar:255, sun:0xfff3dc, sunIntensity:2.8, sunPos:[60,34,10],  hemiSky:0xdceaf4, hemiGround:0x969a90, hemiIntensity:1.1,  exposure:1.12, shadowExtent:66, dust:90,  clouds:12 },
  final:        { skyTop:0xb8a2ac, skyHorizon:0xecc9a0, fog:0xd6b996, fogNear:40, fogFar:230, sun:0xffd09a, sunIntensity:3.1, sunPos:[-58,26,-45],hemiSky:0xd4c2b2, hemiGround:0x60503e, hemiIntensity:0.9,  exposure:1.19, shadowExtent:62, dust:200, clouds:9 },
  pavlov:       { skyTop:0xa8c0ce, skyHorizon:0xd0d4c0, fog:0xbec2b0, fogNear:38, fogFar:220, sun:0xffe6c0, sunIntensity:2.75,sunPos:[48,50,24],  hemiSky:0xc4d6e2, hemiGround:0x5c5340, hemiIntensity:1.0,  exposure:1.16, shadowExtent:58, dust:240, clouds:8 },
}
export function lookFor(theme: string): MissionLook {
  return MISSION_LOOKS[theme] ?? MISSION_LOOKS.streets
}
/** Instanced detail scatter counts per quality tier (Phase 22). */
export function detailCounts(quality: 'low' | 'medium' | 'high') {
  return quality === 'high'
    ? { beams: 90, planks: 140, casings: 220, poles: 12, balloons: 3, dustScale: 1 }
    : quality === 'medium'
      ? { beams: 55, planks: 85, casings: 120, poles: 10, balloons: 2, dustScale: 0.65 }
      : { beams: 26, planks: 40, casings: 0, poles: 8, balloons: 1, dustScale: 0.35 }
}
/** Shadow map size per quality (0 = shadows off on low). */
export function shadowMapSize(quality: 'low' | 'medium' | 'high') {
  return quality === 'high' ? 2048 : quality === 'medium' ? 1536 : 0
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
export function groundTint(theme:string){ return theme==='encirclement'?0xdde4e4:theme==='river'?0x8a7a60:0x8f7d64 }
export function roadTint(){ return 0xcabfa8 }
/** Phase24 window glass: blue-grey reflective, never pure black. */
export const WINDOW_GLASS=0x35485a
export const WINDOW_BROKEN=0x222a30
/** Phase24 viewmodel lighting: warm fill + cool rim, cheap point lights. */
export function viewmodelLights(){ return { fill:0.85, rim:0.5 } }
