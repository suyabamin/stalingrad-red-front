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
  river:        { skyTop:0x5f87a8, skyHorizon:0xc7d3d2, fog:0xaebfbe, fogNear:38, fogFar:210, sun:0xffe3c0, sunIntensity:2.7, sunPos:[55,38,-30], hemiSky:0xbdd3e2, hemiGround:0x4c4638, hemiIntensity:0.8,  exposure:1.1,  shadowExtent:62, dust:140, clouds:10 },
  streets:      { skyTop:0x6d7f8c, skyHorizon:0xb9bcb2, fog:0xa9ada2, fogNear:30, fogFar:185, sun:0xffe8cc, sunIntensity:2.4, sunPos:[42,58,28],  hemiSky:0xaebfcc, hemiGround:0x554a3a, hemiIntensity:0.85, exposure:1.08, shadowExtent:58, dust:220, clouds:8 },
  house:        { skyTop:0x5d707e, skyHorizon:0xa8b0a8, fog:0x9aa39c, fogNear:26, fogFar:170, sun:0xffdfb8, sunIntensity:2.1, sunPos:[35,52,20],  hemiSky:0x9fb4c2, hemiGround:0x4a4234, hemiIntensity:0.95, exposure:1.12, shadowExtent:52, dust:320, clouds:6 },
  factory:      { skyTop:0x64707a, skyHorizon:0xb3a894, fog:0xa39a8a, fogNear:28, fogFar:180, sun:0xffd9ae, sunIntensity:2.5, sunPos:[-48,44,-20],hemiSky:0xa8b6bd, hemiGround:0x4e4438, hemiIntensity:0.8,  exposure:1.09, shadowExtent:60, dust:300, clouds:7 },
  encirclement: { skyTop:0x7d99b4, skyHorizon:0xd6dee2, fog:0xc9d2d2, fogNear:40, fogFar:225, sun:0xfff0d8, sunIntensity:2.6, sunPos:[60,34,10],  hemiSky:0xc8d8e6, hemiGround:0x8a8d84, hemiIntensity:0.95, exposure:1.06, shadowExtent:66, dust:90,  clouds:12 },
  final:        { skyTop:0x7a6a72, skyHorizon:0xe0bd96, fog:0xc7ab8e, fogNear:32, fogFar:200, sun:0xffc890, sunIntensity:2.9, sunPos:[-58,26,-45],hemiSky:0xc4b2a4, hemiGround:0x554636, hemiIntensity:0.75, exposure:1.13, shadowExtent:62, dust:200, clouds:9 },
  pavlov:       { skyTop:0x667e90, skyHorizon:0xbfc2b2, fog:0xaab0a2, fogNear:30, fogFar:190, sun:0xffe2bc, sunIntensity:2.55,sunPos:[48,50,24],  hemiSky:0xb2c4d2, hemiGround:0x524a3a, hemiIntensity:0.85, exposure:1.1,  shadowExtent:58, dust:240, clouds:8 },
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
