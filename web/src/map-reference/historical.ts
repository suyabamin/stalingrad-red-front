// Phase 4: historical Stalingrad research register.
// Only coordinates cross-checked in >=2 sources are marked verified and shown
// on the map. Others stay in the manifest with lngLat=null (never guessed).
export interface HistoricalFeature {
  id: string; name: string; kind: 'landmark'|'factory'|'district'|'control-point'
  lngLat: [number, number] | null; confidence: 'verified'|'probable'|'unlocated'
  note: string; sourceIds: string[]
}
export const HISTORICAL_SOURCES = [
  { id:'commons-maps', title:'Category: Maps of the Battle of Stalingrad (95 files, per-file licence varies)',
    url:'https://commons.wikimedia.org/wiki/Category:Maps_of_the_Battle_of_Stalingrad',
    rights:'Check each file page; category itself grants no rights. US-govt-derived maps are PD.' },
  { id:'ziemke', title:'Stalingrad to Berlin: The German Defeat in the East (US Army CMH, 1968)',
    url:'https://www.ibiblio.org/hyperwar/USA/USA-EF-Defeat/index.html',
    rights:'US government work, public domain. Maps incl. Stalingrad Nov-Dec 1942.' },
  { id:'govinfo-ziemke', title:'Same CMH volume PDF via govinfo',
    url:'https://www.govinfo.gov/content/pkg/GOVPUB-D114-PURL-gpo20371/pdf/GOVPUB-D114-PURL-gpo20371.pdf',
    rights:'US government work, public domain.' },
  { id:'wikivoyage', title:'Volgograd travel guide (coordinates cross-check)',
    url:'https://en.wikivoyage.org/wiki/VOG', rights:'CC BY-SA; coordinates are facts.' },
  { id:'osm', title:'OpenStreetMap / OpenFreeMap tiles (modern geography only)',
    url:'https://www.openstreetmap.org/copyright', rights:'ODbL, attribution required. NOT 1942 evidence.' },
  { id:'commons-innenstadt', title:'Stalingrad Innenstadt November 1942 (Graf zu Pappenheim, hand-drawn)',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_Innenstadt_November_1942.jpg',
    rights:'Public domain per file page (checked 2026-12-27 via Commons API). Schematic, not survey-grade.' },
  { id:'commons-industrie', title:'Stalingrad Industriekomplexe Planquadrate (Graf zu Pappenheim, hand-drawn)',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_Industriekomplexe_Planquadrate.jpg',
    rights:'Public domain per file page (checked 2026-12-27 via Commons API). Schematic grid sketch.' },
  { id:'gem-red-october', title:'VMK Red October steel plant location (Global Energy Monitor)',
    url:'https://Www.gem.wiki/VMK_Red_October_steel_plant',
    rights:'Coordinates are facts; page text not copied. Cross-checked vs OSM plant addresses.' },
] as const
export const HISTORICAL_FEATURES: HistoricalFeature[] = [
  { id:'pavlovs-house', name:"Pavlov's House", kind:'landmark', lngLat:[44.5315,48.7160],
    confidence:'verified', note:'Held ~60 days Sep-Nov 1942; rebuilt, Sovetskaya 39. Coords agree Wikivoyage + OSM-derived listings within ~50m.',
    sourceIds:['wikivoyage','osm'] },
  { id:'mamaev-kurgan', name:'Mamayev Kurgan (Height 102.0)', kind:'landmark', lngLat:[44.5369,48.7425],
    confidence:'verified', note:'Dominant height, changed hands repeatedly. Modern memorial on site.',
    sourceIds:['wikivoyage','osm'] },
  { id:'volgograd-centre', name:'City centre / central station area (control point)', kind:'control-point',
    lngLat:[44.513,48.708], confidence:'verified', note:'Phase 1 AOI centre; alignment control point only.',
    sourceIds:['osm'] },
{ id:'tractor-factory', name:'Stalingrad Tractor Factory (STZ)', kind:'factory', lngLat:[44.6029,48.7938],
    confidence:'verified', note:'Modern VgTZ plant on same site; OSM relation 11663246 centroid. 1942 footprint shown on PD Industriekomplexe sketch (Traktorenwerk). Site point, not 1942 building outline.',
    sourceIds:['osm','commons-industrie'] },
{ id:'barrikady', name:'Barrikady Gun Factory', kind:'factory', lngLat:[44.5829,48.7767],
    confidence:'verified', note:'Modern Titan-Barrikady on same site; OSM way 99192963. Labelled Geschuetzfabrik Barrikaden on PD sketch. Site point only.',
    sourceIds:['osm','commons-industrie'] },
{ id:'red-october', name:'Red October Steel Plant', kind:'factory', lngLat:[44.5610,48.7540],
    confidence:'verified', note:'GEM exact plant coords 48.754025,44.561004; OSM addresses at Lenina 110 fall inside same plant area. Labelled Stahlwerk Roter Oktober on PD sketch. Site point only.',
    sourceIds:['gem-red-october','osm','commons-industrie'] },
  { id:'grain-elevator', name:'Grain Elevator', kind:'landmark', lngLat:null,
    confidence:'unlocated', note:'Southern strongpoint Sep 1942; modern structure differs, coords pending verification.',
    sourceIds:['ziemke'] },
{ id:'univermag', name:'Univermag Department Store (Paulus HQ, surrender)', kind:'landmark', lngLat:[44.5165,48.7086],
    confidence:'verified', note:'Central Univermag, Ploshchad Pavshikh Bortsov 2; OSM way 124698047. Labelled Kaufhaus UniwerMAG on PD Innenstadt sketch. Note: some web sources print wrong coords (48.42,44.30) - rejected.',
    sourceIds:['osm','commons-innenstadt'] },
]
export const verifiedFeatures = () => HISTORICAL_FEATURES.filter(f=>f.confidence==='verified'&&f.lngLat)
// Phase 5: per-file rights-checked 1942 map candidates + georeferencing.
// Only PD/CC files may be bundled; others are register-only (never copied).
export interface MapCandidate { id:string; file:string; url:string; rights:string;
  usable:boolean; kind:string; note:string }
