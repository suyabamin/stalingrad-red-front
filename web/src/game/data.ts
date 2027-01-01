export const BUILD_TAG='phase88-dogfight'
export interface WeaponDef { id:string; name:string; damage:number; fireInterval:number; mag:number; reserve:number; reloadTime:number; auto:boolean; spread:number; adsFov:number }
export const WEAPONS: WeaponDef[] = [
  { id:'mosin', name:'Mosin-Nagant', damage:80, fireInterval:1.15, mag:5, reserve:40, reloadTime:2.6, auto:false, spread:0.0015, adsFov:38 },
  { id:'ppsh', name:'PPSh-41', damage:18, fireInterval:0.085, mag:35, reserve:175, reloadTime:2.2, auto:true, spread:0.016, adsFov:55 },
  // Phase 18: captured MP 40 (owner-uploaded model, key 3)
  { id:'mp40', name:'MP 40 (captured)', damage:16, fireInterval:0.12, mag:32, reserve:128, reloadTime:2.4, auto:true, spread:0.013, adsFov:52 },
  // Phase 22: TT-33 pistol from owner-uploaded WW2 weapons pack (CC-BY-4.0), key 4
  { id:'tt33', name:'TT-33', damage:26, fireInterval:0.24, mag:8, reserve:64, reloadTime:1.7, auto:false, spread:0.009, adsFov:58 },
  // Phase 23: Mauser C96 (captured, CC-BY pack model already loaded), key 5
  { id:'c96', name:'Mauser C96 (captured)', damage:22, fireInterval:0.2, mag:10, reserve:60, reloadTime:2.0, auto:false, spread:0.008, adsFov:56 },
]
export interface ObjectiveDef { text:string; x:number; z:number; enemies:number; y?:number }
export interface MissionDef { id:number; title:string; briefing:string; theme:'river'|'streets'|'house'|'factory'|'encirclement'|'final'|'pavlov'|'airfield'; sky:number; fog:number; ground:number; objectives:ObjectiveDef[] }
const O=(text:string,x:number,z:number,enemies:number,y=0):ObjectiveDef=>({text,x,z,enemies,y})
export const MISSIONS: MissionDef[] = [
 { id:1,title:'Across the Volga',theme:'river',sky:0x8fb4c9,fog:0xa8bfc9,ground:0x6b6248,briefing:'DOCUMENTED context: Soviet troops and supplies crossed the Volga by boat/barge to the Stalingrad bank under fire in 1942. INSPIRED layout: landing stage, cratered bank, trench line and ruined city edge are compressed for play; NOT an exact reconstruction of any single landing site. FICTIONAL gameplay: objectives, enemy spawns and pickups are game design, not documented events.',objectives:[O('Land and secure the jetty',0,-14,2),O('Clear the cratered bank defences',-6,-34,3),O('Break the trench line above the bank',5,-54,4),O('Advance to the ruined city edge',0,-74,4)] },
 { id:2,title:'The Ruined Streets',theme:'streets',sky:0x9db3bd,fog:0xb0b6b0,ground:0x5d5648,briefing:'DOCUMENTED context: Stalingrad street fighting in 1942 was fought building to building through ruined blocks, tram lines and barricades. INSPIRED layout: main street, side alley (alternate route), tram crossing and courtyard are compressed for play; NOT an exact reconstruction of any single street. FICTIONAL gameplay: objectives, enemy spawns and pickups are game design, not documented events.',objectives:[O('Enter the ruined street',0,-18,3),O('Flank through the side alley or push the tram crossing',6,-42,4),O('Clear the courtyard strongpoint',-4,-62,4),O('Secure the far barricade',0,-80,5)] },
 { id:3,title:'House of Resistance',theme:'house',sky:0x93a7b4,fog:0xa9ada6,ground:0x5a5145,briefing:'DOCUMENTED context: Stalingrad house fighting in 1942 was fought room to room and floor to floor inside ruined apartment blocks. INSPIRED layout: a three-storey contested house with two stairwells is compressed for play; NOT an exact reconstruction of any single building. FICTIONAL gameplay: objectives, enemy spawns and pickups are game design, not documented events.',objectives:[O('Breach the ground floor',0,-20,3,0),O('Fight up the east stairwell to the first floor',0,-48,4,3.2),O('Clear the west stairwell to the top floor',-9,-70,4,6.4),O('Hold the upper floor and roof breach',0,-78,5,6.4)] },
 { id:4,title:'Factory District',theme:'factory',sky:0x8ea3ad,fog:0xa3a49c,ground:0x55504a,briefing:'DOCUMENTED context: Stalingrad factory districts (Tractor, Barrikady, Red October plants) were fought over hall by hall in 1942. INSPIRED layout: gate yard, production hall, railway siding and furnace barricade are compressed for play; NOT an exact reconstruction of any single plant (map reference point: Red October site, see /map-reference mission markers). FICTIONAL gameplay: objectives, enemy spawns and pickups are game design. Owner-uploaded 3D assets (T-34, Panzer IV, pillbox, characters) are integrated at owner instruction; licence UNKNOWN — see ASSET_MANIFEST warning before any commercial release.',objectives:[O('Breach the factory gate yard',0,-20,3),O('Clear the production hall',-4,-44,4),O('Secure the railway siding',6,-64,5),O('Take the furnace barricade',0,-82,5)] },
 { id:5,title:'Encirclement',theme:'encirclement',sky:0xaebfca,fog:0xc3c9c6,ground:0x8a8d84,briefing:'DOCUMENTED context: Operation Uranus (Nov 1942) pincers broke through the Axis flanks on the open steppe and encircled the German 6th Army at Stalingrad. INSPIRED layout: snow steppe, trench lines, anti-tank ditch, dugouts and a ruined village rally point are compressed for play; NOT an exact reconstruction of any single breakthrough sector (map reference point is an approximate north-west flank point, see /map-reference mission markers). FICTIONAL gameplay: objectives, enemy spawns and pickups are game design. Owner-uploaded 3D assets (T-34, Panzer IV, pillbox, characters) are integrated at owner instruction; licence UNKNOWN — see ASSET_MANIFEST warning before any commercial release.',objectives:[O('Cross the snow steppe to the first trench',0,-20,4),O('Break the main trench line',-6,-42,4),O('Silence the dugout strongpoint',6,-62,5),O('Reach the village rally point',0,-82,5)] },
 { id:6,title:'The Final Stand',theme:'final',sky:0xc7b299,fog:0xc2b096,ground:0x5e564a,briefing:'DOCUMENTED context: Mamayev Kurgan (Height 102.0), the dominant height over Stalingrad, changed hands repeatedly in 1942 and the encircled 6th Army surrendered in early Feb 1943. INSPIRED layout: cratered slope, sandbag rings, command bunker and summit strongpoint are compressed for play; NOT an exact reconstruction of the height (map reference point: verified Mamayev Kurgan site, see /map-reference mission markers). FICTIONAL gameplay: objectives, enemy spawns and pickups are game design. Owner-uploaded 3D assets (T-34, Panzer IV, pillbox, characters) are integrated at owner instruction; licence UNKNOWN — see ASSET_MANIFEST warning before any commercial release.',objectives:[O('Man the forward sandbag line',0,-20,4),O('Repel the assault on the slope',-6,-42,5),O('Clear the command bunker',6,-62,5),O('Hold the summit strongpoint',0,-82,6)] },
 { id:7,title:"Pavlov's House Vicinity — Vertical Slice",theme:'pavlov',sky:0x93a9b8,fog:0xa9b0a8,ground:0x5d5648,briefing:'DOCUMENTED context: a four-storey apartment block by a square near the Volga was defended in Sep–Nov 1942. INSPIRED layout: street, square and ruined blocks are compressed for play; this is NOT an exact reconstruction (modern OSM footprints carry ±75 m uncertainty). FICTIONAL gameplay: objectives, spawns and pickups are game design, not documented events.',objectives:[O('Cross the square to the fountain',0,-20,3),O('Clear the apartment-block frontage',-6,-46,4),O('Hold the far barricade',5,-70,5)] },
 { id:8,title:'Wings Over Stalingrad — Airfield Dogfight',theme:'airfield',sky:0x8fb8cc,fog:0xa9bcc0,ground:0x5f5a4c,briefing:'DOCUMENTED context: Soviet Yak fighters contested the sky over Stalingrad in 1942-43 against Bf 109s; airfields were lifelines of the battle. INSPIRED layout: a single runway strip with hangars is compressed for play; NOT an exact reconstruction. FICTIONAL gameplay: you fly a Soviet Yak fighter (uploaded Soviet fighter asset, mint.gg CC0) with two wingmen against two waves of Bf 109s, then land. Enemy Bf 109 / Panzer IV assets licence UNKNOWN — see ASSET_MANIFEST.',objectives:[O('Enter your Soviet Yak fighter (E) and take off from the airfield',0,-34,1,14),O('Dogfight Wave 1 — shoot down 2 Bf 109s (Space / left mouse, aim at ◎)',0,-62,2,26),O('Dogfight Wave 2 — shoot down 2 more Bf 109s with your wingmen',0,-62,2,26),O('Land back on the runway marker and stop',0,-6,1)] },
]
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export function damageFalloff(damage:number,distance:number){ return distance<=30?damage:Math.max(damage*0.4,damage-(distance-30)*0.8) }