export const MAP_CANDIDATES: MapCandidate[] = [
  { id:'innenstadt-1942', file:'Stalingrad Innenstadt November 1942.jpg',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_Innenstadt_November_1942.jpg',
    rights:'Public domain', usable:true, kind:'hand-drawn city-centre sketch',
    note:'14040x10200. Shows Univermag, Pavlov house, Hauptbahnhof, Volga. North approx. right. Schematic distortion - overlay NOT enabled.' },
  { id:'industrie-planquadrate', file:'Stalingrad Industriekomplexe Planquadrate.jpg',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_Industriekomplexe_Planquadrate.jpg',
    rights:'Public domain', usable:true, kind:'hand-drawn factory-district grid sketch',
    note:'4650x6590. Traktorenwerk, Barrikaden, Roter Oktober labelled. 3 factory GCPs recorded; no independent check point, overlay NOT enabled.' },
  { id:'barrikady-16-18oct', file:'Stalingrad Geschützfabrik Barrikaden 16.-18.10.1942.jpg',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_Gesch%C3%BCtzfabrik_Barrikaden_16.-18.10.1942.jpg',
    rights:'Public domain', usable:true, kind:'hand-drawn tactical sketch',
    note:'4765x6275. Candidate for factory-district detail; not yet georeferenced.' },
  { id:'getreidesilo', file:'Stalingrad Getreidesilo Umgebungskarte.jpg',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_Getreidesilo_Umgebungskarte.jpg',
    rights:'Public domain', usable:true, kind:'hand-drawn grain-elevator area sketch',
    note:'4330x4670. Grain Elevator still unlocated in register until GCPs verified.' },
  { id:'city-1942-ccbysa', file:'Stalingrad city 1942.png',
    url:'https://commons.wikimedia.org/wiki/File:Stalingrad_city_1942.png',
    rights:'CC BY-SA 4.0 (Christophe cage, based on OSM)', usable:true, kind:'modern derivative city map',
    note:'1018x1100, low detail. Share-alike obligations if bundled; not bundled.' },
  { id:'ziemke-cmh', file:'Stalingrad to Berlin CMH maps (1968)',
    url:'https://www.ibiblio.org/hyperwar/USA/USA-EF-Defeat/index.html',
    rights:'Public domain (US government)', usable:true, kind:'operational maps',
    note:'Regional scale, not street-level georeferencing source.' },
]
// Ground control points: pixel fractions (x right, y down) read off the PD
// sketches, paired with verified modern site coordinates above.
export const GEOREFERENCE_GCPS = [
  { mapId:'industrie-planquadrate', featureId:'tractor-factory', pixel:[0.82,0.27], lngLat:[44.6029,48.7938] },
  { mapId:'industrie-planquadrate', featureId:'barrikady', pixel:[0.40,0.57], lngLat:[44.5829,48.7767] },
  { mapId:'industrie-planquadrate', featureId:'red-october', pixel:[0.20,0.78], lngLat:[44.5610,48.7540] },
  { mapId:'innenstadt-1942', featureId:'univermag', pixel:[0.20,0.47], lngLat:[44.5165,48.7086] },
  { mapId:'innenstadt-1942', featureId:'pavlovs-house', pixel:[0.625,0.575], lngLat:[44.5315,48.7160] },
] as const
export const GEOREFERENCE_STATUS =
  'PARTIAL: PD maps + GCPs recorded. Innenstadt has only 2 verified GCPs ' +
  '(affine needs >=3); Industrie has 3 GCPs but no independent check point ' +
  'and both sketches are hand-drawn/schematic, so no image overlay is ' +
  'enabled and no RMSE is claimed. Next: 4th GCP (station/Mamayev) + check point.'