export const SPEEDS={walk:3.2,sprint:5.2,crouch:1.8,jump:4.5,gravity:9.81}

/** Phase 7 vertical-slice configuration + evidence classification.
 * DOCUMENTED = broadly attested historical context; INSPIRED = compressed/
 * representative layout; FICTIONAL = gameplay invention. No exact
 * reconstruction is claimed. */
export const PAVLOV_SLICE={
  evidence:[
    {item:'Four-storey apartment block defended Sep–Nov 1942 near a square/Volga',level:'DOCUMENTED'},
    {item:'Street/square/block layout, fountain, tram rails, barricades',level:'INSPIRED'},
    {item:'Objectives, enemy spawns, ammo pickups, marker',level:'FICTIONAL'},
    {item:'Modern OSM footprint positions (±75 m uncertainty, Phase 6)',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:8},
  pickups:[
    {kind:'mosin',x:-3.5,z:2,amount:20},{kind:'ppsh',x:6.5,z:-34,amount:105},
    {kind:'mosin',x:-9.5,z:-58,amount:20},{kind:'ppsh',x:3,z:-64,amount:105},
  ] as const,
  detail:{low:{rubble:90,bricks:60,wireLoops:12,smoke:2,fireLights:0},
          medium:{rubble:220,bricks:160,wireLoops:24,smoke:4,fireLights:1},
          high:{rubble:420,bricks:320,wireLoops:40,smoke:6,fireLights:2}},
}

/** Phase 9 Mission 01 campaign configuration + evidence classification. */
export const MISSION01={
  evidence:[
    {item:'Volga boat/barge crossings to the Stalingrad bank under fire, 1942',level:'DOCUMENTED'},
    {item:'Jetty, landing craft, cratered bank, trench, city-edge layout',level:'INSPIRED'},
    {item:'Objectives, enemy spawn points, ammo pickups, marker',level:'FICTIONAL'},
    {item:'No single documented landing site is reconstructed',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:10},
  // deterministic enemy spawn anchors per objective (count matches objectives)
  enemySpawns:[
    [{x:-6,z:-18},{x:7,z:-20}],
    [{x:-9,z:-36},{x:-2,z:-40},{x:6,z:-37}],
    [{x:-8,z:-56},{x:-1,z:-60},{x:6,z:-57},{x:10,z:-62}],
    [{x:-9,z:-74},{x:-3,z:-78},{x:4,z:-75},{x:9,z:-79}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-4,z:-6,amount:20},{kind:'ppsh',x:7,z:-30,amount:105},
    {kind:'mosin',x:-8,z:-50,amount:20},{kind:'ppsh',x:4,z:-68,amount:105},
  ] as const,
  detail:{low:{rubble:70,reeds:40,smoke:2,fireLights:0},
          medium:{rubble:170,reeds:110,smoke:4,fireLights:1},
          high:{rubble:320,reeds:220,smoke:6,fireLights:2}},
}

/** Phase 10 Mission 02 campaign configuration + evidence classification. */
export const MISSION02={
  evidence:[
    {item:'Building-to-building street fighting in ruined Stalingrad, 1942',level:'DOCUMENTED'},
    {item:'Main street, side alley alternate route, tram crossing, courtyard, barricade layout',level:'INSPIRED'},
    {item:'Objectives, enemy spawn points, ammo pickups, marker',level:'FICTIONAL'},
    {item:'No single documented street is reconstructed',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:10},
  // alternate route: east alley x in [8.5,12] runs z -24..-56, rejoins at courtyard
  routes:{main:{minX:-7,maxX:7,minZ:-91,maxZ:15},alley:{minX:8.5,maxX:12,minZ:-56,maxZ:-24}} as const,
  enemySpawns:[
    [{x:-6,z:-20},{x:2,z:-23},{x:8,z:-19}],
    [{x:-7,z:-44},{x:0,z:-47},{x:7,z:-43},{x:10.5,z:-50}],
    [{x:-9,z:-62},{x:-3,z:-66},{x:4,z:-63},{x:9,z:-67}],
    [{x:-9,z:-80},{x:-4,z:-84},{x:1,z:-81},{x:6,z:-85},{x:10,z:-80}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-5,z:-8,amount:20},{kind:'ppsh',x:10.5,z:-34,amount:105},
    {kind:'mosin',x:-8,z:-56,amount:20},{kind:'ppsh',x:5,z:-74,amount:105},
  ] as const,
  detail:{low:{rubble:80,bricks:50,smoke:2,fireLights:0},
          medium:{rubble:190,bricks:130,smoke:4,fireLights:1},
          high:{rubble:340,bricks:260,smoke:6,fireLights:2}},
}

/** Phase 11 Mission 03 House of Resistance: multi-level interior.
 * Floor tops: ground 0, level2 3.2, level3 6.4. East stair x~9.25 rises
 * z-30->-46; west stair x~-9.25 rises z-52->-68. Objectives are y-aware. */
export const MISSION03={
  evidence:[
    {item:'Room-to-room, floor-to-floor house fighting in Stalingrad, 1942',level:'DOCUMENTED'},
    {item:'Three-storey house, two stairwells, partitioned rooms layout',level:'INSPIRED'},
    {item:'Objectives, enemy spawn points, ammo pickups, marker',level:'FICTIONAL'},
    {item:'No single documented building is reconstructed',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:10},
  floors:[0,3.2,6.4] as const,
  stairs:[
    {x:9.25,zFrom:-30,zTo:-46,yFrom:0,yTo:3.2},
    {x:-9.25,zFrom:-52,zTo:-68,yFrom:3.2,yTo:6.4},
  ] as const,
  enemySpawns:[
    [{x:-7,z:-18,y:0},{x:3,z:-24,y:0},{x:8,z:-16,y:0}],
    [{x:9,z:-48,y:3.2},{x:2,z:-44,y:3.2},{x:-6,z:-50,y:3.2},{x:-10,z:-42,y:3.2}],
    [{x:-9,z:-72,y:6.4},{x:-3,z:-66,y:6.4},{x:4,z:-70,y:6.4},{x:9,z:-64,y:6.4}],
    [{x:-8,z:-80,y:6.4},{x:-3,z:-76,y:6.4},{x:2,z:-81,y:6.4},{x:7,z:-77,y:6.4},{x:10,z:-81,y:6.4}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-5,z:-14,y:0,amount:20},{kind:'ppsh',x:9.2,z:-40,y:1.6,amount:105},
    {kind:'mosin',x:-8,z:-56,y:3.2,amount:20},{kind:'ppsh',x:6,z:-74,y:6.4,amount:105},
  ] as const,
  detail:{low:{rubble:70,bricks:50,smoke:2,fireLights:0,lamps:1},
          medium:{rubble:170,bricks:120,smoke:3,fireLights:1,lamps:3},
          high:{rubble:300,bricks:240,smoke:5,fireLights:2,lamps:5}},
}

/** Phase 12 Mission 04 Factory District + owner-uploaded asset integration.
 * Owner explicitly instructed using their uploaded 3D assets in missions.
 * Licence status per repo audit: panzergrenadier CC0 (Godot integration
 * report); tank-battle/environment downloads UNKNOWN — integrated at owner
 * instruction with warning recorded in ASSET_MANIFEST.md; verify/replace
 * before commercial publication. Web copies are the optimized derivatives
 * from assets/library/derived/integrated/opt (vertex-colour, decimated). */
export const MISSION04={
  evidence:[
    {item:'Factory-district fighting around Stalingrad plants, 1942',level:'DOCUMENTED'},
    {item:'Gate yard, production hall, railway siding, furnace barricade layout',level:'INSPIRED'},
    {item:'Objectives, enemy spawn points, ammo pickups, marker',level:'FICTIONAL'},
    {item:'Map reference point = Red October plant site (verified site point, Phase 5); layout is not that plant',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:10},
  mapReference:{featureId:'red-october',lngLat:[44.5610,48.7540]} as const,
  uploadedAssets:[
    {key:'t34',file:'t34.glb',label:'T-34 wreck (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'panzeriv',file:'panzer_iv.glb',label:'Panzer IV wreck (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'pillbox',file:'pillbox.glb',label:'Pillbox (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'rubblepile',file:'rubble_pile.glb',label:'Rubble pile (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'wallbrick',file:'wall_brick.glb',label:'Brick wall section (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'carwreck',file:'car_wreck.glb',label:'Car wreck (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'lamppost',file:'lamppost.glb',label:'Lamppost (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'barrelfire',file:'barrel_fire.glb',label:'Burning barrel (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'panzergrenadier',file:'panzergrenadier.glb',label:'Panzergrenadier enemy variant (owner upload)',licence:'CC0 per Godot integration report'},
    {key:'sentinel',file:'red_star_sentinel.glb',label:'Red Star Sentinel friendly guard (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    // Phase 18 combat assets
    {key:'mp40',file:'mp40.glb',label:'MP 40 (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'sovietfighter',file:'soviet_fighter.glb',label:'Soviet Yak fighter (uploaded vintage fighter)',licence:'CC0 mint.gg per Godot asset audit'},
    {key:'bf109',file:'bf109.glb',label:'Bf 109 fighter (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'mosinview',file:'mosin_viewmodel.glb',label:'Mosin viewmodel (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'aagun',file:'anti_aircraft_gun.glb',label:'AA gun emplacement (owner upload)',licence:'UNKNOWN — owner instruction, verify before commercial release'},
    {key:'teammate',file:'soviet_teammate.glb',label:'Red Army male teammate Volkov (owner upload)',licence:'CC0 per Godot integration report'},
  ] as const,
  enemySpawns:[
    [{x:-7,z:-18},{x:2,z:-22},{x:8,z:-17}],
    [{x:-9,z:-42},{x:-3,z:-47},{x:4,z:-43},{x:9,z:-48}],
    [{x:-9,z:-62},{x:-4,z:-67},{x:2,z:-63},{x:7,z:-68},{x:10,z:-61}],
    [{x:-9,z:-80},{x:-4,z:-84},{x:1,z:-81},{x:6,z:-85},{x:10,z:-80}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-5,z:-8,amount:20},{kind:'ppsh',x:8,z:-36,amount:105},
    {kind:'mosin',x:-8,z:-56,amount:20},{kind:'ppsh',x:5,z:-76,amount:105},
  ] as const,
  detail:{low:{rubble:80,bricks:50,smoke:2,fireLights:0},
          medium:{rubble:190,bricks:130,smoke:4,fireLights:1},
          high:{rubble:340,bricks:260,smoke:6,fireLights:2}},
}

/** Phase 13 Mission 05 Encirclement (Operation Uranus steppe breakthrough).
 * Map reference point is an APPROXIMATE north-west flank point only —
 * the playable layout is INSPIRED/compressed, not a documented sector. */
export const MISSION05={
  evidence:[
    {item:'Operation Uranus flank breakthroughs encircling 6th Army, Nov 1942',level:'DOCUMENTED'},
    {item:'Snow steppe, trench lines, AT ditch, dugouts, village rally layout',level:'INSPIRED'},
    {item:'Objectives, enemy spawn points, ammo pickups, marker',level:'FICTIONAL'},
    {item:'Map reference point is approximate NW-flank, not a verified site',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:10},
  mapReference:{lngLat:[44.4200,48.8000],status:'approximate'} as const,
  uploadedAssets:MISSION04.uploadedAssets,
  enemySpawns:[
    [{x:-8,z:-20},{x:-2,z:-24},{x:4,z:-21},{x:9,z:-25}],
    [{x:-9,z:-42},{x:-4,z:-46},{x:2,z:-43},{x:8,z:-47}],
    [{x:-8,z:-62},{x:-3,z:-66},{x:3,z:-63},{x:8,z:-67},{x:11,z:-61}],
    [{x:-9,z:-80},{x:-4,z:-84},{x:1,z:-81},{x:6,z:-85},{x:10,z:-80}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-5,z:-8,amount:20},{kind:'ppsh',x:8,z:-34,amount:105},
    {kind:'mosin',x:-8,z:-54,amount:20},{kind:'ppsh',x:5,z:-74,amount:105},
  ] as const,
  detail:{low:{rubble:60,tufts:80,wireLoops:14,snow:250,smoke:2,fireLights:0},
          medium:{rubble:140,tufts:200,wireLoops:28,snow:600,smoke:4,fireLights:1},
          high:{rubble:260,tufts:380,wireLoops:44,snow:1100,smoke:6,fireLights:2}},
}

/** Phase 14 Mission 06 Final Stand (campaign ending, Mamayev-inspired). */
export const MISSION06={
  evidence:[
    {item:'Mamayev Kurgan height contested repeatedly; 6th Army surrender early Feb 1943',level:'DOCUMENTED'},
    {item:'Cratered slope, sandbag rings, command bunker, summit strongpoint layout',level:'INSPIRED'},
    {item:'Objectives, enemy spawn points, ammo pickups, marker, campaign ending text',level:'FICTIONAL'},
    {item:'Map reference point = verified Mamayev Kurgan site; layout is not that height',level:'INSPIRED'},
  ] as const,
  bounds:{minX:-13,maxX:13,minZ:-91,maxZ:15},
  spawn:{x:0,z:10},
  mapReference:{featureId:'mamaev-kurgan',lngLat:[44.5369,48.7425],status:'verified-site'} as const,
  campaignEnding:{title:'Campaign Complete — Stalingrad Holds',
    text:'The strongpoint holds at dawn. From the Volga landing to the summit, the city was not taken. (Fictional campaign ending; historical context in briefing.)'} as const,
  uploadedAssets:MISSION04.uploadedAssets,
  enemySpawns:[
    [{x:-8,z:-20},{x:-2,z:-24},{x:4,z:-21},{x:9,z:-25}],
    [{x:-9,z:-42},{x:-4,z:-46},{x:1,z:-43},{x:6,z:-47},{x:10,z:-41}],
    [{x:-8,z:-62},{x:-3,z:-66},{x:3,z:-63},{x:8,z:-67},{x:11,z:-61}],
    [{x:-10,z:-80},{x:-6,z:-84},{x:-1,z:-81},{x:4,z:-85},{x:8,z:-81},{x:11,z:-84}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-5,z:-8,amount:20},{kind:'ppsh',x:8,z:-34,amount:105},
    {kind:'mosin',x:-8,z:-54,amount:20},{kind:'ppsh',x:5,z:-74,amount:105},
  ] as const,
  detail:{low:{rubble:80,bricks:50,wireLoops:14,smoke:2,fireLights:0},
          medium:{rubble:190,bricks:130,wireLoops:28,smoke:4,fireLights:1},
          high:{rubble:340,bricks:260,wireLoops:44,smoke:6,fireLights:2}},
}

/** Phase 88 Mission 08 airfield dogfight: Soviet Yak vs Bf 109 waves.
 * Objectives are flight stages (take off -> enemy plane -> tank ->
 * land), gated by phase87.mission8Stage, not the ground marker gate. */
export const MISSION08={
  evidence:[
    {item:'Captured-aircraft evaluation flights and Stalingrad airfield lifeline, 1942-43',level:'DOCUMENTED'},
    {item:'Runway strip, hangars, flag poles, AA/AT emplacements layout',level:'INSPIRED'},
    {item:'Player flight, enemy fighter circuit, Panzer IV target, landing marker',level:'FICTIONAL'},
  ] as const,
  bounds:{minX:-170,maxX:170,minZ:-230,maxZ:90},
  spawn:{x:3.4,z:8},
  planeSpawn:{x:0,y:1.7,z:2,yaw:0},
  runway:{x:0,zFrom:14,zTo:-92,width:9},
  landingMarker:{x:0,z:-6,radius:16},
  tankSpawn:{x:8,z:-58},
  enemySpawns:[
    [{x:-7,z:-14},{x:7,z:-18}],
    [{x:-8,z:-40},{x:8,z:-44}],
    [{x:-6,z:-62},{x:5,z:-70}],
    [{x:6,z:-26}],
  ] as const,
  pickups:[
    {kind:'mosin',x:-4,z:-6,amount:20},{kind:'ppsh',x:7,z:-34,amount:105},
  ] as const,
}