// Phase 12: mission map metadata — where each playable mission sits
// geographically as a REFERENCE point. Layouts are INSPIRED/compressed,
// not reconstructions; reference points reuse verified site points where
// available and are labelled approximate otherwise.
export interface MissionMapMeta { missionId:number; title:string;
  lngLat:[number,number]; featureIds:string[]; evidence:string; note:string;
  status:'playable'|'slice'; pointKind:'verified-site'|'reference'|'approximate' }
export const MISSION_MAP_METADATA: MissionMapMeta[] = [
  { missionId:1, title:'Across the Volga', lngLat:[44.5400,48.7160],
    featureIds:['pavlovs-house'], evidence:'INSPIRED', status:'playable', pointKind:'reference',
    note:'Volga bank reference east of Pavlov House area; no single documented landing site is reconstructed.' },
  { missionId:2, title:'The Ruined Streets', lngLat:[44.5130,48.7080],
    featureIds:['volgograd-centre','univermag'], evidence:'INSPIRED', status:'playable', pointKind:'reference',
    note:'City-centre street fighting reference; layout compressed, not a specific street.' },
  { missionId:3, title:'House of Resistance', lngLat:[44.5200,48.7120],
    featureIds:['univermag'], evidence:'INSPIRED', status:'playable', pointKind:'reference',
    note:'Contested apartment-block reference near city centre; not a specific building.' },
  { missionId:4, title:'Factory District', lngLat:[44.5610,48.7540],
    featureIds:['red-october','barrikady','tractor-factory'], evidence:'INSPIRED', status:'playable', pointKind:'verified-site',
    note:'Reference point = Red October plant site (verified site point); playable layout compresses gate yard/hall/siding, not that plant. Barrikady and Tractor Factory sites are further north along the Volga.' },
  { missionId:5, title:'Encirclement', lngLat:[44.4200,48.8000],
    featureIds:['mamaev-kurgan'], evidence:'INSPIRED', status:'playable', pointKind:'approximate',
    note:'Approximate north-west flank reference for the Operation Uranus breakthrough context; NOT a verified site and the playable steppe layout is compressed, not a documented sector. Mamayev Kurgan is the city reference the pincer closed behind.' },
  { missionId:6, title:'The Final Stand', lngLat:[44.5369,48.7425],
    featureIds:['mamaev-kurgan'], evidence:'INSPIRED', status:'playable', pointKind:'verified-site',
    note:'Reference point = Mamayev Kurgan verified site; playable slope/bunker/summit layout compressed, not that height.' },
  { missionId:7, title:"Pavlov's House Vicinity — Vertical Slice", lngLat:[44.5315,48.7160],
    featureIds:['pavlovs-house'], evidence:'DOCUMENTED site / INSPIRED layout', status:'slice', pointKind:'verified-site',
    note:'Verified Pavlov House site point (±75 m); square/block layout compressed for play.' },
]
