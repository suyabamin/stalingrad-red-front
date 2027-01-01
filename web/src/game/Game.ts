import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RELEASE_SAFE, filterAssetDefs } from './release'
import { MISSIONS, WEAPONS, SPEEDS, PAVLOV_SLICE, MISSION01, MISSION02, MISSION03, MISSION04, MISSION05, MISSION06, MISSION08, clamp, damageFalloff, type MissionDef } from './data'
import { GameAudio } from './audio'
import { SQUAD, allyFollowTarget, aircraftDamage, aaHit, aircraftInMission, losClear, nearestVisible, pickCover, steerWaypoint, WEAPON_FEEL, stepRecoil, reloadStage, reloadPose, switchPose, burstStep, spreadFactor, dryFireAction, hitmarkDuration, aaStep, aaReloadDone, AA_MAG, relativeBearing, panForBearing, viewmodelYaw, reloadStageAudible, planeCircuit, hudDue, type AircraftState, type BurstState, type AAGun } from './combat'
import type { BoxDef, Physics } from './physics'
import { presentationFor, ENEMY_ROLES, officerAuraBonus, interactablesFor, resolveInteract, nearestInteractable, type EnemyRole, type InteractDef } from './presentation'
import { DIFFICULTIES, difficultyFor, scaledEnemyHp, scaledEnemyDamage, encounterFor, roleForEncounter, canUseInteract, capReserve, artilleryDamage, makeCheckpoint, checkpointLabel, regroupPlan, formationSlot, type Difficulty, type Checkpoint } from './gameplay'
import { canStartReload, reloadTake, shotBlockedByEnv, objectiveReady, EdgeTrigger, pushOutOfBoxes, FrameStats, parseRoute } from './qa'
import { inputResetOnBlur } from './rc'
import { BF109_MODEL_YAW, BF109_PROP_Z, SOVIET_MODEL_YAW, SOVIET_PROP_Z, DOGFIGHT, dogfightWaveTotal, targetCue, PANZERIV_MODEL_YAW, PLANE, PLANE_CONTROLS_HINT, newFlight, stepFlight, flightVerticalSpeed, planeCanTakeOff, planeLanded, mission8Stage, type Mission8Progress, TANK, tankInMission, gunDamage, pickTankTarget, stepTankAmmo, type TankAmmo, AT_GUN, stepEmplacement, type EmplacementAmmo, enemyModelFor, FLAG_POLES, SMOOTH, damp, dampAngle, dampVec2, interpPos, walkPose, strideAdvance, tankSpeedStep, headingYaw, wrapAngle, type DamageSource, type FlightState } from './phase87'
import { lookFor, lookForMode, qualityProfile, shouldCastShadow, nightLightBoost, detailCounts, shadowMapSize, themeDetail, shadowExtentFor, groundTint, roadTint, WINDOW_GLASS, WINDOW_BROKEN, viewmodelLights, groundProfile, groundDetailCounts, groundedY, identityFor, architectureFor, gradeFilter, dressingProfile, starCount, glowOpacity, materialProfile, anisotropyFor, lightRig, shadowProfile, foregroundCounts, shardColor, rimLight, smokeOpacity, shouldMergeStatic, staticMaterialSig, staticMergeKey, batchCastShadow, craterProfile, mergeValidation, bigVisualProfile, viewmodelScale, markerProfile, handProfile, windowVariant, WINDOW_FRAME, pbrProfile, envProfile, reflectionProfile, fogProfile, weatherProfile, cinematicGrade, AdaptiveController, adaptiveProfile, adaptiveModeLevel, phase49Profile, phase50Profile, facadeTrimFor, phase51Profile, phase52Profile, phase53Profile, phase54Profile, roofTeethFor, phase55Profile, phase56Profile, pbrKindForName, phase57Profile, phase58Profile, phase59Profile, phase60Profile, phase62Profile, phase63Profile, phase64Profile, phase65Profile, phase67Profile, phase68Profile, phase69Profile, phase70Profile, phase71Profile, bevelProfile, bevelEligible, normalMapProfile, roughnessMapProfile, aoProfile, hdriProfile, softShadowProfile, shadowSnap, particleProfile, reflectionPhase81, volumetricProfile, dofProfile, dofOpacity, motionBlurProfile, motionBlurStrength, finalGradeFilter, finalGradeProfile, phase86Profile, type AdaptiveLevel, type DressKind } from './graphics'

export interface HudState { health:number; ammo:number; reserve:number; weapon:string; objective:string; enemiesLeft:number; kills:number; fps:number; hitmark:number; damageFlash:number; reloading:boolean; distance:number; squad:string; prompt:string; aircraft:string; weaponIdx:number; reloadPct:number; spread:number; bearing:number; aaAmmo:number; aaHeat:number; planeHp:number; notice:string; loading:string; role:string; encounter:string; checkpoint:string; difficulty:string; vehicle:string; tankAmmo:number; tankHp:number; planeAmmo:number; atAmmo:number }
export interface Settings { quality:'low'|'medium'|'high'; sensitivity:number; volume:number; fov:number; invertY:boolean; showFps:boolean; hudScale:number; difficulty:Difficulty; night:boolean; grade?:'neutral'|'cinematic'; adaptive?:'auto'|'full'|'balanced'|'performance' }
type Cb = { onHud:(h:HudState)=>void; onComplete:(kills:number)=>void; onDeath:()=>void; onPause:()=>void }

interface Enemy { group:THREE.Group; hp:number; state:'patrol'|'combat'|'dead'; shootCd:number; strafeDir:number; strafeT:number; home:THREE.Vector3; walkPhase:number; rifle:THREE.Group; burst:BurstState; coverT:number; coverPos?:THREE.Vector3; flinch:number; variant:number; role:EnemyRole; velX:number; velZ:number; stride:number; flinchSm:number; legL?:THREE.Object3D; legR?:THREE.Object3D }
interface Collider { min:THREE.Vector3; max:THREE.Vector3; rx?:number; cx?:number; cy?:number; cz?:number; w?:number; h?:number; d?:number }

const rand=(a:number,b:number)=>a+Math.random()*(b-a)
// deterministic-ish placement per mission
function seeded(seed:number){ let s=seed*9973+17; return ()=>{ s=(s*16807)%2147483647; return s/2147483647 } }

export class Game {
  private renderer: THREE.WebGLRenderer; private scene=new THREE.Scene(); private camera: THREE.PerspectiveCamera
  private clock=new THREE.Clock(); private raf=0; private disposed=false
  private keys=new Set<string>(); private yaw=0; private pitch=0
  private pos=new THREE.Vector3(0,1.7,8); private velY=0; private grounded=true; private crouch=false
  private health=100; private weaponIdx=0; private ammo=WEAPONS.map(w=>w.mag); private reserve=WEAPONS.map(w=>w.reserve)
  private fireCd=0; private reloadT=0; private mouseDown=false; private ads=false
  private enemies: Enemy[]=[]; private colliders: Collider[]=[]; private solids: THREE.Object3D[]=[]
  private objectiveIdx=0; private kills=0; private mission: MissionDef
  private viewmodel=new THREE.Group(); private muzzle=new THREE.PointLight(0xffb45e,0,9)
  private particles: {p:THREE.Points; v:Float32Array; life:number}[]=[]
  private tracers: {line:THREE.Line; life:number}[]=[]
  private audio=new GameAudio(); private physics!: Physics; physicsReady=false; private settings: Settings; private cb: Cb
  private hitmark=0; private damageFlash=0; private stepT=0; private fps=60; private fpsT=0; private frames=0; private shadowFrame=0
  private recoilVel=0; private recoilSide=0; private swayX=0; private swayY=0; private bobPhase=0
  private switchT=0; private switchFrom=0; private switchTo=-1; private reloadStageSeen=''; private reloadRecorded=false; private hudAcc=1; private boxesCache:{minX:number;maxX:number;minZ:number;maxZ:number;maxY:number;minY:number}[]|null=null; private prevPhysPos:THREE.Vector3|null=null
  private aaGunState:AAGun={state:'idle',ammo:AA_MAG,heat:0}; private aaReloadT=0; private leadMarker?:THREE.Mesh; private aaSeat=new THREE.Vector3()
  private staticBoxes: THREE.Mesh[]=[]; private marker!: THREE.Group; private paused=false; private templates=new Map<string,THREE.Group>(); private wreckGroup?:THREE.Group; private texCache=new Map<string,THREE.MeshStandardMaterial>(); private finished=false; private recoil=0
  private jumpEdge=new EdgeTrigger(); private bench=parseRoute(location.pathname,location.search).kind==='game'&&(parseRoute(location.pathname,location.search) as {bench:boolean}).bench; private benchStats=new FrameStats(); private benchT=0; private benchStart=performance.now(); private benchLoadMs=0; private benchDone=false; private benchSec=Math.min(60,Math.max(1,+new URLSearchParams(location.search).get('benchSec')!||10))
  private splashRings?:THREE.InstancedMesh; private fogBanks:THREE.Sprite[]=[]; private emberPts?:THREE.Points; private snowPts?:THREE.Points; private dustPts?:THREE.Points; private ambientPts?:THREE.Points; private dofEl?:HTMLDivElement; private mbEl?:HTMLDivElement; private vignetteEl?:HTMLDivElement; private prevYaw=0; private prevPitch=0; private rainLines?:THREE.LineSegments; private splashPts?:THREE.Points; private fogLayers:THREE.Mesh[]=[]; private envRT?:THREE.WebGLRenderTarget; private weatherT=0; private weatherCache?:ReturnType<typeof weatherProfile>; private fogT=0; private adaptive=new AdaptiveController(); private sunLight?:THREE.DirectionalLight; private envBaseIntensity=0.65
  // Phase 18 combat overhaul state
  private allies:{group:THREE.Group;name:string;hp:number;shootCd:number;side:number;walkPhase:number;rifle:THREE.Group;velX:number;velZ:number;stride:number;baseY:number;legL?:THREE.Object3D;legR?:THREE.Object3D}[]=[]
  // smooth-motion state (damped velocities / visual offsets)
  private moveVel={x:0,z:0}; private eyeOffSm=0.72; private bobAmp=0; private landDip=0; private sprintDipSm=0
  private wasGrounded=true; private prevVelY=0
  private tankSpeed=0; private tankTrackPhase=0; private tankWheels:THREE.Object3D[]=[]
  private planeVisYaw=0; private planeVisPitch=0; private planeVisBank=0; private planeRollPhase=0
  private planeCamSm:THREE.Vector3|null=null; private planeLookSm:THREE.Vector3|null=null
  private squadHold=false
  private plane?:THREE.Group; private planeState:AircraftState={hp:100,state:'incoming'}
  private planeT=0; private planeSpawned=false; private planeVel=new THREE.Vector3()
  private aaGun?:THREE.Group; private aaBarrel?:THREE.Group; private inAA=false
  private aaYaw=0; private aaPitch=0.5; private aaCd=0
  // Phase87: player plane (Mission 8), live enemy tank, AT gun, flags
  private playerPlane?:THREE.Group; private playerProp?:THREE.Object3D; private inPlane=false
  private flight:FlightState=newFlight(); private planeCam=0; private planeAmmo=PLANE.ammo
  private planeFireCd=0; private planeWing=1; private m8:Mission8Progress={tookOff:false,enemyPlaneDown:false,tankDown:false,landed:false,kills:0}
  private wingmen:THREE.Group[]=[]; private wingT=0; private radioIdx=0
  private tank?:THREE.Group; private tankTurret?:THREE.Group; private tankHp=TANK.hp; private tankAlive=false
  private tankAmmoState:TankAmmo={shells:TANK.shells,reloadT:0}; private tankFireCd=3
  private shells:{mesh:THREE.Mesh;vel:THREE.Vector3;life:number}[]=[]
  private atGun?:THREE.Group; private atBarrel?:THREE.Group; private inAT=false
  private atYaw=0; private atPitch=0.06; private atCd=0
  private atAmmoState:EmplacementAmmo={ammo:AT_GUN.shells,reloadT:0}
  private flags:THREE.Group[]=[]
  private vfxSprites:{sp:THREE.Sprite;tex:THREE.Texture;cols:number;rows:number;frame:number;fps:number;life:number;maxLife:number}[]=[]
  private night=false; private searchlights:THREE.Group[]=[]; private checkpoint:Checkpoint|null=null; private timers=new Set<number>(); private difficulty:Difficulty='soldier';
  private interactables:InteractDef[]=[]; private interactUsedAt=new Map<number,number>(); private notice=''; private noticeT=0; private assetsLoaded=0; private assetsTotal=0;
  private pickups:{mesh:THREE.Object3D;kind:string;amount:number;taken:boolean;baseY:number}[]=[]; private smokeCols:THREE.Mesh[]=[]; private fireLights:THREE.PointLight[]=[]
  private onKeyDown=(e:KeyboardEvent)=>{ this.keys.add(e.code)
    if(e.code==='Digit1') this.switchWeapon(0); if(e.code==='Digit2') this.switchWeapon(1); if(e.code==='Digit3') this.switchWeapon(2); if(e.code==='Digit4') this.switchWeapon(3); if(e.code==='Digit5') this.switchWeapon(4)
    if(e.code==='KeyE'){ if(this.inPlane) this.exitPlane()
      else if(this.inAT) this.toggleAT()
      else if(this.inAA||(this.aaGun&&this.pos.distanceTo(this.aaGun.position)<3.4)) this.toggleAA()
      else if(this.playerPlane&&this.pos.distanceTo(this.playerPlane.position)<5.5) this.enterPlane()
      else if(this.atGun&&this.pos.distanceTo(this.atGun.position)<3.4) this.toggleAT()
      else this.useInteractable() }
    if(e.code==='KeyC'&&this.inPlane){ this.planeCam=(this.planeCam+1)%2
      this.notice=this.planeCam?'Cockpit camera (C)':'External camera (C)'; this.noticeT=2 }
    if(e.code==='KeyF'&&!this.inPlane) this.squadHold=!this.squadHold
    if(e.code==='KeyG') this.regroupSquad()
    if(e.code==='KeyR'&&!this.inPlane&&!this.inAT) this.startReload()
    if(e.code==='Space') e.preventDefault() }
  private onKeyUp=(e:KeyboardEvent)=>this.keys.delete(e.code)
  private onMouseMove=(e:MouseEvent)=>{ if(document.pointerLockElement!==this.renderer.domElement||this.paused) return
    const s=0.0022*this.settings.sensitivity; this.yaw-=e.movementX*s; this.pitch=clamp(this.pitch+(this.settings.invertY?e.movementY:-e.movementY)*s,-1.45,1.45)
    this.swayX=clamp(this.swayX+e.movementX*0.00035,-0.06,0.06); this.swayY=clamp(this.swayY+e.movementY*0.0003,-0.05,0.05)
    if(this.inAA){ this.aaYaw=this.yaw; this.aaPitch=clamp(this.pitch,-0.05,1.25) }
    if(this.inAT){ this.atYaw=this.yaw; this.atPitch=clamp(this.pitch,-0.08,1.1) } }
  private onMouseDown=(e:MouseEvent)=>{ if(this.paused||this.finished) return
    if(document.pointerLockElement!==this.renderer.domElement){ this.renderer.domElement.requestPointerLock(); return }
    if(e.button===0) this.mouseDown=true; if(e.button===2) this.ads=true }
  private onMouseUp=(e:MouseEvent)=>{ if(e.button===0) this.mouseDown=false; if(e.button===2) this.ads=false }
  private onCtx=(e:Event)=>e.preventDefault()
  private onResize=()=>{ this.camera.aspect=innerWidth/innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth,innerHeight) }
  private onLockChange=()=>{ if(this.bench) return; if(document.pointerLockElement!==this.renderer.domElement && !this.finished && !this.disposed){ this.paused=true; this.mouseDown=false; this.cb.onPause() } }
  // Phase38: alt-tab must not leave keys/fire stuck; GPU context
  // loss pauses with a notice instead of running blind.
  private onBlur=()=>{ const r=inputResetOnBlur(); if(r.clearKeys) this.keys.clear(); this.mouseDown=r.mouseDown; this.ads=r.ads }
  private onContextLost=(e:Event)=>{ e.preventDefault(); if(this.disposed||this.finished) return; this.paused=true; this.mouseDown=false; this.notice='Graphics context lost - restoring...'; this.noticeT=6; this.cb.onPause() }
  private onContextRestored=()=>{ this.clock.getDelta(); this.notice='Graphics restored - click to continue'; this.noticeT=4 }

  constructor(container:HTMLElement, missionId:number, settings:Settings, cb:Cb){
    this.mission=MISSIONS[missionId-1]; this.settings=settings; this.cb=cb; this.night=settings.night===true||new URLSearchParams(location.search).get('night')==='1'; this.difficulty=difficultyFor(settings.difficulty)
    this.renderer=new THREE.WebGLRenderer({antialias:settings.quality!=='low',powerPreference:'high-performance',stencil:false}) // Phase30: no stencil buffer needed
    this.renderer.setSize(innerWidth,innerHeight)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, qualityProfile(settings.quality).pixelRatioCap)) // Phase28 tier cost
    this.renderer.shadowMap.enabled=settings.quality==='high' // Phase86 Medium shadows hid environment + cost FPS
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace=THREE.SRGBColorSpace; this.renderer.toneMapping=THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure=lookForMode(MISSIONS[missionId-1].theme,this.night).exposure // Phase22 per-mission exposure
    container.appendChild(this.renderer.domElement)
    { const dp=dofProfile(settings.quality) // Phase83 ADS depth-of-field edge blur
      if(dp.enabled){ const el=document.createElement('div')
        el.style.cssText=`position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .18s;backdrop-filter:blur(${dp.blurPx}px);-webkit-backdrop-filter:blur(${dp.blurPx}px);-webkit-mask-image:radial-gradient(circle at 50% 50%,transparent ${dp.focusRadius}%,black 78%);mask-image:radial-gradient(circle at 50% 50%,transparent ${dp.focusRadius}%,black 78%)`
        container.style.position=container.style.position||'relative'
        container.appendChild(el); this.dofEl=el } }
    { const mp=motionBlurProfile(settings.quality) // Phase84 motion blur overlay
      if(mp.enabled){ const el=document.createElement('div')
        el.style.cssText=`position:absolute;inset:0;pointer-events:none;opacity:0;backdrop-filter:blur(${mp.maxBlurPx}px);-webkit-backdrop-filter:blur(${mp.maxBlurPx}px);-webkit-mask-image:radial-gradient(circle at 50% 50%,transparent 34%,black 82%);mask-image:radial-gradient(circle at 50% 50%,transparent 34%,black 82%)`
        container.appendChild(el); this.mbEl=el } }
    this.renderer.domElement.style.filter=finalGradeFilter(MISSIONS[missionId-1].theme,settings.quality,this.night,settings.grade) // Phase85 final grade Medium+High, neutral respected
    { const vg=document.createElement('div') // Phase85 vignette
      vg.style.cssText=`position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 50% 50%,transparent 58%,rgba(10,8,6,${finalGradeProfile(MISSIONS[missionId-1].theme,settings.quality,this.night,settings.grade).vignette}) 100%)`
      container.appendChild(vg); this.vignetteEl=vg }
    this.camera=new THREE.PerspectiveCamera(settings.fov??75,innerWidth/innerHeight,0.08,400)
    this.audio.setVolume(settings.volume)
    this.buildWorld(); this.pruneLights(); this.mergeStaticScene(); this.optimizeStaticScene(); if(settings.quality==='medium') this.renderer.shadowMap.autoUpdate=false // Phase49 shadow every 2nd frame
    { const man=adaptiveModeLevel(settings.adaptive) // Phase47 matrix
      if(man!==null){ this.adaptive.setManual(man as AdaptiveLevel); this.applyAdaptive(man as AdaptiveLevel) } } // Phase46 manual override priority this.optimizeStaticScene() // Phase16/28 merge + shadow-caster policy
    if(this.mission.theme!=='house'){ // owner-uploaded asset footprints (models load async)
      for(const [x,z,w,d] of [[-9.5,-52,3.4,6.4],[9.5,-66,3.4,6.4],[-10,-30,3,3],[10,-24,2.2,4.4]] as const)
        this.colliders.push({min:new THREE.Vector3(x-w/2,0,z-d/2),max:new THREE.Vector3(x+w/2,2.4,z+d/2)}) }
    this.audio.setAmbience(presentationFor(missionId).ambience); this.buildInteractables(); this.buildViewmodel();
    { const pp=parseFloat(new URLSearchParams(location.search).get('pitch')||''); if(!Number.isNaN(pp)) this.pitch=clamp(pp,-1.2,1.2) // ?pitch=-0.4 low-angle view (testing/screenshots)
      const wp=+new URLSearchParams(location.search).get('weapon')! // ?weapon=2..4 start weapon (testing)
      if(wp>=2&&wp<=WEAPONS.length){ this.weaponIdx=wp-1
        this.viewmodel.children.forEach((c,i)=>c.visible=i===this.weaponIdx) } } this.buildSquad(); this.buildAA(); this.buildATGun(); this.buildTank(); this.buildFlags(); if(this.mission.id===8) this.buildPlayerPlane(); this.spawnObjectiveEnemies(); this.saveCheckpoint(); void this.loadAssets()
    const boxes:BoxDef[]=this.colliders.map(c=>c.rx!==undefined?{x:c.cx!,y:c.cy!,z:c.cz!,w:c.w!,h:c.h!,d:c.d!,rx:c.rx}:{x:(c.min.x+c.max.x)/2,y:(c.min.y+c.max.y)/2,z:(c.min.z+c.max.z)/2,w:c.max.x-c.min.x,h:c.max.y-c.min.y,d:c.max.z-c.min.z})
    import('./physics').then(async m=>{ const ph=new m.Physics(); await ph.init({x:0,y:0.95,z:8},boxes); if(this.disposed){ ph.dispose(); return } this.physics=ph; this.physicsReady=true; this.benchLoadMs=performance.now()-this.benchStart; console.log('RAPIER_READY',this.physics.pos()); (window as unknown as {__game:Game}).__game=this }).catch(e=>{ console.error('Rapier init failed',e); this.notice='Physics failed to load - movement limited, please reload'; this.noticeT=8 })
    addEventListener('keydown',this.onKeyDown); addEventListener('keyup',this.onKeyUp)
    addEventListener('mousemove',this.onMouseMove); addEventListener('resize',this.onResize)
    this.renderer.domElement.addEventListener('mousedown',this.onMouseDown)
    addEventListener('mouseup',this.onMouseUp); this.renderer.domElement.addEventListener('contextmenu',this.onCtx)
    document.addEventListener('pointerlockchange',this.onLockChange)
    addEventListener('blur',this.onBlur)
    this.renderer.domElement.addEventListener('webglcontextlost',this.onContextLost)
    this.renderer.domElement.addEventListener('webglcontextrestored',this.onContextRestored)
    this.loop()
  }
  start(){ this.audio.init(); if(!this.bench){ const el=this.renderer.domElement as HTMLCanvasElement&{requestPointerLock(o?:object):Promise<void>|undefined}; try{ void el.requestPointerLock({unadjustedMovement:true})?.catch?.(()=>el.requestPointerLock()) }catch{ el.requestPointerLock() } } } // Phase42 raw mouse, no OS accel
  setPaused(p:boolean){ this.paused=p; if(p){ this.mouseDown=false; document.exitPointerLock() } else { this.clock.getDelta(); this.renderer.domElement.requestPointerLock() } }
  dispose(){ if(this.disposed) return; this.disposed=true; cancelAnimationFrame(this.raf)
    if(document.pointerLockElement===this.renderer.domElement) document.exitPointerLock()
    this.dofEl?.remove(); this.mbEl?.remove(); this.vignetteEl?.remove(); this.audio.dispose(); this.keys.clear(); this.mouseDown=false; this.ads=false; this.inAA=false
    for(const t of this.timers) window.clearTimeout(t); this.timers.clear()
    this.renderer.domElement.removeEventListener('contextmenu',this.onCtx)
    for(const m of this.texCache.values()){ m.map?.dispose(); m.normalMap?.dispose() } this.texCache.clear()
    for(const m of this.matCache.values()) m.dispose(); this.matCache.clear(); this.grungeTex?.dispose(); this.normalTex?.dispose(); this.roughTex?.dispose(); this.aoTex?.dispose(); this.contactTex?.dispose()
    removeEventListener('keydown',this.onKeyDown); removeEventListener('keyup',this.onKeyUp)
    removeEventListener('mousemove',this.onMouseMove); removeEventListener('resize',this.onResize)
    removeEventListener('mouseup',this.onMouseUp); document.removeEventListener('pointerlockchange',this.onLockChange)
    removeEventListener('blur',this.onBlur); this.renderer.domElement.removeEventListener('mousedown',this.onMouseDown)
    this.renderer.domElement.removeEventListener('webglcontextlost',this.onContextLost)
    this.renderer.domElement.removeEventListener('webglcontextrestored',this.onContextRestored)
    this.scene.traverse(o=>{ const m=o as THREE.Mesh; m.geometry?.dispose?.()
      const mat=m.material as THREE.Material|THREE.Material[]|undefined
      if(Array.isArray(mat)) mat.forEach(x=>x.dispose()); else mat?.dispose?.() })
    this.envRT?.dispose(); this.scene.environment=null; this.physics?.dispose(); this.renderer.dispose(); this.renderer.domElement.remove() }

  // ---------- world building (original procedural geometry) ----------
  private bevelCount=0; private normalTex?:THREE.CanvasTexture; private roughTex?:THREE.CanvasTexture; private aoTex?:THREE.CanvasTexture; private matCache=new Map<string,THREE.MeshStandardMaterial>(); private grungeTex?:THREE.CanvasTexture
  // Phase24: shared procedural grunge (original, generated) multiplied
  // into plain materials so flat colour boxes read as worn surfaces.
  private grunge(){ if(this.grungeTex) return this.grungeTex
    const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d')!
    g.fillStyle='#e8e4dc'; g.fillRect(0,0,512,512)
    let seed=12345; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647 }
    for(let i=0;i<9000;i++){ const v=175+Math.floor(rnd()*70); g.fillStyle=`rgb(${v},${v-6},${v-16})`
      g.fillRect(rnd()*512,rnd()*512,1+rnd()*4,1+rnd()*2) }
    for(let i=0;i<160;i++){ const v=120+Math.floor(rnd()*60); g.fillStyle=`rgba(${v},${v-10},${v-24},0.5)`
      g.beginPath(); g.ellipse(rnd()*512,rnd()*512,4+rnd()*30,3+rnd()*16,rnd()*3,0,7); g.fill() }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3); t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter
    t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=anisotropyFor(this.settings.quality,this.renderer.capabilities.getMaxAnisotropy())
    this.grungeTex=t; return t }
  // Phase75: Sobel normal map from a procedural height field
  private proceduralNormal(){ if(this.normalTex) return this.normalTex
    const prof=normalMapProfile(this.settings.quality), N=prof.size
    const h=new Float32Array(N*N); let seed=987654; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647 }
    for(let i=0;i<2600;i++){ const cx=rnd()*N,cy=rnd()*N,r=2+rnd()*14,amp=(rnd()-0.35)*1.6
      for(let y=Math.max(0,cy-r|0);y<Math.min(N,cy+r);y++) for(let x=Math.max(0,cx-r|0);x<Math.min(N,cx+r);x++){
        const dx=x-cx,dy=y-cy,d2=(dx*dx+dy*dy)/(r*r); if(d2<1) h[y*N+x]+=amp*(1-d2) } }
    const c=document.createElement('canvas'); c.width=c.height=N
    const g=c.getContext('2d')!, img=g.createImageData(N,N)
    const at=(x:number,y:number)=>h[((y+N)%N)*N+((x+N)%N)]
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){
      const dx=(at(x+1,y)-at(x-1,y))*prof.strength, dy=(at(x,y+1)-at(x,y-1))*prof.strength
      const inv=1/Math.hypot(dx,dy,1), o=(y*N+x)*4
      img.data[o]=(-dx*inv*0.5+0.5)*255; img.data[o+1]=(dy*inv*0.5+0.5)*255
      img.data[o+2]=(inv*0.5+0.5)*255; img.data[o+3]=255 }
    g.putImageData(img,0,0)
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3)
    t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter
    t.anisotropy=anisotropyFor(this.settings.quality,this.renderer.capabilities.getMaxAnisotropy())
    this.normalTex=t; return t }
  // Phase76: procedural roughness variation map
  private proceduralRoughness(){ if(this.roughTex) return this.roughTex
    const prof=roughnessMapProfile(this.settings.quality), N=prof.size
    const c=document.createElement('canvas'); c.width=c.height=N
    const g=c.getContext('2d')!; g.fillStyle='#e8e8e8'; g.fillRect(0,0,N,N)
    let seed=13579; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647 }
    for(let i=0;i<900;i++){ const v=Math.floor(115+rnd()*140) // 0.45..1.0 range
      g.fillStyle=`rgba(${v},${v},${v},${0.25+rnd()*0.5})`
      g.beginPath(); g.ellipse(rnd()*N,rnd()*N,3+rnd()*26,2+rnd()*14,rnd()*3,0,7); g.fill() }
    for(let i=0;i<240;i++){ const v=90+Math.floor(rnd()*60) // worn shiny streaks
      g.strokeStyle=`rgba(${v},${v},${v},0.55)`; g.lineWidth=1+rnd()*2
      const x=rnd()*N,y=rnd()*N; g.beginPath(); g.moveTo(x,y); g.lineTo(x+(rnd()-0.5)*60,y+(rnd()-0.5)*18); g.stroke() }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3)
    t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter
    t.anisotropy=anisotropyFor(this.settings.quality,this.renderer.capabilities.getMaxAnisotropy())
    this.roughTex=t; return t }
  // Phase77: procedural cavity AO map (dark crevices, bright flats)
  private proceduralAO(){ if(this.aoTex) return this.aoTex
    const prof=aoProfile(this.settings.quality), N=prof.size
    const c=document.createElement('canvas'); c.width=c.height=N
    const g=c.getContext('2d')!; g.fillStyle='#ffffff'; g.fillRect(0,0,N,N)
    let seed=24680; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647 }
    for(let i=0;i<1400;i++){ const v=70+Math.floor(rnd()*110)
      const rg=g.createRadialGradient(rnd()*N,rnd()*N,0,rnd()*N,rnd()*N,4+rnd()*20)
      rg.addColorStop(0,`rgba(${v},${v},${v},0.5)`); rg.addColorStop(1,'rgba(255,255,255,0)')
      g.fillStyle=rg; g.fillRect(0,0,N,N) }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3)
    t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter
    this.aoTex=t; return t }
  private mat(color:number,rough=0.95){ const key=`${color}|${rough}`; const hit=this.matCache.get(key); if(hit) return hit
    const mp=materialProfile(rough) // Phase30 material response + shared bump
    const m=new THREE.MeshStandardMaterial({color,map:this.grunge(),normalMap:this.proceduralNormal(),normalScale:new THREE.Vector2(0.9,0.9),bumpMap:this.grunge(),bumpScale:mp.bumpScale*0.4,roughness:rough,roughnessMap:this.proceduralRoughness(),aoMap:this.proceduralAO(),aoMapIntensity:aoProfile(this.settings.quality).intensity,metalness:mp.metalness,envMapIntensity:mp.envMapIntensity})
    this.matCache.set(key,m); return m }
  // Poly Haven CC0 textures (512px derivatives in public/assets/textures)
  private texMat(name:string,rx=2,ry=2,tint=0xffffff,normalScale=1.05,roughness=0.94){
    const key=`${name}|${rx}|${ry}|${tint}|${normalScale}|${roughness}`; const hit=this.texCache.get(key); if(hit) return hit
    const load=(suffix:string,srgb:boolean)=>{ const t=new THREE.TextureLoader().load(`assets/textures/${name}_${suffix}_512.jpg`)
      t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry); t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=anisotropyFor(this.settings.quality,this.renderer.capabilities.getMaxAnisotropy())
      if(srgb) t.colorSpace=THREE.SRGBColorSpace; return t }
    const m=new THREE.MeshStandardMaterial({map:load('diff',true),normalMap:load('nor_gl',false),normalScale:new THREE.Vector2(normalScale,normalScale),color:tint,roughness,roughnessMap:this.proceduralRoughness(),aoMap:this.proceduralAO(),aoMapIntensity:aoProfile(this.settings.quality).intensity,metalness:0.0,envMapIntensity:materialProfile(roughness).envMapIntensity})
    this.texCache.set(key,m); return m }
  private box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,collide=true,ry=0,matOverride?:THREE.Material){
    if(color===0x8a7a58&&ry===0&&!matOverride&&w>=2.6&&h>=0.9&&h<=1.25&&d>=0.9&&d<=1.7)
      return this.sandbagWall(x,y,z,w,h,d) as unknown as THREE.Mesh // Phase49 detailed wall, same collider
    if(color===0x7d6e50&&ry===0&&!matOverride&&w>=2.2&&h<=0.4&&d>=0.8&&d<=1.3){
      const m=new THREE.Mesh(new THREE.BoxGeometry(0.01,0.01,0.01),this.mat(color)); m.visible=false; this.scene.add(m); return m } // old flat cap replaced by plank
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),matOverride??this.mat(color))
    m.position.set(x,y,z); m.rotation.y=ry; m.castShadow=true; m.receiveShadow=true; this.scene.add(m); this.solids.push(m); this.staticBoxes.push(m)
    { const bp=bevelProfile(this.settings.quality) // Phase74 bevel edge strips (merged, capped)
      if(bevelEligible(w,h,d,ry,this.settings.quality)&&this.bevelCount<bp.maxBoxes){ this.bevelCount++
        const bw=bp.width, bm=this.mat(new THREE.Color(color).lerp(new THREE.Color(0xffffff),bp.edgeLighten).getHex(),0.8)
        const strip=(sx:number,sy:number,sz:number,sw:number,sh:number,sd:number,rz=0,rx=0)=>{
          const t=new THREE.Mesh(new THREE.BoxGeometry(sw,sh,sd),bm)
          t.position.set(sx,sy,sz); t.rotation.z=rz; t.rotation.x=rx; t.receiveShadow=true
          this.scene.add(t); this.staticBoxes.push(t) }
        for(const sx of[-1,1]) for(const sz of[-1,1]) // vertical chamfers
          strip(x+sx*(w/2-bw*0.35),y,z+sz*(d/2-bw*0.35),bw*1.5,h*0.98,bw*1.5,0,0)
        for(const sz of[-1,1]) strip(x,y+h/2-bw*0.35,z+sz*(d/2-bw*0.35),w*0.98,bw*1.5,bw*1.5) // top front/back
        for(const sx of[-1,1]) strip(x+sx*(w/2-bw*0.35),y+h/2-bw*0.35,z,bw*1.5,bw*1.5,d*0.98) } }
    if(phase50Profile(this.settings.quality).facadeTrim&&facadeTrimFor(w,h,d,ry)){ // Phase50 plinth/cornice/pilasters break flat silhouette, merged static, no collider change
      const dark=this.mat(0x4a4038,0.98), trim=(tx:number,ty:number,tz:number,tw:number,th:number,td:number)=>{ const t=new THREE.Mesh(new THREE.BoxGeometry(tw,th,td),dark); t.position.set(tx,ty,tz); t.receiveShadow=true; t.castShadow=true; this.scene.add(t); this.staticBoxes.push(t); return t }
      trim(x,y-h/2+0.45,z,w+0.24,0.9,d+0.24); trim(x,y+h/2-0.28,z,w+0.3,0.55,d+0.3)
      const n=Math.max(2,Math.floor(w/3)); for(let i=0;i<=n;i++) trim(x-w/2+(w/n)*i,y,z+d/2+0.09,0.42,h-1.2,0.18)
      // Phase54 broken roofline teeth + exposed slabs + rebar + awnings
      const p54=phase54Profile(this.settings.quality), teeth=roofTeethFor(w,this.settings.quality)
      let sd=Math.abs(Math.round(x*31+z*17))+5; const sr=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647 }
      for(let i=0;i<teeth;i++){ if(sr()<0.3) continue // missing chunks = battle damage
        const th=0.5+sr()*p54.toothHeight
        trim(x-w/2+(i+0.5)*(w/teeth),y+h/2+th/2-0.1,z+(sr()-0.5)*(d*0.4),w/teeth*0.82,th,d*0.7) }
      if(p54.floorSlabs) for(let f=1;f<Math.floor(h/3);f++)
        trim(x,y-h/2+f*3,z+d/2+0.22,w*0.96,0.18,0.45) // exposed floor slab edge
      for(let i=0;i<p54.rebar;i++){ const rb=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1.3,5),this.mat(0x4a3a30,0.6))
        rb.position.set(x-w/2+sr()*w,y+h/2+0.55,z+(sr()-0.5)*d*0.6)
        rb.rotation.set((sr()-0.5)*0.7,0,(sr()-0.5)*0.7); rb.castShadow=true
        this.scene.add(rb); this.staticBoxes.push(rb) }
      if(p54.awnings&&sr()<0.75){ const aw=trim(x+(sr()-0.5)*w*0.4,y-h/2+3.1,z+d/2+0.85,3.2,0.09,1.7) as unknown as THREE.Mesh
        if(aw) aw.rotation.x=0.32 } }
    if(collide&&ry===0) this.colliders.push({min:new THREE.Vector3(x-w/2,y-h/2,z-d/2),max:new THREE.Vector3(x+w/2,y+h/2,z+d/2)})
    return m }

  // Phase49: every extra light taxes every standard material on
  // UHD 620. Medium keeps sun+hemi+2 fire points; high keeps more.
  private pruneLights(){
    const prof=phase49Profile(this.settings.quality)
    let dirs=0, points=0; const kill:THREE.Object3D[]=[]
    this.scene.traverse(o=>{
      const l=o as THREE.Light
      if((l as THREE.DirectionalLight).isDirectionalLight){ dirs++; if(dirs>prof.maxDirectionalLights) kill.push(o) }
      else if((l as THREE.PointLight).isPointLight){ points++; if(points>prof.maxPointLights) kill.push(o) } })
    for(const o of kill) o.parent?.remove(o)
    this.fireLights=this.fireLights.filter(f=>f.parent!==null)
    console.log('PHASE49_LIGHTS',JSON.stringify({dirs,points,keptDirs:Math.min(dirs,prof.maxDirectionalLights),keptPoints:Math.min(points,prof.maxPointLights)})) }
  // Phase49: stacked sandbag wall (rounded bags, plank cap, stakes)
  // instead of the flat tan box the owner called blocky/Roblox-like.
  private sandbagWall(x:number,y:number,z:number,w:number,h:number,d:number){
    const cols=Math.max(3,Math.round(w/0.62)), rows=Math.max(2,Math.round(h/0.34))
    const mats=[this.mat(0x8a7a58,1),this.mat(0x7d6e50,1),this.mat(0x96865f,1)]
    let seed=Math.abs(Math.round(x*13+z*7))+3; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647 }
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
      const bx=x-w/2+(c+0.5)*(w/cols)+(r%2?0.14:-0.05)+(rnd()-0.5)*0.06
      const m=new THREE.Mesh(new THREE.SphereGeometry(0.34,9,7),mats[(r+c)%3])
      m.position.set(bx,0.2+r*0.32,z+(rnd()-0.5)*0.08)
      m.scale.set(1.05,0.62,Math.max(1,d/0.68)); m.rotation.y=(rnd()-0.5)*0.25
      m.castShadow=true; m.receiveShadow=true; this.scene.add(m); this.solids.push(m) }
    const plank=new THREE.Mesh(new THREE.BoxGeometry(w*0.96,0.09,d*0.8),this.mat(0x5e4c34,0.95))
    plank.position.set(x,0.24+rows*0.32,z); plank.rotation.z=0.02; plank.castShadow=true
    this.scene.add(plank); this.solids.push(plank)
    for(const sx of[-w/2+0.3,w/2-0.3]){
      const stake=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.06,1.5,7),this.mat(0x4a3a28,0.95))
      stake.position.set(x+sx,0.7,z+d/2+0.12); stake.rotation.x=0.28; stake.castShadow=true
      this.scene.add(stake); this.solids.push(stake) }
    this.colliders.push({min:new THREE.Vector3(x-w/2,0,z-d/2),max:new THREE.Vector3(x+w/2,y+h/2,z+d/2)})
    return plank }
  private buildWorld(){
    const m=this.mission, rnd=seeded(m.id)
    // Phase 22: per-mission sky gradient dome, fog, sun + hemisphere
    const look=lookForMode(m.theme,this.night) // Phase28 night operations
    this.scene.background=new THREE.Color(look.skyHorizon)
    this.scene.fog=new THREE.Fog(look.fog,look.fogNear,look.fogFar)
    const skyDome=new THREE.Mesh(new THREE.SphereGeometry(320,24,14),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,fog:false,
      uniforms:{ top:{value:new THREE.Color(look.skyTop)}, horizon:{value:new THREE.Color(look.skyHorizon)},
        sunDir:{value:new THREE.Vector3(...look.sunPos).normalize()}, sunCol:{value:new THREE.Color(look.sun)} },
      vertexShader:'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:`varying vec3 vDir; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
        void main(){ float h=clamp(vDir.y,0.0,1.0); vec3 col=mix(horizon,top,pow(h,0.55));
        float s=max(dot(normalize(vDir),sunDir),0.0); col+=sunCol*(pow(s,220.0)*0.9+pow(s,8.0)*0.16);
        gl_FragColor=vec4(col,1.0); }` }))
    skyDome.position.set(0,0,-45); this.scene.add(skyDome)
    const cgWarm=cinematicGrade(this.settings.grade,this.night)
    const sunColor=cgWarm.warmHighlight>0?new THREE.Color(look.sun).lerp(new THREE.Color(0xff9a4d),cgWarm.warmHighlight).getHex():look.sun
    const sun=new THREE.DirectionalLight(sunColor,look.sunIntensity*phase49Profile(this.settings.quality).sunBoost); sun.position.set(...look.sunPos)
    sun.castShadow=this.settings.quality==='high'
    const sm=shadowMapSize(this.settings.quality); sun.shadow.mapSize.set(sm,sm)
    const se=shadowExtentFor(this.settings.quality,look) // Phase24 sharper medium shadows
    sun.shadow.camera.left=-se; sun.shadow.camera.right=se; sun.shadow.camera.top=se; sun.shadow.camera.bottom=-se
    sun.shadow.camera.near=5; sun.shadow.camera.far=Math.round(se*2.4); const sp=shadowProfile(this.settings.quality); sun.shadow.bias=sp.bias; sun.shadow.normalBias=sp.normalBias; sun.shadow.radius=softShadowProfile(this.settings.quality).radius // Phase79 softer PCFSoft
    sun.target.position.set(0,0,-45); this.scene.add(sun.target)
    this.sunLight=sun; this.scene.add(sun); const rig=lightRig(m.theme,this.night); const cg=cinematicGrade(this.settings.grade,this.night); const hemiSky=cg.tealShadow>0?new THREE.Color(look.hemiSky).lerp(new THREE.Color(0x2e6d72),cg.tealShadow).getHex():look.hemiSky; this.scene.add(new THREE.HemisphereLight(hemiSky,look.hemiGround,look.hemiIntensity*rig.hemiScale*phase49Profile(this.settings.quality).hemiScale)) // Phase43 teal shadows, warm sun = teal-orange
    // Phase29 bounce fill: shadow sides read as brick/concrete, not black
    const bounceFill=new THREE.DirectionalLight(look.hemiSky,rig.bounce) // Phase30 per-theme bounce
    bounceFill.position.set(-look.sunPos[0],30,-look.sunPos[2]+40); this.scene.add(bounceFill)
    // Phase31 cinematic rim/back light (shadowless): silhouettes
    // separate from fog and skyline, warm dusk / cool moon-rim.
    const rim=rimLight(m.theme,this.night,this.settings.quality)
    if(rim.intensity>0){ const rl=new THREE.DirectionalLight(rim.color,rim.intensity)
      rl.position.set(-look.sunPos[0]*0.8,26,-120); rl.target.position.set(0,2,-40)
      this.scene.add(rl); this.scene.add(rl.target) }
    this.setupEnvironment(look); this.addHeightFog(rnd,look); this.addWeather(rnd); this.addAmbientParticles(rnd); this.addVolumetricShafts(rnd); this.addSkyDetail(rnd,look.clouds); this.addDetailScatter(rnd)
    // Phase25: ground surface recipe per theme + gentle relief
    // undulation outside the play corridor (flat where gameplay is,
    // so colliders/props never float) for terrain depth at low angle.
    const gp=groundProfile(m.theme)
    const gGeo=new THREE.PlaneGeometry(220,260,56,64)
    { const pa=gGeo.getAttribute('position') as THREE.BufferAttribute
      for(let i=0;i<pa.count;i++){ const gx=pa.getX(i), gy=pa.getY(i)
        const edge=Math.min(1,Math.max(0,(Math.abs(gx)-15)/34))
        const h=(Math.sin(gx*0.16+gy*0.11)+Math.sin(gx*0.05-gy*0.23+1.7)*1.6+Math.sin((gx+gy)*0.31)*0.5)
        pa.setZ(i,h*gp.relief*edge) }
      gGeo.computeVertexNormals() }
    const ground=new THREE.Mesh(gGeo,this.texMat(gp.base,20,24,gp.baseTint,gp.normalScale*1.25,gp.roughness))
    ground.rotation.x=-Math.PI/2; ground.position.z=-45; ground.receiveShadow=true; this.scene.add(ground); this.solids.push(ground)
    this.addGroundDepth(rnd); this.addEnvIdentity(rnd); this.addArchitecture(rnd); this.addReferenceDressing(rnd); this.addPhase29Dressing(rnd); this.addForegroundDetail(rnd); this.addCraterDetail(rnd); this.addBigVisualPass(rnd); this.addWetStreet(rnd); this.addDenseStreet(rnd); this.addAtmosphere53(rnd); this.addGroundForeground(rnd); this.addSkyline60(rnd); this.addVehicles62(rnd); this.addFacade63(rnd); this.addStreet64(rnd); this.addAtmosphere65(rnd); this.addTram68(rnd); this.addGun69(rnd); this.addLandmark70(rnd); this.addStreet71(rnd); this.addSpawnCity86(rnd)
    // street / path
    if(m.theme!=='encirclement'&&m.theme!=='airfield') this.box(0,0.02,-45,10,0.04,190,0x4c463e,false,0,this.texMat('road_damaged',3,64,roadTint(),1.5,0.9))
    if(m.theme==='airfield'){ this.buildAirfield(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='pavlov'){ this.buildPavlov(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='streets'){ this.buildStreets(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='house'){ this.buildHouse(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='factory'){ this.buildFactory(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='encirclement'){ this.buildEncirclement(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='river'){ this.buildRiver(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    if(m.theme==='final'){ this.buildFinal(rnd)
      this.marker=this.makeMarker()
      this.scene.add(this.marker); this.updateMarker(); return }
    // ruined buildings both sides
    const brick=[0x8a5a44,0x7c5040,0x96644c,0x6f4c3c], conc=[0x8d867c,0x7d766c,0x99917f]
    for(let side=-1;side<=1;side+=2) for(let i=0;i<9;i++){
      const z=6-i*13-rnd()*4, x=side*(15+rnd()*7), w=9+rnd()*6, h=6+rnd()*11, d=8+rnd()*4
      const c=brick[i%4]
      const wallTex=i%3===0?'broken_brick_wall':i%3===1?'damaged_plaster':'cracked_concrete_wall'
      this.box(x,h/2,z,w,h,d,c,true,0,this.texMat(wallTex,Math.max(1,Math.round(w/4)),Math.max(1,Math.round(h/4)),0xc4b2a4))
      this.box(x,h+0.3,z,w*0.7,0.6,d*0.7,0x3d3833,false) // broken roof slab
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<3;wn++){
        this.box(x-side*(w/2+0.04),1.8+f*3,z-d/2+1.6+wn*(d-3.2)/2,0.1,1.66,1.26,WINDOW_FRAME,false); this.box(x-side*(w/2+0.09),1.8+f*3,z-d/2+1.6+wn*(d-3.2)/2,0.08,1.5,1.1,windowVariant(i+f*3+wn),false) }
      if(rnd()<0.5) this.box(x-side*(w/2+1.5),0.7,z+rand(-3,3),2.6,1.4,2.2,0x6b5f4e,true,0,this.texMat('rubble',1,1,0xb0a294)) // rubble
    }
    if(m.theme==='final'){ for(let i=0;i<4;i++) this.box(0,0.55,-26-i*14,20,1.1,1.4,0x5c4f38) } // trench/sandbag lines
    // cover: sandbags, crates, barrels, wreck
    for(let i=0;i<16;i++){ const x=(rnd()<0.5?-1:1)*rand(2.5,9), z=-12-rnd()*68
      const kind=rnd()
      if(kind<0.45){ this.box(x,0.55,z,3.2,1.1,1.1,0x8a7a58); this.box(x,1.25,z,2.6,0.35,0.9,0x7d6e50,false) }
      else if(kind<0.75){ this.box(x,0.6,z,1.2,1.2,1.2,0x6e5b40); if(rnd()<0.5) this.box(x,1.75,z,1.1,1.1,1.1,0x77644a) }
      else { const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x55604e))
        b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
        this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)}) } }
    // tank wreck landmark
    const wreck=new THREE.Group()
    const hull=new THREE.Mesh(new THREE.BoxGeometry(3,1.1,6.4),this.mat(0x4a5240)); hull.position.y=0.8; wreck.add(hull)
    const turret=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.8,2.6),this.mat(0x525c46)); turret.position.set(0,1.7,-0.4); wreck.add(turret)
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.11,3.6,8),this.mat(0x3a4034))
    barrel.rotation.x=Math.PI/2.3; barrel.position.set(0,1.9,-3.2); wreck.add(barrel)
    wreck.position.set(m.id%2?9:-9,0,-52); wreck.rotation.y=0.5; wreck.traverse(o=>{o.castShadow=true})
    this.wreckGroup=wreck; this.scene.add(wreck); this.solids.push(hull,turret)
    this.colliders.push({min:new THREE.Vector3(wreck.position.x-2,0,-55.5),max:new THREE.Vector3(wreck.position.x+2,2.2,-48.5)})
    // distant skyline + smoke columns
    for(let i=0;i<26;i++){ const h=10+rnd()*26; this.box(-90+i*7.4+rnd()*3,h/2,-125-rnd()*25,6+rnd()*5,h,6,0x6d6a63,false) }
    for(let i=0;i<5;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.6,3.2,34,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:0.32,roughness:1}))
      sm.position.set(-50+i*26,20,-105-rnd()*15); this.scene.add(sm) }
    // boundary walls (invisible-ish rubble edges)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,6,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,6,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,6,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,6,16)})
    // objective marker
    this.marker=this.makeMarker()
    this.scene.add(this.marker); this.updateMarker()
  }
  private makeMarker(){ const mp=markerProfile(); const g=new THREE.Group()
    const ring=new THREE.Mesh(new THREE.RingGeometry(mp.ringInner,mp.ringOuter,36),
      new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:mp.ringOpacity,side:THREE.DoubleSide,depthWrite:false}))
    ring.rotation.x=-Math.PI/2; ring.position.y=0.07; g.add(ring)
    const disc=new THREE.Mesh(new THREE.CircleGeometry(mp.ringInner,36),
      new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:0.1,side:THREE.DoubleSide,depthWrite:false}))
    disc.rotation.x=-Math.PI/2; disc.position.y=0.06; g.add(disc)
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,mp.diamondY,8,1,true),
      new THREE.MeshBasicMaterial({color:0xffe9a8,transparent:true,opacity:mp.beamOpacity,side:THREE.DoubleSide,depthWrite:false}))
    beam.position.y=mp.diamondY/2; g.add(beam)
    const dia=new THREE.Mesh(new THREE.OctahedronGeometry(0.3),
      new THREE.MeshStandardMaterial({color:0xffd34d,emissive:0xcc9420,emissiveIntensity:0.9,roughness:0.35}))
    dia.position.y=mp.diamondY; dia.name='markerDiamond'; g.add(dia); return g }
  private updateMarker(){ const o=this.mission.objectives[this.objectiveIdx]; if(o) this.marker.position.set(o.x,o.y??0,o.z) }



  // Phase26 mission identity: one signature instanced prop kind per
  // battlefield (reedbed / signboards / furniture / coal piles /
  // ice shards / banners / square lamps) in its accent palette, so
  // missions no longer read as the same environment re-tinted.
  private addEnvIdentity(rnd:()=>number){
    const id=identityFor(this.mission.theme)
    const n=this.settings.quality==='high'?56:this.settings.quality==='medium'?38:20
    const geo=id.signature==='reedbed'?new THREE.CylinderGeometry(0.03,0.09,2.4,5)
      :id.signature==='signboard'?new THREE.BoxGeometry(1.5,0.85,0.08)
      :id.signature==='furniture'?new THREE.BoxGeometry(1.25,0.75,0.65)
      :id.signature==='coalpile'?new THREE.ConeGeometry(1.25,1.15,9)
      :id.signature==='iceshard'?new THREE.ConeGeometry(0.34,1.7,6)
      :id.signature==='banner'?new THREE.BoxGeometry(0.08,2.9,0.95)
      :new THREE.SphereGeometry(0.34,10,8) // lamp globe
    const mat=id.signature==='lamp'
      ?new THREE.MeshStandardMaterial({color:id.secondary,emissive:0xffca7a,emissiveIntensity:0.55,roughness:0.5})
      :id.signature==='iceshard'
        ?new THREE.MeshStandardMaterial({color:id.accent,roughness:0.25,metalness:0.05,envMapIntensity:0.9,transparent:true,opacity:0.92})
        :this.mat(id.accent,0.9)
    const im=new THREE.InstancedMesh(geo,mat,n)
    const m4=new THREE.Matrix4(),e=new THREE.Euler(),qt=new THREE.Quaternion(),pv=new THREE.Vector3(),sc=new THREE.Vector3()
    const h=id.signature==='reedbed'?2.4:id.signature==='banner'?2.9:id.signature==='iceshard'?1.7
      :id.signature==='coalpile'?1.15:id.signature==='signboard'?0.85:id.signature==='furniture'?0.75:0.68
    for(let i=0;i<n;i++){
      const side=rnd()<0.5?-1:1
      // lamps/banners/signboards stand taller on posts at the edges;
      // the rest settle on the ground via groundedY (never float)
      const lift=id.signature==='lamp'?3.1:id.signature==='signboard'?2.3:0
      pv.set(side*(6.4+rnd()*6.2),groundedY(h,0.22)+lift,7-rnd()*98)
      e.set((rnd()-0.5)*0.22,rnd()*Math.PI,(rnd()-0.5)*0.22); qt.setFromEuler(e)
      const k=0.75+rnd()*0.8; sc.set(k,k,k); m4.compose(pv,qt,sc); im.setMatrixAt(i,m4) }
    im.instanceMatrix.needsUpdate=true; im.castShadow=true; im.receiveShadow=true; this.scene.add(im)
    // secondary accent band: flat colour markers low on both edges
    const band=new THREE.InstancedMesh(new THREE.BoxGeometry(2.4,0.5,0.24),this.mat(id.secondary,0.92),Math.round(n/2))
    for(let i=0;i<Math.round(n/2);i++){ const side=i%2?1:-1
      pv.set(side*(11.6+rnd()*1.6),groundedY(0.5,0.15),6-rnd()*96)
      e.set(0,(rnd()-0.5)*0.5,0); qt.setFromEuler(e); sc.set(1,1,1); m4.compose(pv,qt,sc); band.setMatrixAt(i,m4) }
    band.instanceMatrix.needsUpdate=true; band.castShadow=true; band.receiveShadow=true; this.scene.add(band)
  }

  // Phase27 distinct battlefields: architecture composition +
  // skyline silhouette + one landmark per mission (silos/crane,
  // corner tower, church spire, chimneys, steppe hills, summit
  // obelisk, clock tower). Merged boxes outside the corridor;
  // landmark primitives are few. No colliders, routes untouched.
  private addArchitecture(rnd:()=>number){
    const a=architectureFor(this.mission.theme), theme=this.mission.theme
    const cyl=(x:number,y:number,z:number,r:number,h:number,c:number,r2?:number)=>{
      const m=new THREE.Mesh(new THREE.CylinderGeometry(r2??r,r,h,12),this.mat(c,0.92))
      m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; this.scene.add(m); this.solids.push(m); return m }
    const cone=(x:number,y:number,z:number,r:number,h:number,c:number)=>{
      const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,10),this.mat(c,0.92))
      m.position.set(x,y,z); m.castShadow=true; this.scene.add(m); this.solids.push(m); return m }
    // side rows: silhouette profile + roofline differ per mission
    for(let side=-1;side<=1;side+=2) a.heights.forEach((hh,i)=>{
      const x=side*(a.setback+(i%2)*5+rnd()*2), z=6-i*16-rnd()*3, h=hh*(0.92+rnd()*0.16), w=a.width
      this.box(x,h/2,z,w,h,12,a.wall,false,0)
      if(a.roofline==='pitched'||a.roofline==='hut'){ // stepped gable
        this.box(x,h+0.7,z,w*0.82,1.4,10,a.roof,false); this.box(x,h+1.7,z,w*0.45,1.2,7,a.roof,false) }
      else if(a.roofline==='sawtooth'){ for(let k=0;k<3;k++) this.box(x,h+0.6+k*0.55,z-4+k*4,w*0.9,1.1,3.4,a.roof,false) }
      else if(a.roofline==='terrace'){ this.box(x,h+1,z,w*0.7,2,9,a.wall,false); this.box(x,h+2.6,z,w*0.42,1.6,6,a.roof,false) }
      else if(a.roofline==='shed'){ this.box(x,h+0.5,z,w*1.04,1,12.6,a.roof,false) }
      else this.box(x,h+0.45,z,w*1.02,0.9,12.4,a.roof,false) // uniform/lowblock parapet
      // window rhythm only where buildings have windows
      if(theme==='streets'||theme==='house'||theme==='pavlov'||theme==='factory')
        for(let f=0;f<Math.floor(h/3.4);f++) for(let wn=0;wn<3;wn++)
          this.box(x-side*(w/2+0.07),2+f*3.4,z-3.6+wn*3.6,0.14,1.6,1.15,(f+wn)%3?windowVariant(f*3+wn):WINDOW_BROKEN,false)
    })
    // landmark silhouettes, visible down the corridor, offset sides
    if(theme==='river'){ for(let i=0;i<3;i++) cyl(-23-i*6.5,11,-80,3,22,0x9a958a)
      cone(-23,24.5,-80,3.4,3,0x5c5a52); this.box(-19,9,-62,1.2,18,1.2,0x4e4c46,false)
      this.box(-11,17.6,-62,17,1,1,0x4e4c46,false); this.box(-4.5,14.5,-62,0.18,6,0.18,0x3c3a36,false) }
    else if(theme==='streets'){ this.box(21,15,-74,9,30,9,0x7c5240,false)
      this.box(21,31.5,-74,6,3,6,0x6d4838,false); cone(21,36,-74,3.6,6,0x3f3833) }
    else if(theme==='house'){ this.box(-22,12,-82,7,24,7,0x9a8d7c,false)
      cone(-22,29,-82,4.2,10,0x4c5a52); const dome=new THREE.Mesh(new THREE.SphereGeometry(3,12,8),this.mat(0x5c6e60,0.7))
      dome.position.set(-15,15,-82); this.scene.add(dome); this.solids.push(dome); cyl(-15,8,-82,3.4,14,0x8d8072) }
    else if(theme==='factory'){ [0,1,2].forEach(i=>{ cyl(23+i*5,17,-66-i*8,1.7,34,0x7a5c4c,1.25)
        cyl(23+i*5,34.4,-66-i*8,1.45,1.2,0x4a4038) })
      cyl(-23,15,-76,4,7,0x6d6258); for(const dx of[-3,3]) for(const dz of[-3,3]) this.box(-23+dx,5.5,-76+dz,0.7,11,0.7,0x4c463e,false) }
    else if(theme==='encirclement'){ for(const [hx,hz,hr] of [[-46,-118,30],[2,-126,38],[48,-116,28]] as const){
        const hill=cone(hx,3.2,hz,hr,7,0xd8e2e4); hill.scale.z=0.55 }
      for(let i=0;i<9;i++){ const side=i%2?1:-1, tx=side*(19+rnd()*9), tz=-8-i*10-rnd()*5
        cyl(tx,2.6,tz,0.22,5.2,0x3e3830,0.1); this.box(tx+0.9,5.2,tz,2.2,0.22,0.22,0x3e3830,false)
        this.box(tx-0.8,4.4,tz,1.8,0.2,0.2,0x3e3830,false) } }
    else if(theme==='final'){ for(let i=0;i<4;i++) this.box(0,1+i*1.1,-94-i*3,34-i*6,2.2,3,0x6d5f50,false)
      this.box(0,15,-100,3.4,26,3.4,0x8d7d6c,false); cone(0,30,-100,2.6,5,0x5c4f42)
      this.box(7,13,-98,0.35,26,0.35,0x3c3630,false); this.box(8.6,24.6,-98,3.4,1.9,0.16,0x9a1f1f,false) }
    else { this.box(-21,13,-78,8,26,8,0x84735e,false); cone(-21,30,-78,5,8,0x47413c)
      this.box(-16.9,21,-78,0.2,3.4,3.4,0xe8dfc8,false) } // pavlov clock face
  }

  // Phase25 ground depth: instanced surface patches (wet mud /
  // concrete pavement slabs / rubble / snow drifts / ash), angular
  // rubble-mound silhouettes along the edges, and radial-gradient
  // contact-shadow discs under scatter props so nothing floats.
  // One instanced draw per kind; no colliders; corridor kept clear
  // of tall pieces (patches are flat, mounds sit at |x|>6).
  private contactTex?:THREE.CanvasTexture
  private contactShadowTex(){ if(this.contactTex) return this.contactTex
    const c=document.createElement('canvas'); c.width=c.height=128
    const g=c.getContext('2d')!; const grad=g.createRadialGradient(64,64,6,64,64,62)
    grad.addColorStop(0,'rgba(12,10,8,0.62)'); grad.addColorStop(0.55,'rgba(12,10,8,0.34)'); grad.addColorStop(1,'rgba(12,10,8,0)')
    g.fillStyle=grad; g.fillRect(0,0,128,128)
    const t=new THREE.CanvasTexture(c); this.contactTex=t; return t }

  // Phase51: LARGE visible wet street in spawn view. Glossy
  // instanced puddles reflect env/sky, elongated additive streaks
  // fake planar reflections of lamps/fires/buildings (no second
  // render pass, UHD-safe), wet sheen band over the road, contact
  // discs ground the vehicle footprints. 5 draw calls total.

  // Phase52: dense dressing in spawn view, all outdoor missions.
  // Trucks with PBR paint/glass/rubber, crate+barrel stacks,
  // overhead cross wires with hanging signs, big wall posters.
  // Opaque standard meshes static-merge, so draw cost stays low.

  // Phase53: fog depth billboards + splash rings + lamp glow.
  // Vertical gradient fog planes give scene depth (volumetric-look
  // approximation, documented), rings sell rain hitting puddles.

  // Phase55: ground foreground detail the player walks over:
  // dark tank-track ruts, dense bricks, crater rims, tufts.

  // Phase60: distant skyline silhouettes + chimneys + towers.
  private addSkyline60(rnd:()=>number){
    const prof=phase60Profile(this.mission.theme,this.settings.quality)
    const cols=[0x454c54,0x544a40,0x3e464e,0x5a5046]
    for(let i=0;i<prof.skyline;i++){
      const w=7+rnd()*10, h=6+rnd()*10, x=-95+i*(190/Math.max(1,prof.skyline-1))+(rnd()-0.5)*5
      this.box(x,h/2,prof.depthZ-rnd()*22,w,h,8,cols[i%4],false)
      if(rnd()<0.5) this.box(x,h+1.2,prof.depthZ-rnd()*22,w*0.55,2.4,6,cols[(i+1)%4],false) }
    for(let i=0;i<prof.chimneys;i++){
      const x=-60+i*24+(rnd()-0.5)*8, h=30+rnd()*14
      const ch=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.9,h,10),this.mat(0x6e4a3c,0.95))
      ch.position.set(x,h/2,prof.depthZ-8-rnd()*14); ch.castShadow=false
      this.scene.add(ch); this.staticBoxes.push(ch) }
    for(const tx of[-38,44]){ // church / clock tower silhouettes
      this.box(tx,11,prof.depthZ-4,6,22,6,0x655a4e,false)
      const spire=new THREE.Mesh(new THREE.ConeGeometry(3.4,9,4),this.mat(0x3f4a52,0.9))
      spire.position.set(tx,26.5,prof.depthZ-4); spire.rotation.y=Math.PI/4
      this.scene.add(spire); this.staticBoxes.push(spire) }
    console.log('PHASE60_SKYLINE',JSON.stringify(prof)) }

  // Phase62 detailed vehicles near spawn (first-minute realism)
  private addVehicles62(rnd:()=>number){
    const prof=phase62Profile(this.mission.theme,this.settings.quality)
    if(!prof.cars&&!prof.bikes) return
    const paint=(c:number)=>new THREE.MeshStandardMaterial({color:c,map:this.grunge(),roughness:prof.paintRoughness,metalness:prof.paintMetalness,envMapIntensity:prof.paintEnv})
    const glass=new THREE.MeshStandardMaterial({color:0xa8c8d8,roughness:prof.glassRoughness,metalness:0.1,envMapIntensity:prof.glassEnv,transparent:true,opacity:0.68})
    const tyre=new THREE.MeshStandardMaterial({color:0x1a1c1e,roughness:prof.tyreRoughness,metalness:0,envMapIntensity:prof.tyreEnv})
    const chrome=new THREE.MeshStandardMaterial({color:0xc8ccd0,roughness:prof.chromeRoughness,metalness:0.9,envMapIntensity:prof.chromeEnv})
    const car=(x:number,z:number,ry:number,c:number,burnt:boolean)=>{
      const g=new THREE.Group(), pm=paint(burnt?0x38322c:c)
      const add=(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number)=>{
        const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.castShadow=true; m.receiveShadow=true; g.add(m); return m }
      add(new THREE.BoxGeometry(1.8,0.55,4.4),pm,0,0.72,0) // body
      add(new THREE.BoxGeometry(1.66,0.72,2.1),pm,0,1.32,-0.25) // cabin
      add(new THREE.BoxGeometry(1.5,0.55,0.07),glass,0,1.38,0.84) // windshield
      add(new THREE.BoxGeometry(1.5,0.5,0.07),glass,0,1.36,-1.34) // rear glass
      for(const sx of[-0.85,0.85]) add(new THREE.BoxGeometry(0.06,0.5,1.8),glass,sx,1.36,-0.25)
      add(new THREE.BoxGeometry(1.7,0.42,1.25),pm,0,0.98,1.62) // hood
      add(new THREE.BoxGeometry(1.35,0.55,0.09),chrome,0,0.85,2.26) // grille
      add(new THREE.BoxGeometry(1.95,0.12,0.18),chrome,0,0.42,2.32) // bumper
      add(new THREE.BoxGeometry(1.95,0.12,0.18),chrome,0,0.42,-2.32)
      for(const hx of[-0.62,0.62]){ const hl=add(new THREE.SphereGeometry(0.16,12,9),
        new THREE.MeshStandardMaterial({color:0xf6e8c0,emissive:0xffd98a,emissiveIntensity:burnt?0:0.85,roughness:0.2,envMapIntensity:2.4}),hx,0.95,2.24)
        const ring=add(new THREE.TorusGeometry(0.17,0.035,8,18),chrome,hx,0.95,2.28) }
      for(const [wx,wz] of [[-0.88,1.45],[0.88,1.45],[-0.88,-1.45],[0.88,-1.45]] as const){
        const w=add(new THREE.CylinderGeometry(0.42,0.42,0.26,20),tyre,wx,0.42,wz); w.rotation.z=Math.PI/2
        const hub=add(new THREE.CylinderGeometry(0.17,0.17,0.3,12),chrome,wx,0.42,wz); hub.rotation.z=Math.PI/2
        for(let tr=0;tr<prof.treadRings;tr++){ const a=tr/prof.treadRings*Math.PI*2
          const tread=add(new THREE.BoxGeometry(0.28,0.09,0.14),tyre,wx,0.42+Math.sin(a)*0.42,wz+Math.cos(a)*0.42); tread.rotation.x=-a }
        const guard=add(new THREE.TorusGeometry(0.52,0.09,8,14,Math.PI),pm,wx,0.5,wz); guard.rotation.y=Math.PI/2 }
      const spare=add(new THREE.CylinderGeometry(0.4,0.4,0.22,18),tyre,0,0.95,-2.32); spare.rotation.x=Math.PI/2 // spare tyre rear
      add(new THREE.BoxGeometry(0.07,0.07,0.5),chrome,-0.95,1.15,0.7); add(new THREE.BoxGeometry(0.07,0.07,0.5),chrome,0.95,1.15,0.7) // mirrors stems
      g.position.set(x,0,z); g.rotation.y=ry; if(burnt) g.rotation.z=0.025
      this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(x-1.2,0,z-2.5),max:new THREE.Vector3(x+1.2,1.8,z+2.5)}) }
    if(prof.cars>0) car(-7.6,-9,0.28,0x4c5a44,false)
    if(prof.cars>1) car(7.8,-30,-0.22,0x5d4a3a,true)
    const bike=(x:number,z:number,ry:number)=>{
      const g=new THREE.Group(), pm=paint(0x46523e)
      const add=(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number)=>{
        const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.castShadow=true; g.add(m); return m }
      for(const wz of[0.85,-0.85]){ const w=add(new THREE.TorusGeometry(0.34,0.09,9,20),tyre,0,0.36,wz); w.rotation.y=0
        const hub=add(new THREE.CylinderGeometry(0.07,0.07,0.12,10),chrome,0,0.36,wz); hub.rotation.z=Math.PI/2 }
      add(new THREE.BoxGeometry(0.34,0.42,1.15),pm,0,0.68,0) // tank/engine
      add(new THREE.BoxGeometry(0.42,0.12,0.55),this.mat(0x3a2e22,0.95),0,0.98,-0.35) // seat
      const bar=add(new THREE.CylinderGeometry(0.035,0.035,0.85,8),chrome,0,1.12,0.78); bar.rotation.z=Math.PI/2
      const hl=add(new THREE.SphereGeometry(0.11,10,8),new THREE.MeshStandardMaterial({color:0xf6e8c0,emissive:0xffd98a,emissiveIntensity:0.8,roughness:0.2,envMapIntensity:2.2}),0,0.95,0.95)
      add(new THREE.BoxGeometry(0.85,0.55,1.7),pm,0.78,0.55,-0.1) // sidecar
      const sw=add(new THREE.CylinderGeometry(0.3,0.3,0.18,16),tyre,1.22,0.3,-0.55); sw.rotation.z=Math.PI/2
      g.position.set(x,0,z); g.rotation.y=ry; this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(x-0.8,0,z-1.3),max:new THREE.Vector3(x+1.4,1.2,z+1.3)}) }
    if(prof.bikes>0) bike(6.9,-13,-0.35)
    if(prof.bikes>1) bike(-7.1,-38,0.3)
    console.log('PHASE62_VEHICLES',JSON.stringify(prof)) }

  // Phase63 facade realism along both street walls
  private addFacade63(rnd:()=>number){
    const prof=phase63Profile(this.mission.theme,this.settings.quality)
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), qt=new THREE.Quaternion(), pv=new THREE.Vector3(), sc=new THREE.Vector3()
    const inst=(geo:THREE.BufferGeometry,mat:THREE.Material,count:number,place:(i:number)=>void,shadow=false)=>{
      if(count<=0) return
      const im=new THREE.InstancedMesh(geo,mat,count)
      for(let i=0;i<count;i++){ place(i); qt.setFromEuler(e); m4.compose(pv,qt,sc); im.setMatrixAt(i,m4) }
      im.instanceMatrix.needsUpdate=true; im.receiveShadow=true; im.castShadow=shadow; this.scene.add(im) }
    // balcony slabs + front rails (two instanced kinds)
    inst(new THREE.BoxGeometry(0.9,0.14,2.6),this.texMat('cracked_concrete_wall',1,1,0xb8a890,1.2,0.94),prof.balconies,i=>{
      const side=i%2?1:-1; pv.set(side*12.1,3.1+Math.floor(rnd()*3)*3,-4-Math.floor(i/2)*11-rnd()*4)
      e.set(0,0,(rnd()-0.5)*0.04); sc.set(1,1,1) },true)
    inst(new THREE.BoxGeometry(0.07,0.85,2.6),this.mat(0x33383c,0.45),prof.balconies,i=>{
      const side=i%2?1:-1; pv.set(side*11.68,3.6+Math.floor(rnd()*3)*3,-4-Math.floor(i/2)*11-rnd()*4)
      e.set(0,0,0); sc.set(1,1,1) })
    // drainpipes vertical, rusty metal
    inst(new THREE.CylinderGeometry(0.09,0.09,9,8),this.mat(0x5d4a3a,0.55),prof.drainpipes,i=>{
      const side=i%2?1:-1; pv.set(side*12.55,4.5,-2-Math.floor(i/2)*12-rnd()*5)
      e.set((rnd()-0.5)*0.03,0,(rnd()-0.5)*0.03); sc.set(1,0.7+rnd()*0.6,1) },true)
    // wooden shutters beside windows, some hanging crooked
    inst(new THREE.BoxGeometry(0.07,1.55,0.62),this.mat(0x5c6b4a,0.9),prof.shutters,i=>{
      const side=i%2?1:-1; pv.set(side*12.6,1.9+Math.floor(rnd()*3)*3,4-rnd()*88)
      e.set(0,0,(rnd()-0.5)*0.35); sc.set(1,1,1) })
    // reflective broken-glass shards on ground near facades
    inst(new THREE.CircleGeometry(0.14,3),new THREE.MeshStandardMaterial({color:0xbdd8e4,roughness:0.05,metalness:0.1,envMapIntensity:prof.glassEnv}),prof.glassShards,()=>{
      const side=rnd()<0.5?-1:1; pv.set(side*(5+rnd()*7),0.09,6-rnd()*92)
      e.set(-Math.PI/2,0,rnd()*Math.PI); const k=0.7+rnd()*1.6; sc.set(k,k,1) })
    // scorch / bullet decals on walls (dark discs)
    inst(new THREE.CircleGeometry(0.5,12),new THREE.MeshBasicMaterial({color:0x211d19,transparent:true,opacity:phase67Profile(this.settings.quality).scorchOpacity,depthWrite:false}),prof.scorchDecals,i=>{
      const side=i%2?1:-1; pv.set(side*12.62,0.6+rnd()*phase67Profile(this.settings.quality).scorchMaxY,4-rnd()*88)
      e.set(0,side>0?-Math.PI/2:Math.PI/2,0); const k=0.35+rnd()*phase67Profile(this.settings.quality).scorchMaxScale; sc.set(k,k,1) })
    // doorway depth: dark recess + lintel + step
    for(let i=0;i<prof.doorways;i++){ const side=i%2?1:-1, z=-6-i*11
      this.box(side*12.7,1.5,z,0.25,3,1.7,0x241f1a,false)
      this.box(side*12.55,3.15,z,0.5,0.35,2.1,0x8a7a62,false)
      this.box(side*12.2,0.12,z,0.9,0.24,2.0,0x9a8a72,false) }
    console.log('PHASE63_FACADE',JSON.stringify(prof)) }

  // Phase64 street/trench realism
  private addStreet64(rnd:()=>number){
    const prof=phase64Profile(this.mission.theme,this.settings.quality)
    const steel=new THREE.MeshStandardMaterial({color:0x4a4d4f,roughness:0.42,metalness:0.85,envMapIntensity:1.3,map:this.grunge()})
    if(prof.tramRails){ // shiny rails catch sky/env = wet street read
      const railMat=new THREE.MeshStandardMaterial({color:0x9aa2a8,roughness:prof.railRoughness,metalness:0.95,envMapIntensity:prof.railEnv})
      for(const rx of[-2.15,-0.75,2.15,0.75]){
        const rail=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.07,170),railMat)
        rail.position.set(rx,0.09,-42); rail.receiveShadow=true; this.scene.add(rail) }
      const m4=new THREE.Matrix4(),e=new THREE.Euler(),qt=new THREE.Quaternion(),pv=new THREE.Vector3(),sc=new THREE.Vector3(1,1,1)
      const sleepers=new THREE.InstancedMesh(new THREE.BoxGeometry(2.1,0.09,0.34),this.mat(0x4e3f2e,0.97),prof.sleepers)
      for(let i=0;i<prof.sleepers;i++){ const side=i%2?1:-1
        pv.set(side*1.45,0.045,4-Math.floor(i/2)*2.9); e.set(0,(rnd()-0.5)*0.03,0); qt.setFromEuler(e)
        m4.compose(pv,qt,sc); sleepers.setMatrixAt(i,m4) }
      sleepers.instanceMatrix.needsUpdate=true; sleepers.receiveShadow=true; this.scene.add(sleepers) }
    // steel hedgehogs: 3 crossed beams each
    for(let i=0;i<prof.hedgehogs;i++){
      const side=i%2?1:-1, x=side*(4.6+rnd()*3.6), z=-8-i*9.5-rnd()*3, g=new THREE.Group()
      for(const [rx,rz] of [[0.7,0],[-0.7,0],[0,0.7]] as const){
        const beam=new THREE.Mesh(new THREE.BoxGeometry(0.18,2.3,0.18),steel)
        beam.rotation.set(rx,0,rz); beam.position.y=0.75; beam.castShadow=true; g.add(beam) }
      g.position.set(x,0,z); g.rotation.y=rnd()*Math.PI; this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(x-0.9,0,z-0.9),max:new THREE.Vector3(x+0.9,1.5,z+0.9)}) }
    // barbed wire coils: stacked torus rings on stakes
    for(let i=0;i<prof.wireCoils;i++){
      const side=i%2?1:-1, x=side*(5.8+rnd()*4.2), z=-4-i*6.5-rnd()*3
      for(let r=0;r<3;r++){ const coil=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.035,6,22),steel)
        coil.position.set(x,0.45+r*0.32,z); coil.rotation.y=rnd()*0.6; coil.castShadow=true
        this.scene.add(coil); this.solids.push(coil) } }
    // Maxim nest: shield + barrel + wheels behind sandbags near spawn
    if(prof.maximNest){ const g=new THREE.Group()
      const shield=new THREE.Mesh(new THREE.BoxGeometry(1.15,0.85,0.08),new THREE.MeshStandardMaterial({color:0x4c5544,roughness:0.5,metalness:0.6,envMapIntensity:1.1,map:this.grunge()}))
      shield.position.y=0.72; shield.castShadow=true; g.add(shield)
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.07,1.15,10),steel)
      barrel.rotation.x=Math.PI/2; barrel.position.set(0,0.82,0.45); g.add(barrel)
      const jacket=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.62,12),steel)
      jacket.rotation.x=Math.PI/2; jacket.position.set(0,0.82,0.05); g.add(jacket)
      for(const wx of[-0.62,0.62]){ const w=new THREE.Mesh(new THREE.TorusGeometry(0.3,0.055,8,18),this.mat(0x5a4a34,0.9))
        w.position.set(wx,0.32,-0.15); w.rotation.y=Math.PI/2; w.castShadow=true; g.add(w) }
      g.position.set(-4.9,0,-14); g.rotation.y=0.5; this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(-5.7,0,-14.8),max:new THREE.Vector3(-4.1,1.2,-13.2)}) }
    // bent lamp posts with warm heads
    for(let i=0;i<prof.lampPosts;i++){ const side=i%2?1:-1, x=side*6.1, z=-6-i*12
      const post=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,5.6,9),steel)
      post.position.set(x,2.8,z); post.rotation.z=side*(i%3===0?0.14:0.03); post.castShadow=true
      this.scene.add(post); this.solids.push(post)
      const arm=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.09,0.09),steel)
      arm.position.set(x-side*0.7,5.55,z); this.scene.add(arm); this.solids.push(arm)
      const head=new THREE.Mesh(new THREE.SphereGeometry(0.19,12,9),
        new THREE.MeshStandardMaterial({color:0xffe2b0,emissive:0xffc978,emissiveIntensity:this.night?2.2:0.55,roughness:0.25,envMapIntensity:2}))
      head.position.set(x-side*1.4,5.42,z); this.scene.add(head) }
    // manhole covers: dark metal discs with rim
    const m4=new THREE.Matrix4(),e=new THREE.Euler(-Math.PI/2,0,0),qt=new THREE.Quaternion().setFromEuler(e),pv=new THREE.Vector3(),sc=new THREE.Vector3(1,1,1)
    if(prof.manholes>0){ const mh=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55,0.55,0.05,20),steel,prof.manholes)
      for(let i=0;i<prof.manholes;i++){ pv.set((rnd()-0.5)*7,0.07,2-i*9-rnd()*4); m4.compose(pv,qt,sc); mh.setMatrixAt(i,m4) }
      mh.instanceMatrix.needsUpdate=true; mh.receiveShadow=true; this.scene.add(mh) }
    console.log('PHASE64_STREET',JSON.stringify(prof)) }

  // Phase65 living atmosphere: drifting fog banks, searchlights, embers
  private addAtmosphere65(rnd:()=>number){
    const prof=phase65Profile(this.mission.theme,this.settings.quality,this.night)
    const look=lookForMode(this.mission.theme,this.night)
    if(prof.fogBanks>0){
      const c=document.createElement('canvas'); c.width=c.height=128
      const g=c.getContext('2d')!; const rg=g.createRadialGradient(64,64,4,64,64,62)
      rg.addColorStop(0,'rgba(255,255,255,0.85)'); rg.addColorStop(0.6,'rgba(255,255,255,0.35)'); rg.addColorStop(1,'rgba(255,255,255,0)')
      g.fillStyle=rg; g.fillRect(0,0,128,128)
      const tex=new THREE.CanvasTexture(c)
      for(let i=0;i<prof.fogBanks;i++){
        const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:look.fog,transparent:true,
          opacity:prof.fogBankOpacity,depthWrite:false}))
        sp.position.set((rnd()-0.5)*24,1.1+rnd()*2.2,-10-i*9-rnd()*5)
        sp.scale.set(17+rnd()*13,4.5+rnd()*2.5,1); sp.renderOrder=6
        this.scene.add(sp); this.fogBanks.push(sp) } }
    // searchlight beams: additive cones sweeping from rooftops
    for(let i=0;i<prof.searchlights;i++){
      const beam=new THREE.Mesh(new THREE.ConeGeometry(3.2,42,14,1,true),
        new THREE.MeshBasicMaterial({color:0xfff2cf,transparent:true,opacity:prof.beamOpacity,
          blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}))
      beam.position.set(i?13:-13,19,-46-i*22); beam.rotation.z=i?-0.5:0.5; beam.rotation.x=0.18
      beam.renderOrder=7; this.scene.add(beam)
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.32,12,9),
        new THREE.MeshStandardMaterial({color:0xfff6da,emissive:0xffe9b0,emissiveIntensity:2.4,roughness:0.3}))
      lamp.position.set(i?13:-13,0.4+7,-46-i*22); this.scene.add(lamp) }
    if(prof.embers>0){
      const pos=new Float32Array(prof.embers*3)
      for(let i=0;i<prof.embers;i++) pos.set([(rnd()-0.5)*22,0.2+rnd()*6.5,6-rnd()*84],i*3)
      const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
      this.emberPts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffb36b,size:prof.emberSize,
        transparent:true,opacity:0.75,depthWrite:false,blending:THREE.AdditiveBlending}))
      this.emberPts.frustumCulled=false; this.scene.add(this.emberPts) }
    console.log('PHASE65_ATMOS',JSON.stringify(prof)) }

  // Phase68 destroyed tram car on the rails, spawn-view landmark
  private addTram68(rnd:()=>number){
    const prof=phase68Profile(this.mission.theme,this.settings.quality)
    if(!prof.tram) return
    const paint=new THREE.MeshStandardMaterial({color:0x7a3b2e,map:this.grunge(),roughness:prof.paintRoughness,metalness:0.32,envMapIntensity:prof.paintEnv})
    const cream=new THREE.MeshStandardMaterial({color:0xcbb894,map:this.grunge(),roughness:0.42,metalness:0.25,envMapIntensity:1.7})
    const glass=new THREE.MeshStandardMaterial({color:0x9fc4d4,roughness:prof.glassRoughness,metalness:0.1,envMapIntensity:prof.glassEnv,transparent:true,opacity:0.62})
    const dark=new THREE.MeshStandardMaterial({color:0x1e2124,roughness:0.6,metalness:0.4,envMapIntensity:0.7})
    const steel=new THREE.MeshStandardMaterial({color:0x565a5e,roughness:prof.steelRoughness,metalness:0.88,envMapIntensity:prof.steelEnv,map:this.grunge()})
    const g=new THREE.Group()
    const add=(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number)=>{
      const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.castShadow=true; m.receiveShadow=true; g.add(m); return m }
    add(new THREE.BoxGeometry(2.5,1.15,10.5),paint,0,1.05,0) // lower body
    add(new THREE.BoxGeometry(2.44,1.25,10.3),cream,0,2.25,0) // window band
    add(new THREE.BoxGeometry(2.3,0.28,10.7),dark,0,3.02,0) // roof
    add(new THREE.BoxGeometry(2.54,0.16,10.54),steel,0,1.66,0) // waist trim
    for(const sx of[-1.24,1.24]) for(let i=0;i<prof.windows;i++){
      const broken=rnd()<0.35
      add(new THREE.BoxGeometry(0.06,0.92,0.78),broken?dark:glass,sx,2.3,-4.4+i*(8.8/Math.max(1,prof.windows-1))) }
    for(const ez of[-5.28,5.28]){ add(new THREE.BoxGeometry(1.9,1.0,0.08),glass,0,2.32,ez)
      add(new THREE.BoxGeometry(0.5,0.5,0.1),dark,-0.7,1.15,ez) } // cab glass + route box
    for(const bz of[-3.6,3.6]){ add(new THREE.BoxGeometry(2.0,0.4,2.2),dark,0,0.42,bz) // bogie
      for(const wx of[-0.72,0.72]) for(const wz of[-0.75,0.75]){
        const w=add(new THREE.CylinderGeometry(0.42,0.42,0.16,18),steel,wx,0.42,bz+wz); w.rotation.z=Math.PI/2 } }
    // pantograph: crossed arms + contact bar on roof
    for(const sgn of[-1,1]){ const arm=add(new THREE.CylinderGeometry(0.035,0.035,2.2,7),steel,0,3.75,sgn*0.55)
      arm.rotation.x=sgn*0.62 }
    add(new THREE.BoxGeometry(1.7,0.07,0.3),steel,0,4.32,0)
    const hl=add(new THREE.SphereGeometry(0.17,12,9),new THREE.MeshStandardMaterial({color:0xf6e8c0,emissive:0xffd98a,emissiveIntensity:this.night?1.6:0.35,roughness:0.2,envMapIntensity:2.4}),0,1.5,-5.36)
    g.position.set(-1.45,0,-24); g.rotation.y=0.035; g.rotation.z=0.012
    this.scene.add(g); this.solids.push(g)
    this.colliders.push({min:new THREE.Vector3(-2.9,0,-29.6),max:new THREE.Vector3(0,3.2,-18.4)})
    console.log('PHASE68_TRAM',JSON.stringify(prof)) }


  // Phase69 anti-tank gun position, right side of spawn street
  private addGun69(rnd:()=>number){
    const prof=phase69Profile(this.mission.theme,this.settings.quality)
    if(!prof.gun) return
    const paint=new THREE.MeshStandardMaterial({color:0x4c5a44,map:this.grunge(),roughness:prof.paintRoughness,metalness:0.45,envMapIntensity:prof.paintEnv})
    const steel=new THREE.MeshStandardMaterial({color:0x3c4044,roughness:prof.steelRoughness,metalness:0.9,envMapIntensity:prof.steelEnv,map:this.grunge()})
    const brass=new THREE.MeshStandardMaterial({color:0xc9a24d,roughness:prof.brassRoughness,metalness:0.95,envMapIntensity:prof.brassEnv})
    const tyre=new THREE.MeshStandardMaterial({color:0x1a1c1e,roughness:0.97,metalness:0,envMapIntensity:0.2})
    const g=new THREE.Group()
    const add=(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number)=>{
      const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.castShadow=true; m.receiveShadow=true; g.add(m); return m }
    const barrel=add(new THREE.CylinderGeometry(0.055,0.085,3.6,12),steel,0,1.02,-1.15); barrel.rotation.x=Math.PI/2-0.06
    const muzzle=add(new THREE.CylinderGeometry(0.11,0.11,0.34,12),steel,0,1.13,-2.85); muzzle.rotation.x=Math.PI/2-0.06
    add(new THREE.BoxGeometry(0.42,0.5,0.85),paint,0,0.95,0.75) // breech
    add(new THREE.BoxGeometry(1.9,1.05,0.09),paint,0,0.92,-0.15) // shield
    add(new THREE.BoxGeometry(1.9,0.3,0.09),paint,0,1.58,-0.05).rotation.x=-0.5 // shield top flap
    for(const sx of[-1,1]){ const trail=add(new THREE.BoxGeometry(0.14,0.2,2.6),paint,sx*0.75,0.42,1.9)
      trail.rotation.y=sx*0.38; trail.rotation.x=0.16
      const w=add(new THREE.TorusGeometry(0.52,0.11,10,22),tyre,sx*1.02,0.55,0.25); w.rotation.y=Math.PI/2
      const hub=add(new THREE.CylinderGeometry(0.16,0.16,0.14,12),steel,sx*1.02,0.55,0.25); hub.rotation.z=Math.PI/2
      for(let sp=0;sp<6;sp++){ const a=sp/6*Math.PI
        const spoke=add(new THREE.BoxGeometry(0.05,1.0,0.05),steel,sx*1.02,0.55,0.25); spoke.rotation.x=a } }
    // shell crates + brass shells stacked beside gun
    for(let i=0;i<prof.crates;i++){
      add(new THREE.BoxGeometry(0.95,0.34,0.55),this.mat(0x6e5a3e,0.95),-1.9+(i%2)*0.1,0.18+Math.floor(i/2)*0.36,0.4+(i%3)*0.12) }
    for(let i=0;i<prof.shells;i++){
      const sx=-1.55+(i%5)*0.17, sz=1.35+Math.floor(i/5)*0.2
      add(new THREE.CylinderGeometry(0.045,0.055,0.42,9),brass,sx,0.21,sz)
      add(new THREE.ConeGeometry(0.045,0.16,9),steel,sx,0.5,sz) }
    for(const [px,pz] of [[-2.3,-0.9],[2.3,-0.9],[-2.3,2.6],[2.3,2.6]] as const){
      const pole=add(new THREE.CylinderGeometry(0.04,0.05,2.5,7),this.mat(0x5a4a34,0.95),px,1.25,pz)
      pole.rotation.z=(rnd()-0.5)*0.12 }
    g.position.set(5.4,0,-19); g.rotation.y=-0.42
    this.scene.add(g); this.solids.push(g)
    this.colliders.push({min:new THREE.Vector3(3.4,0,-22),max:new THREE.Vector3(7.6,1.7,-16)})
    console.log('PHASE69_GUN',JSON.stringify(prof)) }


  // Phase70 distinct close landmark per mission (spawn view)
  private addLandmark70(rnd:()=>number){
    const prof=phase70Profile(this.mission.theme,this.settings.quality)
    const theme=this.mission.theme
    const brick=this.texMat('broken_brick_wall',2,3,0x5f4636,1.3,0.95)
    const conc=this.texMat('cracked_concrete_wall',2,3,0x6b6258,1.25,0.94)
    const dark=this.mat(0x35322e,0.9), steel=this.mat(0x4a4d4f,0.45)
    // close detailed buildings both sides, every theme, windows dark
    for(let i=0;i<prof.closeBuildings;i++){
      const side=i%2?1:-1, z=-8-Math.floor(i/2)*17-rnd()*3, h=10+rnd()*6
      this.box(side*prof.buildingX,h/2,z,5.2,h,13,i%2?0x7a5c48:0x6e5646,true,0,i%2?conc:brick)
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<4;wn++)
        this.box(side*(prof.buildingX-2.66),1.9+f*3,z-4.8+wn*3.2,0.12,1.7,1.25,windowVariant(i*11+f*3+wn),false) }
    if(theme==='factory'||theme==='pavlov'){
      for(const [cx,cz,ch] of [[-13,-38,26],[12,-56,30]] as const){
        const chm=new THREE.Mesh(new THREE.CylinderGeometry(1.0,1.7,ch,12),brick)
        chm.position.set(cx,ch/2,cz); chm.castShadow=true; this.scene.add(chm); this.staticBoxes.push(chm)
        this.box(cx,ch+0.4,cz,2.4,0.8,2.4,0x4a3a30,false) }
      this.box(-11,4.5,-52,7,9,26,0x6e5646,true,0,brick) } // factory hall
    if(theme==='river'){
      for(const px of[-9.5,-9.5]) this.box(px,7,-30,0.5,14,0.5,0x4a4238,false)
      this.box(-9.5,13.6,-30,0.45,0.45,15,0x4a4238,false) // crane jib
      this.box(9.8,1.1,-34,4.5,2.2,13,0x4e4a42,true,0,steel) // barge hull
      this.box(9.8,2.6,-38,3.4,1.6,4,0x6e5a44,false) }
    if(theme==='streets'||theme==='pavlov'){
      this.box(10.6,11,-40,6,22,6,0x7a5c48,true,0,brick) // corner/clock tower
      const sp=new THREE.Mesh(new THREE.ConeGeometry(3.6,7,4),dark)
      sp.position.set(10.6,25.5,-40); sp.rotation.y=Math.PI/4; this.scene.add(sp); this.staticBoxes.push(sp)
      this.box(7.5,17,-40,0.15,2.6,2.6,0xd8cdb4,false) } // clock face
    if(theme==='house'){
      this.box(-10.8,8,-42,5.5,16,5.5,0x8d867a,true,0,conc) // church tower
      const sp=new THREE.Mesh(new THREE.ConeGeometry(3.2,8,8),this.mat(0x3f5a52,0.85))
      sp.position.set(-10.8,20,-42); this.scene.add(sp); this.staticBoxes.push(sp) }
    if(theme==='encirclement'){
      for(const [ix,iz] of [[-9.5,-26],[9.5,-44]] as const){
        this.box(ix,1.6,iz,6,3.2,8,0x6e5a44,true)
        const roof=new THREE.Mesh(new THREE.ConeGeometry(4.6,2.6,4),this.mat(0xe2e8ea,0.9))
        roof.position.set(ix,4.5,iz); roof.rotation.y=Math.PI/4; roof.scale.z=1.5
        this.scene.add(roof); this.staticBoxes.push(roof) }
      for(let i=0;i<8;i++){ const side=i%2?1:-1
        const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.16,4.6,6),dark)
        tr.position.set(side*(8+rnd()*3),2.3,-10-i*9); tr.rotation.z=(rnd()-0.5)*0.25
        this.scene.add(tr); this.staticBoxes.push(tr) } }
    if(theme==='final'){
      this.box(0,7,-72,2.2,14,2.2,0x8d867a,false,0,conc) // obelisk far centre
      this.box(9.5,6,-30,0.18,12,0.18,0x4a4238,false)
      this.box(8.2,10.6,-30,2.6,1.5,0.08,0x9a1f1f,false) } // red flag
    console.log('PHASE70_LANDMARK',JSON.stringify(prof)) }


  // Phase71 sidewalks/curbs/drains/cobble strips
  private addStreet71(rnd:()=>number){
    const prof=phase71Profile(this.mission.theme,this.settings.quality)
    if(prof.sidewalks){
      const slabM=this.texMat('cracked_concrete_wall',1,1,0x7d766a,1.25,0.94)
      const m4=new THREE.Matrix4(),e=new THREE.Euler(),qt=new THREE.Quaternion(),pv=new THREE.Vector3(),sc=new THREE.Vector3(1,1,1)
      const slabs=new THREE.InstancedMesh(new THREE.BoxGeometry(3.4,0.22,2.9),slabM,prof.slabs)
      for(let i=0;i<prof.slabs;i++){ const side=i%2?1:-1
        pv.set(side*6.9,0.11,6-Math.floor(i/2)*3.05); e.set(0,(rnd()-0.5)*0.02,0); qt.setFromEuler(e)
        m4.compose(pv,qt,sc); slabs.setMatrixAt(i,m4) }
      slabs.instanceMatrix.needsUpdate=true; slabs.receiveShadow=true; this.scene.add(slabs)
      for(const side of[-1,1]){ // curb stones
        const curb=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.3,170),this.mat(0x6b655c,0.95))
        curb.position.set(side*5.05,0.15,-42); curb.receiveShadow=true; this.scene.add(curb); this.staticBoxes.push(curb) } }
    if(prof.cobble) for(const side of[-1,1]){ // cobble gutter strips, wet sheen
      const gut=new THREE.Mesh(new THREE.PlaneGeometry(1.1,170),
        new THREE.MeshStandardMaterial({color:0x3c4148,roughness:0.3,metalness:0.08,envMapIntensity:1.4,transparent:true,opacity:0.5,depthWrite:false}))
      gut.rotation.x=-Math.PI/2; gut.position.set(side*4.35,0.055,-42); gut.renderOrder=1
      gut.receiveShadow=true; this.scene.add(gut) }
    if(prof.drains>0){ // drain grates: dark slatted boxes at curb
      const m4=new THREE.Matrix4(),e=new THREE.Euler(),qt=new THREE.Quaternion(),pv=new THREE.Vector3(),sc=new THREE.Vector3(1,1,1)
      const dr=new THREE.InstancedMesh(new THREE.BoxGeometry(0.7,0.06,1.1),this.mat(0x2c2e30,0.45),prof.drains)
      for(let i=0;i<prof.drains;i++){ const side=i%2?1:-1
        pv.set(side*4.7,0.08,2-Math.floor(i/2)*14); e.set(0,0,0); qt.setFromEuler(e)
        m4.compose(pv,qt,sc); dr.setMatrixAt(i,m4) }
      dr.instanceMatrix.needsUpdate=true; dr.receiveShadow=true; this.scene.add(dr) }
    console.log('PHASE71_STREET',JSON.stringify(prof)) }


  // Phase86 restore old decorated environment: dense buildings
  // both sides from spawn, tank + crates + sandbags in first view.
  // Encirclement = dark snow village houses with snow roofs.
  private addSpawnCity86(rnd:()=>number){
    const prof=phase86Profile(this.mission.theme,this.settings.quality,this.night)
    if(!prof.spawnBuildings) return
    const snow=prof.village
    const brick=this.texMat('broken_brick_wall',2,3,snow?0x7a5c42:0x8a5f46,1.3,0.95)
    const plaster=this.texMat('damaged_plaster',2,3,snow?0x8a7358:0x9a8468,1.2,0.95)
    const roofM=this.mat(snow?0xdde6e8:0x3d3833,0.95)
    const bannerCols=[0x9a3324,0x2e5a6b,0xb05a2c,0x5c7a4a]
    for(let i=0;i<prof.spawnBuildings;i++){
      const side=i%2?1:-1, row=Math.floor(i/2)
      const z=4-row*12-rnd()*2, x=side*prof.buildingX
      const h=snow?5+rnd()*2.5:9+rnd()*6, d=10.5
      this.box(x,h/2,z,4.6,h,d,i%2?0x8a6a54:0x7c5a44,true,0,i%2?plaster:brick)
      this.box(x,h+0.25,z,5.1,0.5,d*0.92,snow?0xdde6e8:0x3d3833,false,0,roofM) // roof / snow cap
      this.box(x-side*1.2,h+0.9,z-d*0.28,1.6,1.3,2.4,i%2?0x8a6a54:0x7c5a44,false) // broken top block
      if(snow) this.box(x+side*1.1,h+1.1,z+d*0.25,0.55,1.7,0.55,0x7a4a3c,false) // chimney
      for(let f=0;f<Math.floor(h/2.9);f++) for(let wn=0;wn<3;wn++)
        this.box(x-side*2.36,1.8+f*2.9,z-d/2+2+wn*3.2,0.12,1.3,0.95,windowVariant(i*13+f*3+wn),false)
      this.box(x-side*2.38,1.45,z+2.6,0.14,2.9,1.5,0x241f1a,false) // doorway
      if(i<prof.banners) this.box(x-side*2.42,3.4,z-2.4,0.09,3.1,1.5,bannerCols[i%4],false)
      // rubble spill at building foot
      this.box(x-side*3.1,0.55,z+(rnd()-0.5)*5,2.2,1.1,3,0x6b5f4e,false,0,this.texMat('rubble',1,1,0xa89880)) }
    // tank wreck right side, visible from spawn (old screenshot)
    if(prof.tank){ const g=new THREE.Group()
      const armor=new THREE.MeshStandardMaterial({color:0x4c5a44,map:this.grunge(),roughness:0.55,metalness:0.55,envMapIntensity:1.15})
      const dark=new THREE.MeshStandardMaterial({color:0x2c2e2a,roughness:0.7,metalness:0.4})
      const add=(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number)=>{
        const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.castShadow=true; m.receiveShadow=true; g.add(m); return m }
      add(new THREE.BoxGeometry(2.9,1.05,6.2),armor,0,0.95,0)
      add(new THREE.BoxGeometry(1.9,0.85,2.7),armor,0,1.85,-0.3)
      const barrel=add(new THREE.CylinderGeometry(0.08,0.11,3.8,10),dark,0,2.0,-3.4); barrel.rotation.x=Math.PI/2-0.05
      for(const sx of[-1.35,1.35]){ add(new THREE.BoxGeometry(0.55,0.95,6.4),dark,sx,0.55,0)
        for(let wI=0;wI<5;wI++){ const w=add(new THREE.CylinderGeometry(0.42,0.42,0.6,14),armor,sx,0.48,-2.5+wI*1.25); w.rotation.z=Math.PI/2 } }
      add(new THREE.CylinderGeometry(0.32,0.32,0.18,12),dark,0.5,2.36,-0.3) // hatch
      g.position.set(6.9,0,-36); g.rotation.y=-0.42; this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(4.9,0,-39.6),max:new THREE.Vector3(8.9,2.4,-32.4)}) }
    // crate/barrel stacks + sandbag lines framing the route
    for(let i=0;i<prof.crateStacks;i++){
      const side=i%2?1:-1, x=side*5.5, z=-5-Math.floor(i/2)*13-rnd()*3
      this.box(x,0.45,z,1.15,0.9,1.15,0x6e5b40,true,rnd()*0.4)
      this.box(x+side*0.3,1.3,z+0.2,0.95,0.8,0.95,0x7a6547,false,rnd()*0.5)
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,1,12),this.mat(i%3?0x5a4a38:0x4a5a4e,0.7))
      barrel.position.set(x-side*1.05,0.5,z-0.5); barrel.castShadow=true; this.scene.add(barrel); this.solids.push(barrel) }
    for(let i=0;i<prof.sandbagLines;i++){
      const side=i%2?1:-1
      this.box(side*4.6,0.55,-11-Math.floor(i/2)*17,3.6,1.1,1.15,0x8a7a58)
      this.box(side*4.6,1.25,-11-Math.floor(i/2)*17,3,0.35,0.95,0x7d6e50,false) }
    console.log('PHASE86_RESTORE',JSON.stringify(prof)) }
  private addGroundForeground(rnd:()=>number){
    const prof=phase55Profile(this.mission.theme,this.settings.quality)
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), qt=new THREE.Quaternion(), pv=new THREE.Vector3(), sc=new THREE.Vector3()
    const inst=(geo:THREE.BufferGeometry,mat:THREE.Material,count:number,place:(i:number)=>void,shadow=false)=>{
      if(count<=0) return
      const im=new THREE.InstancedMesh(geo,mat,count)
      for(let i=0;i<count;i++){ place(i); qt.setFromEuler(e); m4.compose(pv,qt,sc); im.setMatrixAt(i,m4) }
      im.instanceMatrix.needsUpdate=true; im.receiveShadow=true; im.castShadow=shadow; this.scene.add(im) }
    // tank-track ruts: two dark glossy strips pairs down street
    for(let r=0;r<prof.ruts;r++){
      const rut=new THREE.Mesh(new THREE.PlaneGeometry(0.62,150),
        new THREE.MeshStandardMaterial({color:0x2e2a24,roughness:0.35,metalness:0.05,envMapIntensity:0.9,transparent:true,opacity:0.55,depthWrite:false}))
      rut.rotation.x=-Math.PI/2; rut.position.set(r<2?-1.6+r*3.2:-3.4+(r-2)*6.8,0.065,-40)
      rut.renderOrder=1; rut.receiveShadow=true; this.scene.add(rut) }
    // dense bricks/debris, heavier near spawn (first minute view)
    inst(new THREE.BoxGeometry(0.24,0.11,0.12),this.texMat('broken_brick_wall',1,1,0xb89880,1.2,0.97),prof.bricks,()=>{
      const near=rnd()<0.55
      pv.set((rnd()-0.5)*(near?15:22),0.07,near?6-rnd()*34:6-rnd()*92)
      e.set((rnd()-0.5)*0.4,rnd()*Math.PI,(rnd()-0.5)*0.4)
      const k=0.8+rnd()*1.5; sc.set(k,k,k) },true)
    // raised crater rims: torus arcs half-sunk, rubble texture
    inst(new THREE.TorusGeometry(1,0.22,7,18),this.texMat('rubble',2,1,0xa89880,1.35,0.97),prof.craterRims,()=>{
      pv.set((rnd()-0.5)*15,0.02,2-rnd()*80); e.set(-Math.PI/2,0,rnd()*Math.PI)
      const k=1.1+rnd()*1.7; sc.set(k,k,0.55) },true)
    // reed/grass tufts at street edges (crossed cones read as tufts)
    inst(new THREE.ConeGeometry(0.16,0.85,6),this.mat(this.mission.theme==='encirclement'?0x9aa48e:0x6a6e4a,1),prof.tufts,()=>{
      const side=rnd()<0.5?-1:1
      pv.set(side*(5.6+rnd()*6.5),0.4,6-rnd()*92)
      e.set((rnd()-0.5)*0.35,rnd()*Math.PI,(rnd()-0.5)*0.35)
      const k=0.8+rnd()*1.1; sc.set(k,k,k) })
    console.log('PHASE55_GROUND',JSON.stringify(prof)) }
  private addAtmosphere53(rnd:()=>number){
    const prof=phase53Profile(this.mission.theme,this.settings.quality)
    const look=lookForMode(this.mission.theme,this.night)
    if(prof.fogBillboards>0){
      const c=document.createElement('canvas'); c.width=16; c.height=128
      const g=c.getContext('2d')!; const grad=g.createLinearGradient(0,0,0,128)
      grad.addColorStop(0,'rgba(255,255,255,0)'); grad.addColorStop(0.55,'rgba(255,255,255,0.55)'); grad.addColorStop(1,'rgba(255,255,255,0.9)')
      g.fillStyle=grad; g.fillRect(0,0,16,128)
      const tex=new THREE.CanvasTexture(c)
      for(let i=0;i<prof.fogBillboards;i++){
        const m=new THREE.Mesh(new THREE.PlaneGeometry(64,15),
          new THREE.MeshBasicMaterial({map:tex,color:look.fog,transparent:true,
            opacity:prof.fogOpacity+i*0.035,depthWrite:false,side:THREE.DoubleSide,fog:false}))
        m.position.set((rnd()-0.5)*8,5.2,-34-i*17); m.renderOrder=5; this.scene.add(m) } }
    if(prof.splashRings>0){
      const rings=new THREE.InstancedMesh(new THREE.RingGeometry(0.09,0.14,12),
        new THREE.MeshBasicMaterial({color:0xdcecf6,transparent:true,opacity:phase70Profile(this.mission.theme,this.settings.quality).splashOpacity,depthWrite:false,side:THREE.DoubleSide}),prof.splashRings)
      const m4=new THREE.Matrix4(), e=new THREE.Euler(-Math.PI/2,0,0), qt=new THREE.Quaternion().setFromEuler(e),
        pv=new THREE.Vector3(), sc=new THREE.Vector3()
      for(let i=0;i<prof.splashRings;i++){
        pv.set((rnd()-0.5)*10,0.085,4-rnd()*70); const k=0.5+rnd()*0.8; sc.set(k,k,1)
        m4.compose(pv,qt,sc); rings.setMatrixAt(i,m4) }
      rings.instanceMatrix.needsUpdate=true; rings.renderOrder=3
      this.scene.add(rings); this.splashRings=rings }
    // warm lamp glow sprites along street (teal-orange accents)
    const c2=document.createElement('canvas'); c2.width=c2.height=64
    const g2=c2.getContext('2d')!; const rg=g2.createRadialGradient(32,32,2,32,32,31)
    rg.addColorStop(0,'rgba(255,214,150,1)'); rg.addColorStop(0.4,'rgba(255,170,90,0.45)'); rg.addColorStop(1,'rgba(255,150,70,0)')
    g2.fillStyle=rg; g2.fillRect(0,0,64,64)
    const glowTex=new THREE.CanvasTexture(c2)
    for(let i=0;i<prof.lampGlows;i++){
      const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,transparent:true,
        opacity:this.night?prof.lampGlowOpacity:0.07,depthWrite:false,blending:THREE.AdditiveBlending}))
      sp.position.set((i%2?1:-1)*8,5,-8-i*14); sp.scale.setScalar(this.night?4.2:2.2); this.scene.add(sp) }
    console.log('PHASE53_ATMOS',JSON.stringify(prof)) }
  private addDenseStreet(rnd:()=>number){
    const prof=phase52Profile(this.mission.theme,this.settings.quality)
    const paint=(c:number)=>new THREE.MeshStandardMaterial({color:c,map:this.grunge(),roughness:prof.paintRoughness,metalness:prof.paintMetalness,envMapIntensity:prof.paintEnv})
    const glass=new THREE.MeshStandardMaterial({color:0x9fc4d4,roughness:prof.glassRoughness,metalness:0.1,envMapIntensity:prof.glassEnv,transparent:true,opacity:0.72})
    const rubber=new THREE.MeshStandardMaterial({color:0x1e2022,roughness:prof.rubberRoughness,metalness:0,envMapIntensity:prof.rubberEnv})
    const truck=(x:number,z:number,ry:number,cab:number,burnt:boolean)=>{
      const g=new THREE.Group(); const pm=paint(burnt?0x3a332c:cab)
      const add=(geo:THREE.BufferGeometry,mat:THREE.Material,px:number,py:number,pz:number,rz=0)=>{
        const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.rotation.z=rz
        m.castShadow=true; m.receiveShadow=true; g.add(m); return m }
      add(new THREE.BoxGeometry(2.1,0.35,5.6),pm,0,0.75,0)               // chassis bed
      add(new THREE.BoxGeometry(2,0.85,3.2),this.mat(0x5c5340,0.92),0,1.35,-1) // cargo sides
      add(new THREE.BoxGeometry(1.9,0.9,2.7),this.mat(burnt?0x2e2a24:0x6d6a52,1),0,2.15,-1.1) // canvas
      add(new THREE.BoxGeometry(1.95,1.3,1.5),pm,0,1.45,1.7)             // cab
      add(new THREE.BoxGeometry(1.8,0.62,0.08),glass,0,1.85,2.47)         // windshield
      add(new THREE.BoxGeometry(0.06,0.55,1.1),glass,-0.99,1.85,1.7)      // side glass
      add(new THREE.BoxGeometry(0.06,0.55,1.1),glass,0.99,1.85,1.7)
      add(new THREE.BoxGeometry(1.75,0.72,1.15),pm,0,1.12,3)              // hood
      add(new THREE.BoxGeometry(1.5,0.5,0.1),this.mat(0x2c2e30,0.5),0,1.05,3.6) // grille
      for(const hx of[-0.68,0.68]){ const hl=add(new THREE.CylinderGeometry(0.14,0.14,0.1,10),
        new THREE.MeshStandardMaterial({color:0xf2e2b8,emissive:0xffd98a,emissiveIntensity:burnt?0:0.7,roughness:0.25,envMapIntensity:2}),hx,1.25,3.62)
        hl.rotation.x=Math.PI/2 }
      for(const [wx,wz] of [[-1,2.3],[1,2.3],[-1,-1.7],[1,-1.7]] as const){
        const w=add(new THREE.CylinderGeometry(0.5,0.5,0.3,16),rubber,wx,0.5,wz); w.rotation.z=Math.PI/2
        const hub=add(new THREE.CylinderGeometry(0.2,0.2,0.34,10),pm,wx,0.5,wz); hub.rotation.z=Math.PI/2 }
      g.position.set(x,0,z); g.rotation.y=ry; if(burnt) g.rotation.z=0.03
      this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(x-1.5,0,z-3),max:new THREE.Vector3(x+1.5,2.6,z+3)}) }
    if(prof.trucks>0) truck(-8.2,-16,0.12,0x55604a,false)
    if(prof.trucks>1) truck(8.4,-42,-0.18,0x6b4a34,true)
    // crate + barrel stacks along edges (cover-height dressing)
    for(let i=0;i<prof.stacks;i++){
      const side=i%2?1:-1, x=side*(6.8+rnd()*3.4), z=2-i*7.5-rnd()*3
      const n=2+Math.floor(rnd()*3)
      for(let j=0;j<n;j++) this.box(x+(rnd()-0.5)*0.5,0.32+j*0.64,z+(rnd()-0.5)*0.5,0.78,0.62,0.78,
        j%2?0x6e5b40:0x7a6547,j===0,rnd()*0.5)
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.32,0.95,12),
        paint(i%3?0x5a4a38:0x4a5a4e))
      barrel.position.set(x-side*0.95,0.48,z+0.4); barrel.castShadow=true; barrel.receiveShadow=true
      this.scene.add(barrel); this.solids.push(barrel) }
    // overhead cross wires + hanging signs (silhouette depth)
    if(prof.crossWires>0){
      const pts:number[]=[]
      for(let i=0;i<prof.crossWires;i++){
        const z=-6-i*15, y=6.4+rnd()*1.2
        for(let sgm=0;sgm<8;sgm++){ const t0=sgm/8,t1=(sgm+1)/8
          const sag=(t:number)=>Math.sin(t*Math.PI)*-1.1
          pts.push(-13+t0*26,y+sag(t0),z,-13+t1*26,y+sag(t1),z) }
        if(i<prof.signs){ const sx=(rnd()-0.5)*10
          this.box(sx,y-1.75,z,1.7,1.05,0.08,i%2?0x8a3324:0x33506b,false)
          this.box(sx,y-1.75,z+0.06,1.45,0.8,0.04,0xd8cdb4,false) } }
      const geo=new THREE.BufferGeometry()
      geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pts),3))
      this.scene.add(new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x1c1c1c,transparent:true,opacity:0.8}))) }
    // big posters on side walls (flat, merged, route clear)
    const posterCols=[0xa03a28,0x2e5a6b,0xc7b299,0x6b7a3a]
    for(let i=0;i<prof.posters;i++){
      const side=i%2?1:-1
      this.box(side*12.7,2.6,-8-i*11,0.1,3.4,2.3,posterCols[i%4],false)
      this.box(side*12.62,3.4,-8-i*11,0.06,1.1,1.8,0xe4dcc8,false) }
    // Phase58 foreground framing: broken facades close to spawn
    // so first-minute view has buildings left/right, not empty centre
    if(this.mission.theme!=='house'){
      const brickM=this.texMat('broken_brick_wall',2,3,0x64483a,1.3,0.95)
      const plasterM=this.texMat('damaged_plaster',2,3,0x776a58,1.2,0.95)
      const spots:[number,number,number,number][]=[[-10.4,-10,13,7],[10.4,-17,15,8],[-10.6,-30,12,7],[10.6,-44,16,8]]
      spots.slice(0,phase58Profile(this.settings.quality).framingFacades).forEach(([x,z,h,w],i)=>{
        this.box(x,h/2,z,5,h,w,i%2?0x8a6a54:0x7c5a44,true,0,i%2?plasterM:brickM) // Phase70 depth along z, windows on street face
        for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<3;wn++)
          this.box(x+(x<0?2.56:-2.56),1.9+f*3,z-w/2+1.4+wn*(w-2.8)/2,0.1,1.6,1.15,windowVariant(i*7+f*3+wn),false) }) }
    console.log('PHASE52_DENSE',JSON.stringify(prof)) }
  private addWetStreet(rnd:()=>number){
    const prof=phase51Profile(this.mission.theme,this.settings.quality)
    if(!prof.wetSheen) return
    const sheen=new THREE.Mesh(new THREE.PlaneGeometry(9.6,186),
      new THREE.MeshStandardMaterial({color:prof.ice?0xaec6d2:0x39434c,roughness:0.22,metalness:0.08,
        envMapIntensity:1.5,transparent:true,opacity:prof.sheenOpacity,depthWrite:false}))
    sheen.rotation.x=-Math.PI/2; sheen.position.set(0,0.05,-45); sheen.receiveShadow=true; this.scene.add(sheen)
    { const rp=reflectionPhase81(this.settings.quality) // Phase81 planar reflection (High only)
      if(rp.planar){ const mirror=new Reflector(new THREE.PlaneGeometry(7.5,60),
          { clipBias:0.003, textureWidth:rp.planarRes, textureHeight:rp.planarRes, color:0x8fa8b4 })
        mirror.rotation.x=-Math.PI/2; mirror.position.set(0,0.055,-32)
        const mm=mirror.material as THREE.ShaderMaterial; mm.transparent=true; mm.opacity=0.42
        this.scene.add(mirror) } }
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), qt=new THREE.Quaternion(), pv=new THREE.Vector3(), sc=new THREE.Vector3()
    const pud=new THREE.InstancedMesh(new THREE.CircleGeometry(1,20),
      new THREE.MeshStandardMaterial({color:prof.ice?0xcfe2ea:0x7d94a6,roughness:prof.puddleRoughness,metalness:0.12,
        envMapIntensity:prof.puddleEnv,transparent:true,opacity:phase58Profile(this.settings.quality).puddleOpacity,depthWrite:false}),prof.puddles)
    const spots:{x:number;z:number;w:number}[]=[]
    for(let i=0;i<prof.puddles;i++){
      const x=(rnd()-0.5)*8.4, z=6-rnd()*88, w=0.7+rnd()*1.2 // Phase59 smaller puddles
      spots.push({x,z,w})
      pv.set(x,0.06,z); e.set(-Math.PI/2,0,rnd()*Math.PI); qt.setFromEuler(e); sc.set(w,w*(0.45+rnd()*0.4),1)
      m4.compose(pv,qt,sc); pud.setMatrixAt(i,m4) }
    pud.instanceMatrix.needsUpdate=true; pud.renderOrder=2; this.scene.add(pud)
    // reflection streaks: gradient-alpha planes stretched toward viewer
    const c=document.createElement('canvas'); c.width=32; c.height=128
    const g=c.getContext('2d')!; const grad=g.createLinearGradient(0,0,0,128)
    grad.addColorStop(0,'rgba(255,255,255,0)'); grad.addColorStop(0.75,'rgba(255,255,255,0.85)'); grad.addColorStop(1,'rgba(255,255,255,0)')
    g.fillStyle=grad; g.fillRect(0,0,32,128)
    const side=g.createLinearGradient(0,0,32,0)
    side.addColorStop(0,'rgba(0,0,0,1)'); side.addColorStop(0.5,'rgba(0,0,0,0)'); side.addColorStop(1,'rgba(0,0,0,1)')
    g.globalCompositeOperation='destination-out'; g.fillStyle=side; g.fillRect(0,0,32,128)
    const streakTex=new THREE.CanvasTexture(c)
    for(const [color,parity] of [[0xffc98a,0],[0xbfd9e8,1]] as const){
      const list=spots.filter((_,i)=>i%2===parity); if(!list.length) continue
      const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),
        new THREE.MeshBasicMaterial({map:streakTex,color,transparent:true,opacity:prof.streakOpacity,
          blending:THREE.AdditiveBlending,depthWrite:false}),list.length)
      list.forEach((sp,i)=>{ pv.set(sp.x,0.075,sp.z+sp.w*1.1); e.set(-Math.PI/2,0,0); qt.setFromEuler(e)
        sc.set(sp.w*0.55,sp.w*3.2,1); m4.compose(pv,qt,sc); im.setMatrixAt(i,m4) })
      im.instanceMatrix.needsUpdate=true; im.renderOrder=3; this.scene.add(im) }
    // contact grounding under vehicle/prop footprints (soft shadow feel)
    const feet:[number,number,number][]=[[-9.5,-52,7],[9.5,-66,7],[-10,-30,4],[10,-24,5],[-10.5,-44,4],[10.5,-80,4],[-10.5,-18,3],[10.5,-34,3],[-8,-8,2],[8,-26,2]]
    const discs=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),
      new THREE.MeshBasicMaterial({map:this.contactShadowTex(),transparent:true,opacity:phase57Profile(this.settings.quality).contactOpacity,depthWrite:false}),Math.min(prof.contactDiscs,feet.length))
    feet.slice(0,prof.contactDiscs).forEach(([x,z,k],i)=>{
      pv.set(x,0.045,z); e.set(-Math.PI/2,0,0); qt.setFromEuler(e); const ks=k*phase70Profile(this.mission.theme,this.settings.quality).contactScale; sc.set(ks,ks*0.8,1)
      m4.compose(pv,qt,sc); discs.setMatrixAt(i,m4) })
    discs.instanceMatrix.needsUpdate=true; discs.renderOrder=1; this.scene.add(discs)
    console.log('PHASE51_WET',JSON.stringify(prof)) }
  private addGroundDepth(rnd:()=>number){
    const gp=groundProfile(this.mission.theme), gc=groundDetailCounts(this.settings.quality)
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), qt=new THREE.Quaternion(), pv=new THREE.Vector3(), sc=new THREE.Vector3()
    const inst=(geo:THREE.BufferGeometry,mat:THREE.Material,count:number,place:(i:number)=>void,shadow=false)=>{
      if(count<=0) return
      const im=new THREE.InstancedMesh(geo,mat,count)
      for(let i=0;i<count;i++){ place(i); qt.setFromEuler(e); m4.compose(pv,qt,sc); im.setMatrixAt(i,m4) }
      im.instanceMatrix.needsUpdate=true; im.receiveShadow=true; im.castShadow=shadow; this.scene.add(im) }
    const snowY=this.mission.theme==='encirclement'?0.045:0.02
    for(const patch of gp.patches){
      const n=Math.round(patch.count*gc.patchScale)
      if(patch.kind==='concrete'){ // pavement slabs with gaps, slight tilt/settling
        inst(new THREE.BoxGeometry(1.9,0.09,1.9),this.texMat('cracked_concrete_wall',1,1,0xcac0ae,1.25,0.92),n,()=>{
          const side=rnd()<0.5?-1:1
          pv.set(side*(5.6+rnd()*6.4),groundedY(0.09,0.25),8-rnd()*100)
          e.set((rnd()-0.5)*0.05,rnd()*0.35,(rnd()-0.5)*0.05); const k=0.8+rnd()*0.9; sc.set(k,1,k) },true)
      } else if(patch.kind==='snow'){ // smooth drifts, half-sunk domes
        inst(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:0xe8eef0,roughness:0.88,envMapIntensity:0.35}),n,()=>{
          pv.set((rnd()-0.5)*27,snowY,8-rnd()*100); e.set(0,rnd()*Math.PI,0)
          sc.set(1.4+rnd()*2.6,0.32+rnd()*0.4,1+rnd()*1.8) },true)
      } else if(patch.kind==='mud'){ // dark wet mud, low roughness sheen
        inst(new THREE.CircleGeometry(1,16),new THREE.MeshStandardMaterial({color:0x5d4a34,roughness:0.38,metalness:0.05,envMapIntensity:0.9}),n,()=>{
          pv.set((rnd()-0.5)*24,0.028,8-rnd()*100); e.set(-Math.PI/2,0,rnd()*Math.PI)
          sc.set(0.9+rnd()*2,0.6+rnd()*1.2,1) })
      } else if(patch.kind==='ash'){ // pale ash / scorched dust
        inst(new THREE.CircleGeometry(1,14),new THREE.MeshStandardMaterial({color:0x9a9184,roughness:1,transparent:true,opacity:0.75,depthWrite:false}),n,()=>{
          pv.set((rnd()-0.5)*24,0.032,8-rnd()*100); e.set(-Math.PI/2,0,rnd()*Math.PI)
          sc.set(1+rnd()*2.4,0.7+rnd()*1.4,1) })
      } else { // rubble patches: flattened angular chunks, settled in
        inst(new THREE.DodecahedronGeometry(0.5),this.texMat('rubble',1,1,0xb4a48c,1.35,0.97),n,()=>{
          const side=rnd()<0.5?-1:1, k=0.7+rnd()*1.5
          pv.set(side*(4.8+rnd()*7.6),groundedY(k*0.62,0.45),8-rnd()*100)
          e.set(rnd()*0.6,rnd()*Math.PI,rnd()*0.6); sc.set(k,k*0.62,k) },true)
      }
    }
    // rubble-mound silhouettes: bigger angular piles at the edges
    inst(new THREE.DodecahedronGeometry(1),this.texMat('rubble',2,1,0xa89880,1.4,0.97),gc.mounds,()=>{
      const side=rnd()<0.5?-1:1, k=0.7+rnd()*1.25
      pv.set(side*(8.4+rnd()*5.4),groundedY(k*0.85,0.5),8-rnd()*100)
      e.set(rnd()*0.5,rnd()*Math.PI,rnd()*0.5); sc.set(k,k*0.85,k*(0.8+rnd()*0.5)) },true)
    // contact shadows under the scatter band (props sit at |x|>6)
    inst(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:this.contactShadowTex(),transparent:true,opacity:phase86Profile(this.mission.theme,this.settings.quality,this.night).contactOpacity,depthWrite:false}),gc.contact,()=>{
      const side=rnd()<0.5?-1:1
      pv.set(side*(5.2+rnd()*7.4),0.04,8-rnd()*100); e.set(-Math.PI/2,0,rnd()*Math.PI)
      const k=0.7+rnd()*1.3; sc.set(k,k,1) })
    // curb strips along the street edge where there is a street
    if(['streets','pavlov','factory','house'].includes(this.mission.theme)){
      for(const side of[-1,1]){
        const curb=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.17,190),this.texMat('cracked_concrete_wall',1,26,0xb8ac98,1.2,0.92))
        curb.position.set(side*5.25,groundedY(0.17,0.15),-45); curb.receiveShadow=true; curb.castShadow=true; this.scene.add(curb) } }
  }


  // Phase43 HDRI-style environment: procedural equirect gradient
  // (sky/horizon/ground + sun blob) -> PMREM. No external HDRI
  // file, no licence risk, resolution/intensity quality-scaled.
  private setupEnvironment(look:ReturnType<typeof lookForMode>){
    const ep=hdriProfile(this.settings.quality,this.night) // Phase78 richer PMREM env
    const c=document.createElement('canvas'); c.width=ep.resolution; c.height=ep.resolution/2
    const g=c.getContext('2d')!; const hex=(n:number)=>'#'+n.toString(16).padStart(6,'0')
    const grad=g.createLinearGradient(0,0,0,c.height)
    grad.addColorStop(0,hex(look.skyTop)); grad.addColorStop(0.52,hex(look.skyHorizon))
    grad.addColorStop(0.58,hex(look.hemiGround)); grad.addColorStop(1,hex(look.hemiGround))
    g.fillStyle=grad; g.fillRect(0,0,c.width,c.height)
    if(phase56Profile(this.settings.quality).envSilhouettes){
      // Phase56 city silhouettes + warm bounce in env reflections
      let sd=4242; const sr=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647 }
      for(let x=0;x<c.width;){ const bw=8+sr()*26, bh=c.height*(0.08+sr()*0.2)
        g.fillStyle=sr()<0.5?'rgba(52,46,42,0.85)':'rgba(74,60,50,0.8)'
        g.fillRect(x,c.height*0.58-bh,bw,bh); x+=bw+2 }
      g.fillStyle='rgba(255,170,100,0.20)'; g.fillRect(0,c.height*0.58,c.width,c.height*0.1)
      if(ep.clouds) for(let i=0;i<46;i++){ const cx=sr()*c.width, cy=sr()*c.height*0.34
        g.fillStyle=`rgba(255,255,255,${0.10+sr()*0.20})`
        g.beginPath(); g.ellipse(cx,cy,18+sr()*52,4+sr()*8,0,0,7); g.fill() }
      if(ep.litWindows) for(let i=0;i<260;i++){ const wx=sr()*c.width, wy=c.height*(0.40+sr()*0.17)
        g.fillStyle=sr()<0.7?'rgba(255,196,110,0.95)':'rgba(190,220,240,0.9)'
        g.fillRect(wx,wy,2,3) } }
    const sunX=c.width*(0.5+look.sunPos[0]/160), sunY=c.height*(0.5-look.sunPos[1]/160)
    const rg=g.createRadialGradient(sunX,sunY,2,sunX,sunY,c.width*0.16)
    rg.addColorStop(0,'#ffffff'); rg.addColorStop(0.08,hex(look.sun)); rg.addColorStop(0.35,'rgba(255,240,208,0.45)'); rg.addColorStop(1,'rgba(255,240,208,0)')
    g.fillStyle=rg; g.fillRect(0,0,c.width,c.height)
    const tex=new THREE.CanvasTexture(c); tex.mapping=THREE.EquirectangularReflectionMapping; tex.colorSpace=THREE.SRGBColorSpace
    const pmrem=new THREE.PMREMGenerator(this.renderer)
    this.envRT=pmrem.fromEquirectangular(tex); this.scene.environment=this.envRT.texture
    ;this.envBaseIntensity=ep.intensity; (this.scene as unknown as {environmentIntensity:number}).environmentIntensity=ep.intensity
    tex.dispose(); pmrem.dispose() }
  // Phase43 height fog: translucent ground-haze layers (scaled,
  // depthWrite off) over linear distance fog — documented
  // approximation, not ray-marched volumetrics.
  private addHeightFog(rnd:()=>number,look:ReturnType<typeof lookForMode>){
    const fp=fogProfile(this.mission.theme,this.settings.quality,this.night)
    for(let i=0;i<fp.layers;i++){
      const m=new THREE.Mesh(new THREE.PlaneGeometry(70,26),
        new THREE.MeshBasicMaterial({color:look.fog,transparent:true,opacity:fp.opacity*phase59Profile(this.settings.quality).heightFogScale*(1-i*0.1),depthWrite:false,side:THREE.DoubleSide}))
      m.rotation.x=-Math.PI/2; m.position.set((rnd()-0.5)*14,0.5+i*(fp.height/fp.layers),-12-i*15)
      m.renderOrder=4; this.scene.add(m); this.fogLayers.push(m) } }
  // Phase43 weather: pooled rain streaks (LineSegments) + splash
  // points, mission-appropriate counts; ash reuses splash points.
  private addWeather(rnd:()=>number){
    const wp=this.weatherCache??=weatherProfile(this.mission.theme,this.settings.quality)
    const count=wp.rain||wp.ash; if(!count) return
    const pos=new Float32Array(count*6)
    for(let i=0;i<count;i++){ const x=(rnd()-0.5)*44,y=rnd()*18,z=10-rnd()*80
      pos.set([x,y,z,x+wp.wind*0.07,y-phase53Profile(this.mission.theme,this.settings.quality).rainStreakLen,z],i*6) }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
    this.rainLines=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
      color:wp.ash?0xcac2b4:0xd4e6f2,transparent:true,opacity:wp.ash?0.5:phase53Profile(this.mission.theme,this.settings.quality).rainOpacity,depthWrite:false}))
    this.rainLines.frustumCulled=false; this.scene.add(this.rainLines)
    if(wp.splashes){ const sp=new Float32Array(wp.splashes*3)
      for(let i=0;i<wp.splashes;i++) sp.set([(rnd()-0.5)*26,0.06,6-rnd()*70],i*3)
      const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(sp,3))
      this.splashPts=new THREE.Points(sg,new THREE.PointsMaterial({color:0xd6e6f0,size:0.2,transparent:true,opacity:0.65,depthWrite:false}))
      this.splashPts.frustumCulled=false; this.scene.add(this.splashPts) } }
  // Phase80 ambient particles: soft-sprite dust/ash/snow motes
  private addAmbientParticles(rnd:()=>number){
    const prof=particleProfile(this.mission.theme,this.settings.quality)
    const c=document.createElement('canvas'); c.width=c.height=32
    const g=c.getContext('2d')!, rg=g.createRadialGradient(16,16,1,16,16,15)
    rg.addColorStop(0,'rgba(255,255,255,1)'); rg.addColorStop(1,'rgba(255,255,255,0)')
    g.fillStyle=rg; g.fillRect(0,0,32,32)
    const pos=new Float32Array(prof.count*3)
    for(let i=0;i<prof.count;i++) pos.set([(rnd()-0.5)*36,0.3+rnd()*9,10-rnd()*95],i*3)
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
    const col=prof.kind==='snow'?0xffffff:prof.kind==='ash'?0xcfc4b2:0xd8c9a8
    this.ambientPts=new THREE.Points(geo,new THREE.PointsMaterial({color:col,size:prof.size,
      map:new THREE.CanvasTexture(c),transparent:true,opacity:prof.opacity,depthWrite:false,sizeAttenuation:true}))
    this.ambientPts.frustumCulled=false; this.scene.add(this.ambientPts)
    console.log('PHASE80_PARTICLES',JSON.stringify(prof)) }
  // Phase82 volumetric light shafts (additive cones, approximation)
  private addVolumetricShafts(rnd:()=>number){
    const prof=volumetricProfile(this.mission.theme,this.settings.quality,this.night)
    if(!prof.shafts) return
    const look=lookForMode(this.mission.theme,this.night)
    const c=document.createElement('canvas'); c.width=16; c.height=128
    const g=c.getContext('2d')!, grad=g.createLinearGradient(0,0,0,128)
    grad.addColorStop(0,'rgba(255,255,255,0.9)'); grad.addColorStop(1,'rgba(255,255,255,0)')
    g.fillStyle=grad; g.fillRect(0,0,16,128)
    const tex=new THREE.CanvasTexture(c)
    const geo=new THREE.ConeGeometry(3.2,26,12,1,true)
    const mat=new THREE.MeshBasicMaterial({map:tex,color:this.night?0xbfd4ee:look.sun,
      transparent:true,opacity:prof.opacity,depthWrite:false,side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending,fog:false})
    const im=new THREE.InstancedMesh(geo,mat,prof.shafts)
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), qt=new THREE.Quaternion(), pv=new THREE.Vector3(), sc=new THREE.Vector3(1,1,1)
    const tilt=Math.atan2(Math.hypot(look.sunPos[0],look.sunPos[2]),look.sunPos[1])*0.55
    for(let i=0;i<prof.shafts;i++){
      pv.set((i%2?1:-1)*(5+rnd()*5),11,-14-i*16-rnd()*6)
      e.set(tilt*(look.sunPos[2]>0?-1:1)*0.4,0,tilt*(look.sunPos[0]>0?1:-1)); qt.setFromEuler(e)
      sc.set(0.8+rnd()*0.7,1,0.8+rnd()*0.7); m4.compose(pv,qt,sc); im.setMatrixAt(i,m4) }
    im.instanceMatrix.needsUpdate=true; im.renderOrder=6; this.scene.add(im)
    console.log('PHASE82_VOLUMETRIC',JSON.stringify(prof)) }
  // Phase45: apply adaptive level at runtime (no realloc).
  private applyAdaptive(level:AdaptiveLevel){
    const ap=adaptiveProfile(this.settings.quality,level)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,ap.pixelRatioCap))
    this.fogLayers.forEach((f,i)=>f.visible=i<ap.fogLayerCap)
    if(this.rainLines){ const total=this.rainLines.geometry.getAttribute('position').count
      this.rainLines.geometry.setDrawRange(0,Math.floor(total*ap.rainScale/2)*2) }
    if(this.splashPts) this.splashPts.visible=ap.splashVisible
    ;(this.scene as unknown as {environmentIntensity:number}).environmentIntensity=this.envBaseIntensity*ap.envScale
    if(this.sunLight&&ap.shadowMap>0&&this.sunLight.shadow.mapSize.x!==ap.shadowMap){
      this.sunLight.shadow.mapSize.set(ap.shadowMap,ap.shadowMap)
      this.sunLight.shadow.map?.dispose(); this.sunLight.shadow.map=null }
    console.log('ADAPTIVE',level,ap) }
  private updateWeather(dt:number){
    if(this.rainLines){ const arr=this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute
      const wp=this.weatherCache??weatherProfile(this.mission.theme,this.settings.quality); const fall=wp.ash?2.2:13
      const drawn=Math.min(arr.count,this.rainLines.geometry.drawRange.count); for(let i=0;i<drawn;i+=2){ let y=arr.getY(i)-fall*dt; const x=arr.getX(i)+wp.wind*dt
        if(y<0){ y=17+Math.random()*2 }
        const dy=arr.getY(i+1)-arr.getY(i); arr.setY(i,y); arr.setY(i+1,y+dy); arr.setX(i,x); arr.setX(i+1,x+wp.wind*0.04) }
      arr.needsUpdate=true }
    if(this.splashRings){ const k=1+0.18*Math.sin(this.weatherT*9); this.splashRings.scale.set(k,1,k) }
    if(this.splashPts){ this.weatherT+=dt; const m=this.splashPts.material as THREE.PointsMaterial
      m.opacity=0.4+0.3*Math.abs(Math.sin(this.weatherT*7)); m.size=0.11+0.05*Math.sin(this.weatherT*9) }
    this.fogT+=dt; for(let i=0;i<this.fogLayers.length;i++) this.fogLayers[i].position.x=Math.sin(this.fogT*0.05*(i+1)+i)*3
    const drift=phase65Profile(this.mission.theme,this.settings.quality,this.night).driftSpeed
    this.fogBanks.forEach((b,i)=>{ b.position.x+=Math.sin(this.fogT*0.07+i*1.7)*drift*dt
      if(b.position.x>16) b.position.x=-16; if(b.position.x<-16) b.position.x=16 })
    if(this.ambientPts){ const arr=this.ambientPts.geometry.getAttribute('position') as THREE.BufferAttribute
      const prof=particleProfile(this.mission.theme,this.settings.quality)
      for(let i=0;i<arr.count;i++){ let x=arr.getX(i)+prof.wind*dt, y=arr.getY(i)-dt*(prof.kind==='snow'?0.55:0.16)
        if(x<-19)x=19; if(y<0.15)y=9
        arr.setX(i,x); arr.setY(i,y); arr.setZ(i,arr.getZ(i)+Math.sin(this.fogT+i)*dt*0.12) }
      arr.needsUpdate=true }
    if(this.emberPts){ const arr=this.emberPts.geometry.getAttribute('position') as THREE.BufferAttribute
      for(let i=0;i<arr.count;i++){ let y=arr.getY(i)+dt*(0.35+(i%5)*0.09)
        if(y>7) y=0.2; arr.setY(i,y); arr.setX(i,arr.getX(i)+Math.sin(this.fogT*2+i)*dt*0.25) }
      arr.needsUpdate=true } }
  // Phase 22: clouds, barrage balloons, drifting dust — all instanced /
  // single-draw, quality-scaled, no colliders, outside the play corridor.
  private addSkyDetail(rnd:()=>number,cloudCount:number){
    const q=detailCounts(this.settings.quality)
    const cloud=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,7),
      new THREE.MeshStandardMaterial({color:0xf2f5f6,emissive:0x9db2c0,emissiveIntensity:0.45,transparent:true,opacity:0.16,roughness:1,depthWrite:false}),cloudCount*3)
    const m4=new THREE.Matrix4(), qt=new THREE.Quaternion(), sc=new THREE.Vector3(), pv=new THREE.Vector3()
    let ci=0
    for(let i=0;i<cloudCount;i++){ const cx=-150+rnd()*300, cy=74+rnd()*36, cz=-90-rnd()*130
      for(let j=0;j<3;j++){ pv.set(cx+(j-1)*9+rnd()*4,cy+rnd()*2.5,cz+rnd()*5)
        sc.set(11+rnd()*9,2.2+rnd()*1.4,5+rnd()*3); m4.compose(pv,qt,sc); cloud.setMatrixAt(ci++,m4) } }
    cloud.instanceMatrix.needsUpdate=true; this.scene.add(cloud)
    for(let i=0;i<q.balloons;i++){ // barrage balloons over the city
      const g=new THREE.Group()
      const body=new THREE.Mesh(new THREE.SphereGeometry(3.2,14,10),this.mat(0x6d7268,0.85))
      body.scale.set(1,0.82,2.1); g.add(body)
      const fin=new THREE.Mesh(new THREE.BoxGeometry(0.16,2.4,1.8),this.mat(0x5d6258,0.85))
      fin.position.set(0,0.8,6); g.add(fin)
      const cable=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,46,5),this.mat(0x333333,0.6))
      cable.position.y=-24; cable.rotation.z=0.16; g.add(cable)
      g.position.set(-58+i*52+rnd()*10,56+rnd()*8,-135-rnd()*30); g.scale.setScalar(0.8); g.rotation.y=rnd()*0.8-0.4
      this.scene.add(g) }
    // drifting dust / ash motes in the air (single Points draw)
    const look=lookFor(this.mission.theme)
    const n=Math.round(look.dust*q.dustScale)
    if(n>0){ const arr=new Float32Array(n*3)
      for(let i=0;i<n;i++) arr.set([(rnd()-0.5)*56,0.3+rnd()*7,12-rnd()*105],i*3)
      const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(arr,3))
      const dust=new THREE.Points(geo,new THREE.PointsMaterial({color:0xd8cdb4,size:0.055,transparent:true,opacity:0.55,depthWrite:false}))
      dust.name='dustMotes'; this.scene.add(dust); this.dustPts=dust }
  }
  // Phase 22: instanced battlefield detail along the street edges —
  // burnt beams, planks, shell casings, telegraph poles + sagging wires.
  // Edge placement (|x|>6) keeps routes/objectives clear; no colliders.
  private addDetailScatter(rnd:()=>number){
    const q=detailCounts(this.settings.quality)
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), qt=new THREE.Quaternion(), one=new THREE.Vector3(1,1,1), pv=new THREE.Vector3()
    const scatter=(geo:THREE.BufferGeometry,mat:THREE.Material,count:number,place:(i:number)=>void)=>{
      if(count<=0) return
      const im=new THREE.InstancedMesh(geo,mat,count)
      for(let i=0;i<count;i++){ place(i); qt.setFromEuler(e); m4.compose(pv,qt,one); im.setMatrixAt(i,m4) }
      im.instanceMatrix.needsUpdate=true; im.castShadow=true; im.receiveShadow=true; this.scene.add(im) }
    const edge=()=> (rnd()<0.5?-1:1)*(6.5+rnd()*6)
    scatter(new THREE.CylinderGeometry(0.09,0.12,3.4,7),this.mat(0x3a2f24,0.95),q.beams,()=>{
      pv.set(edge(),groundedY(0.24,0.1)+rnd()*0.05,8-rnd()*100); e.set(Math.PI/2+(rnd()-0.5)*0.5,rnd()*Math.PI,(rnd()-0.5)*0.4) })
    scatter(new THREE.BoxGeometry(1.7,0.06,0.28),this.mat(0x6e5638,0.92),q.planks,()=>{
      pv.set(edge()*(0.7+rnd()*0.5),0.06+rnd()*0.12,8-rnd()*100); e.set((rnd()-0.5)*0.16,rnd()*Math.PI,(rnd()-0.5)*0.16) })
    scatter(new THREE.CylinderGeometry(0.016,0.016,0.07,5),this.mat(0xb08d3e,0.35),q.casings,()=>{
      pv.set((rnd()-0.5)*17,0.05,6-rnd()*92); e.set(Math.PI/2,0,rnd()*Math.PI) })
    // Phase23 themed detail (instanced, edge placement, no colliders)
    for(const d of themeDetail(this.mission.theme,this.settings.quality)){
      const geo=d.kind==='crate'?new THREE.BoxGeometry(0.72,0.55,0.72)
        :d.kind==='barrel'?new THREE.CylinderGeometry(0.3,0.3,0.9,10)
        :d.kind==='reed'?new THREE.CylinderGeometry(0.02,0.05,1.5,5)
        :new THREE.DodecahedronGeometry(0.32)
      scatter(geo,this.mat(d.color,0.92),d.count,()=>{
        pv.set(edge(),d.kind==='reed'?0.7:d.kind==='barrel'?0.45:0.28,8-rnd()*100)
        e.set((rnd()-0.5)*0.3,rnd()*Math.PI,(rnd()-0.5)*0.3) }) }
    // Phase24: scorch marks + contact-shadow discs ground the props
    // (single instanced draw each, quality-scaled, no colliders)
    const scorchN=this.settings.quality==='high'?70:this.settings.quality==='medium'?46:22
    scatter(new THREE.CircleGeometry(1,14),new THREE.MeshBasicMaterial({color:0x1e1a16,transparent:true,opacity:0.42,depthWrite:false}),scorchN,()=>{
      pv.set((rnd()-0.5)*22,0.035,8-rnd()*100); e.set(-Math.PI/2,0,rnd()*Math.PI) })
    if(this.mission.theme==='house') return // interior: no poles/wires
    // telegraph poles both sides + sagging wires (one LineSegments)
    const poleGeo=new THREE.CylinderGeometry(0.09,0.13,7.2,8)
    const poles=new THREE.InstancedMesh(poleGeo,this.mat(0x4a3a28,0.95),q.poles*2)
    const arms=new THREE.InstancedMesh(new THREE.BoxGeometry(1.7,0.1,0.1),this.mat(0x4a3a28,0.95),q.poles*2)
    const wirePts:number[]=[]
    let pi=0
    for(const side of[-1,1]){ let prev:THREE.Vector3|null=null
      for(let i=0;i<q.poles;i++){ const x=side*12.4, z=6-i*(96/Math.max(1,q.poles-1)), tilt=(rnd()-0.5)*0.07
        pv.set(x,3.6,z); e.set(tilt,0,tilt); qt.setFromEuler(e); m4.compose(pv,qt,one); poles.setMatrixAt(pi,m4)
        pv.set(x,6.7,z); m4.compose(pv,qt,one); arms.setMatrixAt(pi,m4); pi++
        const top=new THREE.Vector3(x,6.7,z)
        if(prev){ for(let sgm=0;sgm<6;sgm++){ const t0=sgm/6,t1=(sgm+1)/6
          const sag=(t:number)=>Math.sin(t*Math.PI)*-0.85
          wirePts.push(prev.x,prev.y+sag(t0),prev.z+(top.z-prev.z)*t0, top.x,top.y+sag(t1),prev.z+(top.z-prev.z)*t1) } }
        prev=top } }
    poles.instanceMatrix.needsUpdate=true; arms.instanceMatrix.needsUpdate=true
    poles.castShadow=true; this.scene.add(poles,arms)
    const wgeo=new THREE.BufferGeometry()
    wgeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(wirePts),3))
    this.scene.add(new THREE.LineSegments(wgeo,new THREE.LineBasicMaterial({color:0x222222,transparent:true,opacity:0.75})))
  }

  // Phase 16 draw-call optimization: hundreds of static box() meshes
  // (windows, lintels, partitions, skyline...) merged by material
  // signature and 32m z-band (bands keep frustum culling useful).
  // Colliders and raycast solids are preserved (merged mesh replaces
  // the individual boxes in solids). Visual result is identical.
  // Phase28: strip shadow casting from small/distant static decor
  // (contact-shadow discs keep grounding), cap transparent overdraw
  // depth, and add readable night searchlights (no shadow cost).
  private optimizeStaticScene(){
    this.scene.traverse(o=>{ const m=o as THREE.Mesh; if(!m.isMesh) return
      if(m.castShadow){ m.geometry.computeBoundingSphere()
        const r=m.geometry.boundingSphere?.radius??1
        const wp=new THREE.Vector3(); m.getWorldPosition(wp)
        if(!shouldCastShadow(r,Math.abs(wp.x),this.settings.quality)) m.castShadow=false }
      const mat=m.material as THREE.Material
      if(mat&&mat.transparent) mat.depthWrite=false })
    if(!this.night) return
    const n=qualityProfile(this.settings.quality).searchlights
    for(let i=0;i<n;i++){ const g=new THREE.Group(); const side=i%2?1:-1
      const base=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.7,1.2,10),this.mat(0x3a3f42,0.7))
      base.position.y=0.6; g.add(base)
      const cone=new THREE.Mesh(new THREE.ConeGeometry(4.5,42,14,1,true),
        new THREE.MeshBasicMaterial({color:0xcfe0f4,transparent:true,opacity:0.10,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}))
      cone.position.set(-side*7,17,-8); cone.rotation.z=side*0.42; cone.rotation.x=0.28; g.add(cone)
      const spot=new THREE.SpotLight(0xd8e6f8,180,90,0.32,0.65,1.4)
      spot.position.set(0,1.4,0); spot.target.position.set(-side*16,26,-24); g.add(spot,spot.target)
      g.position.set(side*11,0,-34-i*34); this.scene.add(g); this.searchlights.push(g) }
    // moon disc for night sky readability
    const moon=new THREE.Mesh(new THREE.CircleGeometry(4.6,24),
      new THREE.MeshBasicMaterial({color:0xe8eef6,fog:false,transparent:true,opacity:0.92,depthWrite:false}))
    moon.position.set(-84,112,-250); moon.lookAt(0,2,0); this.scene.add(moon)
    // Phase29: star field (one Points draw) + moon halo for night depth
    const sn=starCount(this.settings.quality), sp=new Float32Array(sn*3); let sd=987654
    const sr=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647 }
    for(let i=0;i<sn;i++){ const a=sr()*Math.PI*2, e=0.18+sr()*1.25, r=290
      sp[i*3]=Math.cos(a)*Math.cos(e)*r; sp[i*3+1]=Math.sin(e)*r; sp[i*3+2]=-45+Math.sin(a)*Math.cos(e)*r }
    const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(sp,3))
    this.scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xdfe9f6,size:1.6,sizeAttenuation:false,fog:false,transparent:true,opacity:0.85,depthWrite:false})))
    const halo=new THREE.Mesh(new THREE.CircleGeometry(10,24),
      new THREE.MeshBasicMaterial({color:0xaec6e2,fog:false,transparent:true,opacity:0.10,depthWrite:false,blending:THREE.AdditiveBlending}))
    halo.position.copy(moon.position); halo.lookAt(0,2,0); this.scene.add(halo) }
  // Phase28 reference dressing: owner-supplied factory-district
  // reference images (night searchlights, brick factory exterior
  // with broken chimney + rail yard, hall interior with trusses/
  // pipes/wagons, industrial street with trucks, bunker pipes/
  // lamps, trench dugout) matched in composition/detail with
  // ORIGINAL procedural geometry only — no image textures copied.
  // Boxes merge into static batches; route centre stays clear.
  private addReferenceDressing(rnd:()=>number){
    const theme=this.mission.theme
    const pipe=(x:number,y:number,z:number,len:number,axis:'x'|'z',r=0.16,c=0x5a4636)=>{
      const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,8),this.mat(c,0.55))
      if(axis==='z') m.rotation.x=Math.PI/2; else m.rotation.z=Math.PI/2
      m.position.set(x,y,z); this.scene.add(m); this.solids.push(m); return m }
    const truck=(x:number,z:number,ry:number,cab:number)=>{
      const g=new THREE.Group()
      const bed=new THREE.Mesh(new THREE.BoxGeometry(2,0.9,3.4),this.mat(0x5c5340)); bed.position.set(0,1.05,-0.7); g.add(bed)
      const canvas=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.95,2.6),this.mat(0x6d6a52)); canvas.position.set(0,1.95,-0.9); g.add(canvas)
      const cabM=new THREE.Mesh(new THREE.BoxGeometry(1.9,1.25,1.5),this.mat(cab)); cabM.position.set(0,1.15,1.75); g.add(cabM)
      const hood=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.7,1.1),this.mat(cab)); hood.position.set(0,0.95,2.9); g.add(hood)
      for(const [wx,wz] of [[-0.95,2.2],[0.95,2.2],[-0.95,-1.6],[0.95,-1.6]] as const){
        const w=new THREE.Mesh(new THREE.CylinderGeometry(0.46,0.46,0.24,12),this.mat(0x24262a,0.6))
        w.rotation.z=Math.PI/2; w.position.set(wx,0.46,wz); g.add(w) }
      g.position.set(x,0,z); g.rotation.y=ry; g.traverse(o=>{o.castShadow=true})
      this.scene.add(g); this.solids.push(g)
      this.colliders.push({min:new THREE.Vector3(x-1.4,0,z-2.6),max:new THREE.Vector3(x+1.4,2.2,z+2.6)}) }
    const hedgehog=(x:number,z:number)=>{ for(let i=0;i<3;i++){
      const b=this.box(x,0.55,z,2.2,0.16,0.16,0x3c3833,false); b.rotation.set(i*1.05,i*0.7,i*0.5) } }
    if(theme==='factory'||theme==='streets'){
      // overhead pipe bridge across the street (reference composition)
      pipe(0,7.4,-30,26,'x',0.3,0x4e4238); pipe(0,6.8,-30.7,26,'x',0.18,0x5a4636)
      for(const side of[-1,1]){ this.box(side*12.6,3.7,-30,0.5,7.4,0.5,0x3a3f42,false)
        const diag=this.box(side*6,7.05,-30,12,0.14,0.14,0x3a3f42,false); diag.rotation.z=side*0.06 }
      truck(-8.6,-22,0.35,0x5a5142); truck(8.8,-44,-0.2,0x6b4a34)
      hedgehog(-5.5,-18); hedgehog(5.8,-52); hedgehog(-6.2,-72)
    }
    if(theme==='factory'){
      // brick facade rhythm: pilasters + broken window grid on side blocks
      for(const side of[-1,1]) for(let i=0;i<7;i++){
        this.box(side*13.35,4.4,-16-i*10,0.35,8.8,0.7,0x6f4c3c,false)
        for(let f=0;f<3;f++) this.box(side*13.32,2.2+f*2.7,-18.5-i*10,0.12,1.7,2.2,
          (i+f)%3?windowVariant(i+f):WINDOW_BROKEN,false) }
      // rusted sliding doors + shell-hole dark opening on gate wall
      for(const dx of[-6.5,6.5]){ this.box(dx,2.1,-11.55,3.4,4.2,0.16,0x7a5238,false)
        const cross=this.box(dx,2.1,-11.45,4.4,0.18,0.1,0x5e402c,false); cross.rotation.z=0.9
        const cross2=this.box(dx,2.1,-11.45,4.4,0.18,0.1,0x5e402c,false); cross2.rotation.z=-0.9 }
      this.box(-10.5,1.9,-11.5,2.6,3.4,0.14,0x1e1c1a,false)
      // broken chimney pair behind furnace (one snapped, jagged rim)
      const broken=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.7,15,12),this.mat(0x7a4a3c))
      broken.position.set(-4.5,7.5,-90); broken.castShadow=true; this.scene.add(broken)
      for(let i=0;i<5;i++) this.box(-4.5+Math.cos(i*1.26)*1.1,15.3+(i%2)*0.7,-90+Math.sin(i*1.26)*1.1,0.7,1.3,0.7,0x6f4436,false)
      // hall interior: wall pipes + hanging cage lamps (emissive)
      for(const side of[-1,1]){ pipe(side*11.7,5.9,-46,23,'z',0.2); pipe(side*11.7,5.35,-46,23,'z',0.13,0x6a5138) }
      for(let i=0;i<4;i++){ const z=-39-i*5
        this.box(0,6.9,z,0.08,1.1,0.08,0x2e2c2a,false)
        const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.21,10,8),
          new THREE.MeshStandardMaterial({color:0xffd9a0,emissive:0xffb45e,emissiveIntensity:this.night?2.4:0.9}))
        lamp.position.set(0,6.25,z); this.scene.add(lamp) }
      // mine carts on the siding + boxcar silhouette
      for(const [x,z] of [[8.6,-60],[8.8,-74]] as const){
        this.box(x,0.75,z,1.5,0.85,2.1,0x4e4238); this.box(x,1.28,z,1.3,0.25,1.9,0x2e2a28,false) }
      this.box(-7.5,2.1,-76,3.1,3.4,8.5,0x5e4a38); this.box(-7.5,4.05,-76,3.3,0.35,8.8,0x453a30,false)
      this.box(-5.9,2.2,-76,0.14,2.2,2.4,0x241f1c,false) // boxcar doorway
    }
    if(theme==='house'||theme==='final'){
      // bunker corridor dressing: ceiling pipes + cage lamps + crates
      for(const side of[-1,1]){ pipe(side*5.6,3.15,-30,34,'z',0.17); pipe(side*5.6,2.75,-30,34,'z',0.11,0x6a5138) }
      for(let i=0;i<4;i++){ const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.17,10,8),
          new THREE.MeshStandardMaterial({color:0xffd9a0,emissive:0xffb45e,emissiveIntensity:this.night?2.2:0.8}))
        lamp.position.set(i%2?5.2:-5.2,2.55,-18-i*11); this.scene.add(lamp) }
      this.box(7.6,0.65,-26,1.5,1.3,1.1,0x55604e); this.box(7.6,1.75,-26,1.3,0.9,1,0x4c5844,false)
      this.box(-7.8,1.5,-58,0.18,3,2.2,0x7a2a24,false) // red banner/flag cloth
    }
    if(theme==='encirclement'||theme==='final'||theme==='river'){
      // trench dugout + Maxim-style gun silhouette on log parapet
      for(const [x,z] of [[-8,-40],[8,-64]] as const){
        for(let i=0;i<5;i++) this.box(x,0.35+i*0.34,z,4.6,0.3,0.42,0x5c4a34,false)
        this.box(x,2.15,z-1.2,4.8,0.3,3,0x4e3d2c,false) // dugout roof logs
        const shield=this.box(x,1.25,z+0.9,1.15,0.95,0.12,0x3f4a42,false); shield.rotation.x=-0.12
        pipe(x,1.45,z+1.7,1.5,'z',0.07,0x2c2e30) // barrel
        for(const wx of[-0.55,0.55]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.12,12),this.mat(0x3a342c))
          w.rotation.z=Math.PI/2; w.position.set(x+wx,0.36,z+1.05); this.scene.add(w) } }
    }
    void rnd
  }

  // Phase29 reference dressing + night glow: instanced kinds from the
  // owner reference images (rail sleepers, pipe stacks, wire coils,
  // sandbags, signboards, bollards, fence posts, haystacks, banner
  // poles), warm window/lamp glow planes and wet puddle sheen discs.
  // One InstancedMesh per kind (1 draw call), edge placement |x|>6
  // so routes/objectives stay clear, no colliders, original geometry.
  private addPhase29Dressing(rnd:()=>number){
    const items=dressingProfile(this.mission.theme,this.settings.quality)
    const glow=glowOpacity(this.night)
    const geoFor=(kind:DressKind):THREE.BufferGeometry=>{
      switch(kind){
        case 'bollard': return new THREE.CylinderGeometry(0.16,0.2,0.75,8)
        case 'ropecoil': case 'wirecoil': return new THREE.TorusGeometry(0.42,0.09,6,14)
        case 'signboard': return new THREE.BoxGeometry(1.5,0.9,0.08)
        case 'sandbag': return new THREE.SphereGeometry(0.42,8,6)
        case 'sleeper': return new THREE.BoxGeometry(2.2,0.12,0.34)
        case 'pipestack': return new THREE.CylinderGeometry(0.17,0.17,3.4,8)
        case 'fencepost': return new THREE.CylinderGeometry(0.06,0.08,1.5,6)
        case 'haystack': return new THREE.ConeGeometry(1.15,1.9,9)
        case 'bannerpole': return new THREE.CylinderGeometry(0.05,0.07,4.6,6)
        case 'lampglow': return new THREE.SphereGeometry(0.19,10,8)
        case 'windowglow': return new THREE.PlaneGeometry(0.68,1.0)
        case 'puddle': return new THREE.CircleGeometry(1,16)
        case 'smokepuff': return new THREE.SphereGeometry(1,10,8)
      } }
    const matFor=(kind:DressKind):THREE.Material=>{
      switch(kind){
        case 'lampglow': return new THREE.MeshBasicMaterial({color:0xffc98a,transparent:true,opacity:glow})
        case 'windowglow': return new THREE.MeshBasicMaterial({color:this.night?0xffb45e:0x8fa8b8,transparent:true,opacity:glow,side:THREE.DoubleSide})
        case 'puddle': { const rp=reflectionProfile(this.settings.quality); return new THREE.MeshStandardMaterial({color:this.mission.theme==='encirclement'?0xcfe2ea:0x46525c,roughness:pbrProfile('wet').roughness,metalness:0.05,envMapIntensity:rp.puddleEnv,transparent:true,opacity:rp.puddleOpacity}) }
        case 'smokepuff': return new THREE.MeshBasicMaterial({color:0x3c4046,transparent:true,opacity:0.07,depthWrite:false})
        case 'sandbag': return this.mat(0x8a7a58)
        case 'haystack': return this.mat(0xa8905c)
        case 'signboard': return this.mat(0x7a4a34)
        case 'ropecoil': return this.mat(0x8a7a5c)
        case 'wirecoil': case 'pipestack': case 'bollard': return this.mat(0x4a4d4a,0.55)
        default: return this.mat(0x5c4a34)
      } }
    const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), pv=new THREE.Vector3(), sc=new THREE.Vector3()
    for(const item of items){
      const inst=new THREE.InstancedMesh(geoFor(item.kind),matFor(item.kind),item.count)
      for(let i=0;i<item.count;i++){
        const side=rnd()<0.5?-1:1
        let x=side*(6.8+rnd()*5.6), y=0.3, z=-6-rnd()*88, ry=rnd()*Math.PI*2, s=0.8+rnd()*0.55
        if(item.kind==='windowglow'){ x=side*(13.15+rnd()*0.35); y=1.8+rnd()*6.4; ry=side>0?-Math.PI/2:Math.PI/2 }
        else if(item.kind==='lampglow'){ x=side*(6.2+rnd()*3.4); y=2.6+rnd()*1.6 }
        else if(item.kind==='puddle'){ x=(rnd()-0.5)*17; y=0.035; }
        else if(item.kind==='smokepuff'){ x=side*(10+rnd()*22); y=13+rnd()*16; z=-70-rnd()*45; s=2.4+rnd()*3.2 }
        else if(item.kind==='sleeper'){ x=side*(7.6+rnd()*1.2); y=0.07; ry=(rnd()-0.5)*0.16; z=-14-i*(76/Math.max(1,item.count)) }
        else if(item.kind==='sandbag'){ y=0.22+(i%3)*0.3; x=side*(6.4+rnd()*4.6) }
        else if(item.kind==='bannerpole'){ y=2.3 }
        else if(item.kind==='haystack'){ y=0.9; x=side*(8.5+rnd()*5) }
        else if(item.kind==='pipestack'){ y=0.2+(i%3)*0.34; ry=Math.PI/2+(rnd()-0.5)*0.2 }
        else if(item.kind==='signboard'){ y=1.9 }
        else if(item.kind==='fencepost'){ y=0.72; x=side*(9.5+rnd()*2.5) }
        e.set(item.kind==='puddle'?-Math.PI/2:item.kind==='ropecoil'||item.kind==='wirecoil'?Math.PI/2:0,ry,0)
        q.setFromEuler(e); pv.set(x,y,z)
        sc.set(s,item.kind==='sandbag'?s*0.55:s,s)
        m4.compose(pv,q,sc); inst.setMatrixAt(i,m4) }
      inst.instanceMatrix.needsUpdate=true
      inst.castShadow=item.kind==='sandbag'||item.kind==='haystack'||item.kind==='bollard'
      inst.receiveShadow=true; this.scene.add(inst) }
  }

  // Phase31 maximum detail at three distances, all instanced
  // (+4 draw calls): foreground brick/ice shards, twisted rebar
  // and broken slabs at the corridor edge (|x| 5.5..11.5, route
  // stays clear), background smoke columns over the skyline.
  private addForegroundDetail(rnd:()=>number){
    const theme=this.mission.theme, fc=foregroundCounts(this.settings.quality)
    const m4=new THREE.Matrix4(), e=new THREE.Euler(), q=new THREE.Quaternion(),
      pv=new THREE.Vector3(), sc=new THREE.Vector3()
    const inst=(geo:THREE.BufferGeometry,mat:THREE.Material,count:number,
      place:(i:number)=>void)=>{
      const im=new THREE.InstancedMesh(geo,mat,count)
      for(let i=0;i<count;i++){ place(i); q.setFromEuler(e); m4.compose(pv,q,sc); im.setMatrixAt(i,m4) }
      im.instanceMatrix.needsUpdate=true; im.receiveShadow=true; this.scene.add(im) }
    const edgeX=()=>(rnd()<0.5?-1:1)*(5.5+rnd()*6)
    // brick / ice / ash shards (tetrahedra, theme palette)
    inst(new THREE.TetrahedronGeometry(0.22),this.mat(shardColor(theme),0.96),fc.shards,()=>{
      const k=0.5+rnd()*1.6; pv.set(edgeX(),0.08*k,8-rnd()*98)
      e.set(rnd()*3,rnd()*3,rnd()*3); sc.set(k,k*0.7,k) })
    // twisted rebar rods leaning out of rubble (dark steel)
    inst(new THREE.CylinderGeometry(0.02,0.02,1.5,5),this.mat(0x3a3230,0.5),fc.rebar,()=>{
      pv.set(edgeX(),0.55,8-rnd()*98)
      e.set((rnd()-0.5)*1.1,rnd()*3,(rnd()-0.5)*1.1); const k=0.6+rnd()*0.9; sc.set(1,k,1) })
    // broken concrete slabs, tilted and half-sunk (never floating)
    inst(new THREE.BoxGeometry(1.5,0.16,1.05),this.mat(theme==='encirclement'?0xb9c2c2:0x8d8478,0.95),fc.slabs,()=>{
      const k=0.7+rnd()*1.1; pv.set(edgeX(),0.05,8-rnd()*98)
      e.set((rnd()-0.5)*0.34,rnd()*3,(rnd()-0.5)*0.34); sc.set(k,1,k) })
    // background smoke columns (transparent, depth-write off)
    const smokeMat=new THREE.MeshBasicMaterial({color:this.night?0x1c242e:0x4a4642,
      transparent:true,opacity:smokeOpacity(theme,this.night),depthWrite:false})
    inst(new THREE.CylinderGeometry(2.2,4.6,38,9,1,true),smokeMat,fc.smoke,(i)=>{
      pv.set(-95+i*(190/Math.max(1,fc.smoke-1))+(rnd()-0.5)*8,19,-112-rnd()*22)
      e.set(0,0,(rnd()-0.5)*0.06); const k=0.8+rnd()*0.7; sc.set(k,0.85+rnd()*0.5,k) })
  }
  // Phase33 final detail: shell-crater rims + scorch centres, two
  // instanced draws total, corridor centre kept clear for routes.
  private addCraterDetail(rnd:()=>number){
    const cp=craterProfile(this.mission.theme,this.settings.quality)
    const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(),
      pv=new THREE.Vector3(), sc=new THREE.Vector3()
    const spots:{x:number;z:number;k:number}[]=[]
    for(let i=0;i<cp.count;i++) spots.push({x:(rnd()<0.5?-1:1)*(4.5+rnd()*8),z:6-rnd()*96,k:0.8+rnd()*1.5})
    const rim=new THREE.InstancedMesh(new THREE.TorusGeometry(1.15,0.34,7,16),this.mat(cp.rim,0.97),cp.count)
    spots.forEach((s,i)=>{ pv.set(s.x,0.02,s.z); e.set(-Math.PI/2,0,rnd()*3); q.setFromEuler(e)
      sc.set(s.k,s.k,0.42); m4.compose(pv,q,sc); rim.setMatrixAt(i,m4) })
    rim.instanceMatrix.needsUpdate=true; rim.receiveShadow=true; this.scene.add(rim)
    const scorch=new THREE.InstancedMesh(new THREE.CircleGeometry(1.05,14),
      new THREE.MeshBasicMaterial({color:cp.scorch,transparent:true,opacity:0.55,depthWrite:false}),cp.count)
    spots.forEach((s,i)=>{ pv.set(s.x,0.045,s.z); e.set(-Math.PI/2,0,0); q.setFromEuler(e)
      sc.set(s.k,s.k,1); m4.compose(pv,q,sc); scorch.setMatrixAt(i,m4) })
    scorch.instanceMatrix.needsUpdate=true; this.scene.add(scorch) }
  // Phase32: merge ALL static world meshes (boxes, pipes, barrels,
  // cones, truck/wreck parts, landmark primitives), not only box().
  // Runs right after buildWorld, before squad/enemies/interactables/
  // viewmodel exist, so nothing animated can be captured. Colliders
  // are data (unchanged); merged batches replace members in solids.
  private mergeStats={ok:true,meshesBefore:0,meshesAfter:0,meshReduction:0,triangleDelta:0}

  // Phase39 big visual pass: dense eye-level ruin layer. Broken
  // facade walls with real window holes close to the street,
  // sandbag lines, big rubble mounds, leaning burnt beams, hanging
  // banners/posters in the mission accent colour, sagging wires
  // across the street. All standard-material boxes/primitives built
  // before mergeStaticScene, so they batch into few draw calls.
  // Edges only (|x|>=6.2): route centre and objectives stay clear.
  private addBigVisualPass(rnd:()=>number){
    const prof=bigVisualProfile(this.mission.theme,this.settings.quality)
    const brick=this.texMat('broken_brick_wall',2,2,prof.wallTint)
    const plaster=this.texMat('damaged_plaster',2,2,prof.wallTint)
    const rubble=this.texMat('rubble',2,1,prof.moundTint,1.35,0.97)
    const sand=this.mat(prof.sandTint,1), sand2=this.mat(prof.sandTint,1)
    const capM=this.mat(prof.capTint,1)
    const beamM=this.mat(0x3a3128,1), accentM=this.mat(prof.accent,0.9)
    const darkM=this.mat(0x22282e,0.6)
    const put=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,
      rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>{
      const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.set(rx,ry,rz)
      m.scale.set(sx,sy,sz); m.castShadow=true; m.receiveShadow=true
      this.scene.add(m); this.solids.push(m); return m }
    // broken facades with window holes, both sides, eye-level close
    for(let i=0;i<prof.facades;i++){
      const side=i%2?1:-1, z=-6-Math.floor(i/2)*13-rnd()*5, x=side*(10.7+rnd()*1.2)
      const h=(4.2+rnd()*3.2)*prof.heightMul, w=7+rnd()*3, mat=i%3?brick:plaster, th=0.45
      // wall segments around two window holes (sill, lintel, pillars)
      put(new THREE.BoxGeometry(th,1.1,w),mat,x,0.55,z)                    // sill band
      put(new THREE.BoxGeometry(th,Math.max(0.5,h-3.1),w),mat,x,Math.max(3.35,(h+3.1)/2),z) // lintel band
      for(const f of[-0.5,-0.12,0.26,0.5])
        put(new THREE.BoxGeometry(th,2.0,w*0.16),mat,x,2.1,z+f*w)          // pillars
      put(new THREE.BoxGeometry(th*0.8,1.9,w*0.2),darkM,x-side*0.1,2.1,z-w*0.31) // dark room
      // jagged broken top + leaning slab
      put(new THREE.BoxGeometry(th,0.9,w*0.4),mat,x,h+0.3,z-w*0.22,0,0,side*0.06)
      put(new THREE.BoxGeometry(0.3,3.4,2.2),plaster,x-side*1.5,1.4,z+w*0.3,0.5,0.3,side*0.35)
      // poster / banner in accent colour on the street face
      if(i<prof.banners)
        put(new THREE.BoxGeometry(0.08,prof.bannerH,1.5),accentM,x-side*(th/2+0.06),0.6+prof.bannerH/2,z+w*0.18,0,0,side*0.03)
    }
    // sandbag lines: stacked rounded rows at street edges
    for(let i=0;i<prof.sandbagLines;i++){
      const side=i%2?1:-1, x=side*(6.4+rnd()*1.6), z=-10-i*8.5-rnd()*4, len=5+Math.floor(rnd()*3)
      for(let row=0;row<3;row++) for(let k=0;k<len-row;k++)
        put(new THREE.SphereGeometry(0.27,9,7),(k+row)%2?sand:sand2,
          x+(rnd()-0.5)*0.15,0.2+row*0.34,z+(k-(len-row)/2)*0.52,0,rnd()*0.6,0,1,0.72,1.35)
      put(new THREE.BoxGeometry(0.75,0.1,len*0.52),capM,x,1.06,z) // snow/ash cap
    }
    // big rubble mounds + broken chunks spilling toward the street
    for(let i=0;i<prof.mounds;i++){
      const side=i%2?1:-1, x=side*(8.2+rnd()*2.6), z=-4-i*5.6-rnd()*4
      const mh=1.5+rnd()*1.2
      put(new THREE.ConeGeometry(1.7+rnd()*1.1,mh,9),rubble,x,mh/2-0.1,z,0,rnd()*3,0)
      put(new THREE.ConeGeometry(0.55,0.4,9),capM,x,mh-0.05,z,0,rnd()*3,0) // cap
      for(let k=0;k<4;k++)
        put(new THREE.DodecahedronGeometry(0.34+rnd()*0.4),rubble,
          x-side*(1.2+rnd()*1.8),0.3,z+(rnd()-0.5)*3.4,rnd(),rnd()*3,rnd())
    }
    // leaning burnt beams / poles
    for(let i=0;i<prof.beams;i++){
      const side=i%2?1:-1, x=side*(7+rnd()*3.4), z=-6-i*5-rnd()*4
      put(new THREE.CylinderGeometry(0.09,0.13,5.4+rnd()*2,7),beamM,x,2.1,z,
        (rnd()-0.5)*0.7,0,side*(0.35+rnd()*0.4))
    }
    // Phase40 backdrop row: taller second rank of ruined blocks
    // behind the eye-level facades, so every mission street has
    // depth (not one wall then empty sky). Darker tint = distance.
    const backM=this.texMat('broken_brick_wall',3,3,prof.wallTint)
    for(let i=0;i<prof.backdrop;i++){
      const side=i%2?1:-1, z=-8-Math.floor(i/2)*14-rnd()*6, x=side*(17.5+rnd()*2.5)
      const h=(7+rnd()*4.5)*prof.heightMul, w=9+rnd()*4, th=0.6
      put(new THREE.BoxGeometry(th,1.4,w),backM,x,0.7,z)
      put(new THREE.BoxGeometry(th,Math.max(0.6,h-3.8),w),backM,x,(h+3.8)/2,z)
      for(const f of[-0.5,-0.18,0.14,0.5])
        put(new THREE.BoxGeometry(th,2.4,w*0.14),backM,x,2.6,z+f*w)
      put(new THREE.BoxGeometry(th,1.1,w*0.45),backM,x,h+0.35,z-w*0.2,0,0,side*0.05)
      if(i%3===0) put(new THREE.BoxGeometry(0.1,prof.bannerH*1.2,1.8),accentM,
        x-side*(th/2+0.07),1+prof.bannerH*0.6,z+w*0.22,0,0,side*0.02)
    }
    // sagging wires across the street between facade tops
    for(let i=0;i<prof.wires;i++){
      const z=-14-i*11-rnd()*5, y=6.4+rnd()*1.6
      for(let k=0;k<7;k++){ const t0=k/7, t1=(k+1)/7
        const x0=-11.6+t0*23.2, x1=-11.6+t1*23.2
        const y0=y-Math.sin(t0*Math.PI)*1.5, y1=y-Math.sin(t1*Math.PI)*1.5
        const len=Math.hypot(x1-x0,y1-y0)
        put(new THREE.CylinderGeometry(0.022,0.022,len,5),darkM,(x0+x1)/2,(y0+y1)/2,z,
          0,0,Math.PI/2+Math.atan2(y1-y0,x1-x0)) }
    }
  }
  private mergeStaticScene(){
    this.scene.updateMatrixWorld(true)
    const triOf=(g:THREE.BufferGeometry)=>g.index?g.index.count/3:(g.getAttribute('position')?.count??0)/3
    let meshesBefore=0,trisBefore=0
    this.scene.traverse(o=>{ const m=o as THREE.Mesh; if(m.isMesh){ meshesBefore++; trisBefore+=triOf(m.geometry) } })
    const band=qualityProfile(this.settings.quality).mergeBand
    const groups=new Map<string,{mat:THREE.Material;geos:THREE.BufferGeometry[];
      meshes:THREE.Mesh[];cast:{castShadow:boolean;radius:number}[];receive:boolean;inSolids:boolean}>()
    const solidsSet=new Set(this.solids)
    const candidates:THREE.Mesh[]=[]
    this.scene.traverse(o=>{ const m=o as THREE.Mesh; if(!m.isMesh) return
      const mat=m.material as THREE.MeshStandardMaterial
      if(Array.isArray(m.material)) return
      if(!shouldMergeStatic({materialKind:mat.type,transparent:!!mat.transparent,
        instanced:!!(m as THREE.InstancedMesh).isInstancedMesh,
        hasPosition:!!m.geometry.getAttribute('position'),
        hasNormal:!!m.geometry.getAttribute('normal'),
        hasUv:!!m.geometry.getAttribute('uv'),
        morphTargets:m.geometry.morphAttributes.position?.length??0})) return
      candidates.push(m) })
    for(const m of candidates){
      const mat=m.material as THREE.MeshStandardMaterial
      const sig=staticMaterialSig({texUuid:mat.map&&mat.map!==this.grungeTex?mat.uuid:null,
        color:mat.color.getHex(),roughness:mat.roughness,metalness:mat.metalness,
        emissive:mat.emissive.getHex(),emissiveIntensity:mat.emissiveIntensity,side:mat.side})
      const wp=new THREE.Vector3(); m.getWorldPosition(wp)
      const key=staticMergeKey(sig,wp.y,wp.z,band,!!m.geometry.index)
      let g=groups.get(key)
      if(!g){ g={mat,geos:[],meshes:[],cast:[],receive:false,inSolids:false}; groups.set(key,g) }
      const geo=m.geometry.clone().applyMatrix4(m.matrixWorld); geo.clearGroups()
      g.geos.push(geo); g.meshes.push(m)
      m.geometry.computeBoundingSphere()
      g.cast.push({castShadow:m.castShadow,radius:m.geometry.boundingSphere?.radius??1})
      g.receive=g.receive||m.receiveShadow; g.inSolids=g.inSolids||solidsSet.has(m) }
    const removed=new Set<THREE.Object3D>()
    for(const g of groups.values()){
      if(g.meshes.length<2) continue
      const merged=mergeGeometries(g.geos,false); if(!merged) continue
      merged.computeBoundingSphere()
      const mesh=new THREE.Mesh(merged,g.mat); mesh.name='static-merged'
      mesh.castShadow=batchCastShadow(g.cast,this.settings.quality)
      mesh.receiveShadow=g.receive; mesh.matrixAutoUpdate=false; mesh.updateMatrix()
      this.scene.add(mesh); if(g.inSolids) this.solids.push(mesh)
      for(const m of g.meshes){ m.parent?.remove(m); m.geometry.dispose(); removed.add(m) } }
    if(removed.size) this.solids=this.solids.filter(o=>!removed.has(o))
    this.staticBoxes=[]
    let meshesAfter=0,trisAfter=0
    this.scene.traverse(o=>{ const m=o as THREE.Mesh; if(m.isMesh){ meshesAfter++; trisAfter+=triOf(m.geometry) } })
    // instanced meshes count once in both traversals, so triangle
    // totals stay comparable; any delta means a lost/duplicated batch
    this.mergeStats=mergeValidation({meshes:meshesBefore,triangles:trisBefore},{meshes:meshesAfter,triangles:trisAfter})
    console.log('STATIC_MERGE',JSON.stringify(this.mergeStats)) }
  // Merge a loaded model's meshes by material (placed props + soldier
  // clones): one draw call per material instead of per sub-mesh.
  private mergeModelMeshes(root:THREE.Object3D){
    root.updateMatrixWorld(true)
    const inv=new THREE.Matrix4().copy(root.matrixWorld).invert()
    const meshes:THREE.Mesh[]=[]
    root.traverse(o=>{ const m=o as THREE.Mesh
      if(m.isMesh&&!(m as THREE.SkinnedMesh).isSkinnedMesh&&!Array.isArray(m.material)) meshes.push(m) })
    if(meshes.length<2) return
    const groups=new Map<string,{mat:THREE.Material;geos:THREE.BufferGeometry[];meshes:THREE.Mesh[]}>()
    for(const m of meshes){
      const attrs=Object.keys(m.geometry.attributes).sort().join(',')
      const key=`${(m.material as THREE.Material).uuid}|${attrs}|${m.geometry.index?'i':'n'}`
      let g=groups.get(key); if(!g){ g={mat:m.material as THREE.Material,geos:[],meshes:[]}; groups.set(key,g) }
      const local=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld)
      g.geos.push(m.geometry.clone().applyMatrix4(local)); g.meshes.push(m) }
    for(const g of groups.values()){
      if(g.meshes.length<2) continue
      const merged=mergeGeometries(g.geos,false); if(!merged) continue
      const mesh=new THREE.Mesh(merged,g.mat); mesh.castShadow=true; mesh.receiveShadow=true; root.add(mesh)
      for(const m of g.meshes){ m.removeFromParent(); m.geometry.dispose() } } }


  private addPickups(list:readonly {kind:string;x:number;z:number;amount:number;y?:number}[]){
    for(const pk of list){
      const g=new THREE.Group()
      const crate=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.5,0.6),this.mat(pk.kind==='mosin'?0x6e5b40:0x55604e))
      crate.position.y=0.28; crate.castShadow=true; g.add(crate)
      const band=new THREE.Mesh(new THREE.BoxGeometry(0.88,0.1,0.63),new THREE.MeshBasicMaterial({color:0xffd34d}))
      band.position.y=0.55; g.add(band); g.position.set(pk.x,pk.y??0,pk.z); this.scene.add(g)
      this.pickups.push({mesh:g,kind:pk.kind,amount:pk.amount,taken:false,baseY:pk.y??0}) } }



  // ---------- Phase 12: Mission 04 Factory District (INSPIRED layout,
  // owner-uploaded assets placed in loadAssets) ----------
  // Phase87 Mission 8 airfield: runway strip down -Z, hangars + fuel
  // drums at the edges, windsock, threshold markings, landing ring.
  // Decorated city dressing from buildWorld stays around it (Phase86).
  private buildAirfield(rnd:()=>number){
    const rw=MISSION08.runway
    this.box(rw.x,0.03,(rw.zFrom+rw.zTo)/2,rw.width,0.06,rw.zFrom-rw.zTo,0x3f3d38,false,0,this.texMat('road_damaged',2,40,0x8a8578,1.2,0.92))
    for(let z=rw.zFrom-4;z>rw.zTo+4;z-=8) this.box(0,0.08,z,0.45,0.03,3.4,0xd8d2c0,false) // centreline
    for(const sx of[-1,1]) for(let z=rw.zFrom-2;z>rw.zTo;z-=10)
      this.box(sx*(rw.width/2-0.3),0.08,z,0.35,0.03,2.2,0xc9a44a,false) // edge markers
    for(const [hx,hz] of [[-11,-26],[11,-44],[-11,-66]] as const){ // hangars
      this.box(hx,2.6,hz,7,5.2,12,0x5c5a4c,true,0,this.texMat('cracked_concrete_wall',2,2,0xa89c8c))
      const roof=new THREE.Mesh(new THREE.CylinderGeometry(3.9,3.9,12,12,1,false,0,Math.PI),this.mat(0x4a4c42,0.7))
      roof.rotation.z=Math.PI/2; roof.rotation.y=Math.PI/2; roof.position.set(hx,5.2,hz); roof.castShadow=true; this.scene.add(roof)
      this.box(hx+(hx<0?3.55:-3.55),2.1,hz,0.15,4.2,8.5,0x2c2e28,false) } // hangar mouth
    for(let i=0;i<10;i++){ const x=(rnd()<0.5?-1:1)*rand(6.5,10), z=-8-rnd()*72
      const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,1.05,10),this.mat(i%2?0x55604e:0x6e5a3a,0.6))
      drum.position.set(x,0.53,z); drum.castShadow=true; this.scene.add(drum); this.solids.push(drum) }
    // windsock pole by the threshold
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.07,6.4,8),this.mat(0x8a8d90,0.5))
    pole.position.set(6.2,3.2,10); this.scene.add(pole)
    const sock=new THREE.Mesh(new THREE.ConeGeometry(0.42,2.2,10),this.mat(0xd47a2e,0.8))
    sock.rotation.z=Math.PI/2.25; sock.position.set(7.2,6.1,10); sock.name='windsock'; this.scene.add(sock)
    this.addPickups(MISSION08.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,6,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,6,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,6,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,6,16)})
  }
  private buildFactory(rnd:()=>number){
    const q=MISSION04.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const bounce=new THREE.DirectionalLight(0xffd9b0,0.5); bounce.position.set(-26,22,-70); this.scene.add(bounce)
    const brickTex=this.texMat('factory_brick',4,3,0xb8a294), concTex=this.texMat('cracked_concrete_wall',3,2,0xbfb4a2)
    // factory gate wall z=-12 with central breach, gate posts + sign
    this.box(-8,3,-12,10,6,0.7,0x7c5040,true,0,brickTex)
    this.box(8,3,-12,10,6,0.7,0x7c5040,true,0,brickTex)
    this.box(0,5.2,-12,6,1.6,0.7,0x6f4c3c,true,0,brickTex) // lintel over gate gap
    for(const gx of[-3.2,3.2]){ this.box(gx,2.6,-12,0.9,5.2,0.9,0x8d867c,true,0,concTex)
      this.box(gx,5.5,-12,1.3,0.5,1.3,0x6d6a63,false) }
    this.box(0,4.1,-11.55,4.6,0.9,0.1,0x9a3324,false) // red factory sign board (original)
    // yard: crates, machinery blocks, sandbag cover (tanks/pillbox = uploaded models)
    for(const [x,z] of [[-6,-20],[6,-26],[-5,-30]] as const){ this.box(x,0.6,z,1.4,1.2,1.4,0x6e5b40); this.box(x,1.7,z,1.15,1,1.15,0x77644a,false) }
    for(const [x,z,w] of [[0,-24,7],[-6,-34,6],[6,-40,6]] as const){ this.box(x,0.5,z,w,1,1.1,0x8a7a58); this.box(x,1.15,z,w*0.82,0.32,0.9,0x7d6e50,false) }
    // production hall: side walls x=+-12 z-34..-58, pillars, trusses, broken roof
    for(const side of[-1,1]){ this.box(side*12.3,4,-46,0.6,8,24,0x7c5040,true,0,brickTex)
      for(let i=0;i<5;i++) this.box(side*11.6,3.5,-36-i*5,0.8,7,0.8,0x8d867c,true,0,concTex) // pillars
      for(let i=0;i<4;i++) this.box(side*11.94,5.6,-38-i*5.5,0.1,1.8,2.6,WINDOW_GLASS,false) } // high windows
    this.box(0,6.8,-34,25.2,2.4,0.6,0x6f4c3c,true,0,brickTex) // hall front gable above entry
    this.box(-8.5,2.8,-34,7,5.6,0.6,0x7c5040,true,0,brickTex)
    this.box(8.5,2.8,-34,7,5.6,0.6,0x7c5040,true,0,brickTex) // entry gap x-5..5
    for(let i=0;i<5;i++){ const z=-37-i*4.8 // roof trusses + partial slabs (breached roof)
      this.box(0,7.6,z,24,0.28,0.28,0x3a3f42,false)
      const d1=this.box(-6,7.1,z,12.6,0.16,0.16,0x3a3f42,false); d1.rotation.z=0.09
      const d2=this.box(6,7.1,z,12.6,0.16,0.16,0x3a3f42,false); d2.rotation.z=-0.09
      if(i%2===0) this.box(-6,7.95,z-1.2,11,0.16,2.6,0x4a4238,false) }
    // gantry crane beam + hook block
    this.box(0,6.4,-48,22,0.5,0.6,0x8a6a2c,false); this.box(2,5.4,-48,0.14,1.8,0.14,0x333333,false)
    this.box(2,4.3,-48,1.1,0.7,1.1,0x5a5e52) // hanging load (cover height)
    // machinery rows: lathes/presses (boxes + cylinders), conveyor
    for(const [x,z] of [[-8,-40],[8,-42],[-8,-50],[8,-52],[-4,-56]] as const){
      this.box(x,0.9,z,3.2,1.8,1.7,0x4e5a55,true,0,concTex)
      const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,1.6,12),this.mat(0x6a7076,0.45))
      drum.rotation.z=Math.PI/2; drum.position.set(x,2.15,z); drum.castShadow=true; this.scene.add(drum); this.solids.push(drum) }
    this.box(0,0.85,-46,1.6,0.18,16,0x33383c,false) // conveyor belt
    for(let i=0;i<6;i++) this.box(0,0.4,-39.5-i*2.7,1.8,0.8,0.3,0x4e4234) // conveyor legs/cover
    // railway siding z-58..-74: rails along z at x=6, sleepers, flat wagons, buffer
    this.box(5.3,0.09,-66,0.14,0.12,30,0x4a4d4f,false); this.box(6.7,0.09,-66,0.14,0.12,30,0x4a4d4f,false)
    const M=new THREE.Matrix4()
    const sleeper=new THREE.InstancedMesh(new THREE.BoxGeometry(2.4,0.07,0.34),this.mat(0x4e3d2c),44)
    for(let i=0;i<44;i++){ M.makeTranslation(6,0.035,-52-i*0.68); sleeper.setMatrixAt(i,M) }
    sleeper.receiveShadow=true; this.scene.add(sleeper)
    for(const z of[-62,-70]){ this.box(6,1.05,z,3,0.35,7,0x5a4a3a) // flat wagon deck (cover)
      this.box(6,1.75,z-1,2.4,1.05,3.6,0x6e5b40,false) // crate load
      for(const wz of[-2.6,2.6]) for(const wx of[-1,1]){
        const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.16,12),this.mat(0x2e3236,0.45))
        wheel.rotation.z=Math.PI/2; wheel.position.set(6+wx,0.42,z+wz); this.scene.add(wheel) } }
    this.box(6,0.8,-79,3.2,1.6,0.6,0x7a3a2c) // buffer stop
    // furnace barricade far end: furnace block with glow mouth, chimneys, sandbags
    this.box(0,3.4,-87,13,6.8,4,0x6f4c3c,true,0,brickTex)
    this.box(0,1.5,-84.9,3.4,2.6,0.18,0xff7a2c,false) // furnace mouth glow (emissive-look plane)
    for(const cx of[-9,9]){ const ch=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.6,24,12),this.mat(0x7a4a3c))
      ch.position.set(cx,12,-88); ch.castShadow=true; this.scene.add(ch); this.solids.push(ch)
      this.colliders.push({min:new THREE.Vector3(cx-1.6,0,-89.6),max:new THREE.Vector3(cx+1.6,24,-86.4)}) }
    for(const [x,w] of [[-7,9],[6,10]] as const){ this.box(x,0.55,-82,w,1.1,1.2,0x8a7a58); this.box(x,1.25,-82,w*0.8,0.35,0.95,0x7d6e50,false) }
    // side factory blocks + skyline chimneys
    for(const side of[-1,1]) for(let i=0;i<3;i++){ const z=-18-i*26,x=side*20,h=9+rnd()*6
      this.box(x,h/2,z,13,h,20,0x7d766c,true,0,i%2?brickTex:concTex)
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<4;wn++)
        this.box(x-side*6.57,2+f*3,z-7+wn*4.6,0.14,1.7,1.6,WINDOW_GLASS,false) }
    for(let i=0;i<6;i++){ const ch=new THREE.Mesh(new THREE.CylinderGeometry(1,1.5,27,10),this.mat(0x7a4a3c))
      ch.position.set(-30+i*12,13.5,-108); this.scene.add(ch) }
    // craters, puddles, instanced rubble/bricks
    for(const [x,z,r] of [[-6,-16,2.7],[7,-32,3],[-7,-60,2.6],[3,-76,2.8]] as const){
      const cr=new THREE.Mesh(new THREE.CircleGeometry(r,18),this.texMat('burned_ground_01',2,2,0x7c6c5c))
      cr.rotation.x=-Math.PI/2; cr.position.set(x,0.045,z); cr.receiveShadow=true; this.scene.add(cr) }
    for(const [x,z] of [[4,-22],[-8,-66]] as const){
      const pu=new THREE.Mesh(new THREE.CircleGeometry(1.7,16),new THREE.MeshStandardMaterial({color:0x39566b,roughness:0.12,metalness:0.5}))
      pu.rotation.x=-Math.PI/2; pu.position.set(x,0.05,z); this.scene.add(pu) }
    const E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xb8aa98),q.rubble)
    for(let i=0;i<q.rubble;i++){ const side=rnd()<0.5?-1:1
      V.set(side*(5+rnd()*7),0.18,-4-rnd()*82); E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.6+rnd()*1.6; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    const brk=new THREE.InstancedMesh(new THREE.BoxGeometry(0.26,0.09,0.13),this.mat(0x8a5140),q.bricks)
    for(let i=0;i<q.bricks;i++){ V.set((rnd()-0.5)*23,0.06,-2-rnd()*86); E.set(0,rnd()*Math.PI,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); brk.setMatrixAt(i,M) }
    brk.receiveShadow=true; this.scene.add(brk)
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.5,3.1,34,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:0.32,roughness:1}))
      sm.position.set(-36+i*15,19,-100-rnd()*10); this.scene.add(sm); this.smokeCols.push(sm) }
    ;[[-8,-28],[8,-56]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.6,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,15*nightLightBoost(this.night),14,1.8); fl.position.set(x,1.9,z); this.scene.add(fl); this.fireLights.push(fl) } })
    const furnaceLight=new THREE.PointLight(0xff8a3c,20*nightLightBoost(this.night),18,1.8); furnaceLight.position.set(0,2,-83); this.scene.add(furnaceLight); this.fireLights.push(furnaceLight)
    this.addPickups(MISSION04.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,8,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,8,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,8,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,8,16)})
  }


  // ---------- Phase 13: Mission 05 Encirclement (Uranus steppe, INSPIRED) ----------
  private buildEncirclement(rnd:()=>number){
    const q=MISSION05.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const bounce=new THREE.DirectionalLight(0xdfe9f2,0.55); bounce.position.set(-30,26,20); this.scene.add(bounce)
    // snow steppe overlay + churned track
    const snow=new THREE.Mesh(new THREE.PlaneGeometry(150,220),this.texMat('rubble',18,26,0xaebfc2,1.1,0.92))
    snow.rotation.x=-Math.PI/2; snow.position.set(0,0.03,-45); snow.receiveShadow=true; this.scene.add(snow); this.solids.push(snow)
    this.box(0,0.055,-45,4.6,0.03,190,0xa79a86,false,0,new THREE.MeshStandardMaterial({color:0xa79a86,roughness:1}))
    const earth=this.texMat('rubble',3,1,0xa08b72), logTex=this.texMat('damaged_plaster',2,1,0xa88f72)
    // trench lines (earth parapet + sandbags) with assault gaps
    const trench=(z:number,gapX:number)=>{ for(const [x,w] of [[-13+ (gapX+13-2.2)/2, gapX+13-2.2],[gapX+2.2+(13-gapX-2.2)/2,13-gapX-2.2]] as const){
        if(w<1) continue; this.box(x,0.55,z,w,1.1,1.6,0x6b5a44,true,0,earth); this.box(x,1.22,z,w*0.92,0.3,1.2,0x8a7a58,false) }
      this.box(gapX,0.06,z,4.4,0.05,2.4,0x7c6c58,false) } // churned gap floor
    trench(-26,-3); trench(-46,4); trench(-66,-4)
    // anti-tank ditch (dark strip) + hedgehogs + wire
    this.box(0,0.04,-56,26,0.05,3.2,0x4c4438,false)
    for(let i=0;i<7;i++){ const x=-11+i*3.7; if(Math.abs(x-2)<2.4) continue
      for(let k=0;k<3;k++){ const beam=this.box(x,0.55,-56,2.2,0.16,0.16,0x3a3f42,false); beam.rotation.set(k*1.05,0.4,k*0.8) }
      this.colliders.push({min:new THREE.Vector3(x-0.8,0,-56.8),max:new THREE.Vector3(x+0.8,1.1,-55.2)}) }
    const M=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    const wire=new THREE.InstancedMesh(new THREE.TorusGeometry(0.55,0.035,6,14),this.mat(0x555a5e,0.5),q.wireLoops)
    for(let i=0;i<q.wireLoops;i++){ const row=i%2, x=-12+(i/q.wireLoops)*24+(rnd()-0.5)
      V.set(x,0.55,row?-36.5:-52.5); E.set(0,rnd()*0.6,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); wire.setMatrixAt(i,M) }
    this.scene.add(wire)
    for(let i=0;i<12;i++) this.box(-12+i*2.2,0.6,i%2?-36.5:-52.5,0.09,1.2,0.09,0x4e3d2c,false)
    // dugouts: log walls + earth roof + dark doorway
    for(const [x,z] of [[-9,-32],[9,-48],[-9,-62],[8,-72]] as const){
      this.box(x,1,z,4.6,2,3.4,0x6e5638,true,0,logTex); this.box(x,2.25,z,5.2,0.5,4,0x7c6c58,false,0,earth)
      this.box(x,0.85,z+1.72,1,1.7,0.08,0x141210,false); this.box(x-1.4,2.8,z,0.28,1.1,0.28,0x5a4a3a,false) }
    // ruined village rally point far end: izba shells, pitched roofs, chimneys
    for(const [x,z,h] of [[-10,-86,4.2],[-3.5,-89,5],[4,-88,4.6],[10.5,-85,3.8]] as const){
      this.box(x,h/2,z,5.6,h,5,0x7a6248,true,0,logTex)
      const roof=this.box(x,h+0.8,z,6.2,0.18,3.4,0x4a3b2c,false); roof.rotation.x=0.55
      const roof2=this.box(x,h+0.8,z,6.2,0.18,3.4,0x54432f,false); roof2.rotation.x=-0.55
      this.box(x+1.6,h+1.5,z,0.55,1.6,0.55,0x7a4a3c,false)
      for(const wx of[-1.6,1.6]) this.box(x+wx,1.7,z+2.54,0.95,1.25,0.1,WINDOW_GLASS,false) }
    // signal post: antenna mast + crate desk near rally
    this.box(7,4.5,-78,0.14,9,0.14,0x3a3f42,false); this.box(7,8.2,-78,2.2,0.08,0.08,0x3a3f42,false)
    this.box(6.2,0.5,-77,1.5,1,1.1,0x55604e)
    // dead trees, haystacks, craters
    for(let i=0;i<10;i++){ const x=(rnd()<0.5?-1:1)*(8+rnd()*16),z=-8-rnd()*76
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.2,3.6,7),this.mat(0x3c332a))
      trunk.position.set(x,1.8,z); trunk.rotation.z=(rnd()-0.5)*0.25; trunk.castShadow=true; this.scene.add(trunk)
      for(let b=0;b<3;b++){ const br=this.box(x+(rnd()-0.5)*1.6,3.1+b*0.45,z,1.7,0.07,0.07,0x3c332a,false); br.rotation.z=(rnd()-0.5)*0.9 } }
    for(const [x,z] of [[-11,-18],[11,-40],[-11,-76]] as const){
      const hay=new THREE.Mesh(new THREE.ConeGeometry(1.7,2.6,10),this.mat(0xa89468))
      hay.position.set(x,1.3,z); hay.castShadow=true; this.scene.add(hay); this.solids.push(hay)
      this.colliders.push({min:new THREE.Vector3(x-1.4,0,z-1.4),max:new THREE.Vector3(x+1.4,2.4,z+1.4)}) }
    for(const [x,z,r] of [[-6,-16,2.8],[7,-34,3.1],[-7,-58,2.7],[3,-74,2.9],[9,-22,2.2]] as const){
      const cr=new THREE.Mesh(new THREE.CircleGeometry(r,18),this.texMat('burned_ground_01',2,2,0x8a7c6c))
      cr.rotation.x=-Math.PI/2; cr.position.set(x,0.07,z); cr.receiveShadow=true; this.scene.add(cr)
      const rim=new THREE.Mesh(new THREE.TorusGeometry(r,0.22,7,20),earth)
      rim.rotation.x=Math.PI/2; rim.position.set(x,0.1,z); rim.receiveShadow=true; this.scene.add(rim) }
    // cover crates/sandbags between lines
    for(const [x,z] of [[-5,-14],[6,-30],[-6,-52],[5,-68]] as const){ this.box(x,0.55,z,3.4,1.1,1.2,0x8a7a58); this.box(x,1.25,z,2.8,0.35,0.95,0x7d6e50,false) }
    // distant steppe hills + treeline + smoke
    for(let i=0;i<9;i++){ const hill=new THREE.Mesh(new THREE.SphereGeometry(26+rnd()*18,12,8),this.mat(0xb9c2c2))
      hill.scale.y=0.16; hill.position.set(-110+i*28,0,-135-rnd()*25); this.scene.add(hill) }
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.5,3.1,32,8),
      new THREE.MeshStandardMaterial({color:0x44484a,transparent:true,opacity:0.16,roughness:1}))
      sm.position.set(-42+i*17,18,-102-rnd()*12); this.scene.add(sm); this.smokeCols.push(sm) }
    // instanced snow rubble + dry grass tufts (quality-scaled)
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xcac0ae),q.rubble)
    for(let i=0;i<q.rubble;i++){ V.set((rnd()-0.5)*24,0.16,-2-rnd()*86); E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.5+rnd()*1.4; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    const tuft=new THREE.InstancedMesh(new THREE.ConeGeometry(0.13,0.42,6),this.mat(0x8a7c54),q.tufts)
    for(let i=0;i<q.tufts;i++){ V.set((rnd()-0.5)*30,0.3,8-rnd()*96); E.set((rnd()-0.5)*0.4,rnd()*Math.PI,(rnd()-0.5)*0.4); Q.setFromEuler(E); Sc.set(1,0.7+rnd(),1); M.compose(V,Q,Sc); tuft.setMatrixAt(i,M) }
    this.scene.add(tuft)
    // falling snow (quality-scaled, animated in loop)
    const sgeo=new THREE.BufferGeometry(); const sarr=new Float32Array(q.snow*3)
    for(let i=0;i<q.snow;i++) sarr.set([(rnd()-0.5)*44,rnd()*16,14-rnd()*104],i*3)
    sgeo.setAttribute('position',new THREE.BufferAttribute(sarr,3))
    this.snowPts=new THREE.Points(sgeo,new THREE.PointsMaterial({color:0xffffff,size:0.09,transparent:true,opacity:0.85}))
    this.scene.add(this.snowPts)
    ;[[-7,-38],[7,-60]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.6,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,14*nightLightBoost(this.night),13,1.8); fl.position.set(x,1.9,z); this.scene.add(fl); this.fireLights.push(fl) } })
    this.addPickups(MISSION05.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,8,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,8,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,8,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,8,16)})
  }


  // ---------- Phase 14: Mission 06 Final Stand (Mamayev-inspired summit) ----------
  private buildFinal(rnd:()=>number){
    const q=MISSION06.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const dawn=new THREE.DirectionalLight(0xffc890,1.1); dawn.position.set(30,18,-90); this.scene.add(dawn)
    const earth=this.texMat('rubble',3,1,0xa08b72), brickTex=this.texMat('broken_brick_wall',3,2,0xb8a294), concTex=this.texMat('cracked_concrete_wall',3,2,0xbfb4a2)
    // cratered slope terraces rising to summit (visual steps, flat colliders)
    for(let i=0;i<4;i++) this.box(0,0.14+i*0.1,-30-i*18,27,0.28+i*0.2,17,0x6b5f4e,false,0,earth)
    // sandbag rings with assault gaps
    const ring=(z:number,gapX:number)=>{ for(const [x,w] of [[-13+(gapX+13-2.2)/2,gapX+13-2.2],[gapX+2.2+(13-gapX-2.2)/2,13-gapX-2.2]] as const){
        if(w<1) continue; this.box(x,0.55,z,w,1.1,1.5,0x8a7a58); this.box(x,1.22,z,w*0.92,0.3,1.15,0x7d6e50,false) } }
    ring(-26,3); ring(-46,-4); ring(-66,4)
    // command bunker: concrete block, dark entrance, log roof, antenna
    this.box(-6,1.6,-70,7,3.2,5,0x7d766c,true,0,concTex); this.box(-6,3.45,-70,7.8,0.5,5.8,0x5a4a3a,false)
    this.box(-6,1.05,-67.45,1.4,2.1,0.12,0x141210,false); this.box(-3.4,4.6,-71,0.12,2.6,0.12,0x3a3f42,false)
    this.box(7,1.3,-68,5,2.6,4,0x6e5638,true,0,brickTex); this.box(7,2.85,-68,5.6,0.45,4.6,0x7c6c58,false,0,earth)
    // summit strongpoint: ruined wall arc, flag pole + red flag, memorial plinth
    this.box(0,2.2,-88,16,4.4,1.2,0x7c5040,true,0,brickTex)
    for(const x of[-10,10]) this.box(x,1.8,-84,1.2,3.6,7,0x6f4c3c,true,0,brickTex)
    for(let i=0;i<5;i++) this.box(-6+i*3,3.2,-87.3,1.2,1.6,0.12,WINDOW_GLASS,false)
    this.box(0,0.5,-84,4.5,1,3,0x8d867c,true,0,concTex) // plinth cover
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,9,8),this.mat(0x4a4d4f,0.5))
    pole.position.set(0,5.5,-86); pole.castShadow=true; this.scene.add(pole)
    const flag=this.box(1.15,8.9,-86,2.3,1.3,0.06,0x9a1f1f,false); flag.rotation.y=0.18
    // wire, hedgehogs, craters, dead trees
    const M=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    const wire=new THREE.InstancedMesh(new THREE.TorusGeometry(0.55,0.035,6,14),this.mat(0x555a5e,0.5),q.wireLoops)
    for(let i=0;i<q.wireLoops;i++){ V.set(-12+(i/q.wireLoops)*24+(rnd()-0.5),0.55,i%2?-36.5:-56.5); E.set(0,rnd()*0.6,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); wire.setMatrixAt(i,M) }
    this.scene.add(wire)
    for(let i=0;i<7;i++){ const x=-11+i*3.7; if(Math.abs(x)<2.4) continue
      for(let k=0;k<3;k++){ const beam=this.box(x,0.55,-52,2.2,0.16,0.16,0x3a3f42,false); beam.rotation.set(k*1.05,0.4,k*0.8) }
      this.colliders.push({min:new THREE.Vector3(x-0.8,0,-52.8),max:new THREE.Vector3(x+0.8,1.1,-51.2)}) }
    for(const [x,z,r] of [[-6,-16,2.9],[7,-34,3.2],[-7,-58,2.8],[4,-76,2.6],[10,-22,2.2]] as const){
      const cr=new THREE.Mesh(new THREE.CircleGeometry(r,18),this.texMat('burned_ground_01',2,2,0x7c6c5c))
      cr.rotation.x=-Math.PI/2; cr.position.set(x,0.32,z); cr.receiveShadow=true; this.scene.add(cr)
      const rim=new THREE.Mesh(new THREE.TorusGeometry(r,0.24,7,20),earth); rim.rotation.x=Math.PI/2; rim.position.set(x,0.36,z); this.scene.add(rim) }
    for(let i=0;i<8;i++){ const x=(rnd()<0.5?-1:1)*(9+rnd()*10),z=-10-rnd()*70
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.2,3.8,7),this.mat(0x3c332a))
      trunk.position.set(x,1.9,z); trunk.rotation.z=(rnd()-0.5)*0.3; trunk.castShadow=true; this.scene.add(trunk) }
    for(const [x,z] of [[-5,-14],[6,-32],[-6,-50],[5,-72]] as const){ this.box(x,0.6,z,1.3,1.2,1.3,0x6e5b40); this.box(x,1.7,z,1.1,1,1.1,0x77644a,false) }
    // distant ruined skyline + Volga glint strip + smoke
    for(let i=0;i<22;i++){ const h=8+rnd()*22; this.box(-85+i*8,h/2,-122-rnd()*18,6+rnd()*5,h,6,0x6d6258,false) }
    this.box(58,0.1,-70,44,0.08,150,0x39566b,false)
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.5,3.1,34,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:phase59Profile(this.settings.quality).smokeOpacity,roughness:1}))
      sm.position.set(-40+i*16,19,-104-rnd()*10); this.scene.add(sm); this.smokeCols.push(sm) }
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xb8aa98),q.rubble)
    for(let i=0;i<q.rubble;i++){ V.set((rnd()-0.5)*24,0.3,-2-rnd()*86); E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.6+rnd()*1.6; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    const brk=new THREE.InstancedMesh(new THREE.BoxGeometry(0.26,0.09,0.13),this.mat(0x8a5140),q.bricks)
    for(let i=0;i<q.bricks;i++){ V.set((rnd()-0.5)*23,0.3,-2-rnd()*86); E.set(0,rnd()*Math.PI,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); brk.setMatrixAt(i,M) }
    brk.receiveShadow=true; this.scene.add(brk)
    ;[[-8,-40],[8,-62]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.85,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.4,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.9,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,15*nightLightBoost(this.night),14,1.8); fl.position.set(x,2.2,z); this.scene.add(fl); this.fireLights.push(fl) } })
    this.addPickups(MISSION06.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,9,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,9,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,9,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,9,16)})
  }

  // ---------- Phase 11: Mission 03 House of Resistance (multi-level interior) ----------
  private stairRamp(cx:number,zFrom:number,yFrom:number,zTo:number,yTo:number){
    const run=Math.abs(zTo-zFrom), rise=yTo-yFrom, len=Math.hypot(run,rise), rx=Math.atan2(rise,run)
    // invisible smooth ramp collider (Rapier rotated cuboid); visual steps below
    this.colliders.push({min:new THREE.Vector3(),max:new THREE.Vector3(),rx,cx,cy:(yFrom+yTo)/2-0.15,cz:(zFrom+zTo)/2,w:4,h:0.3,d:len+0.6})
    const steps=13
    for(let i=0;i<steps;i++){ const t=(i+0.5)/steps
      this.box(cx,yFrom+rise*t-0.09,zFrom+(zTo-zFrom)*t,4,0.18,run/steps+0.12,0x7d766c,false,0,this.texMat('cracked_concrete_wall',2,1,0xbfb4a2)) }
    // stringer + railing posts on open side
    const openSide=cx>0?-1:1
    for(let i=0;i<6;i++){ const t=i/5
      this.box(cx+openSide*1.95,yFrom+rise*t+0.5,zFrom+(zTo-zFrom)*t,0.08,1,0.08,0x3a3f42,false) }
    const rail=this.box(cx+openSide*1.95,(yFrom+yTo)/2+1,(zFrom+zTo)/2,0.07,0.07,len,0x3a3f42,false)
    rail.rotation.x=rx
  }
  private buildHouse(rnd:()=>number){
    const q=MISSION03.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const bounce=new THREE.DirectionalLight(0xffe2c4,0.45); bounce.position.set(24,26,30); this.scene.add(bounce)
    const wallTex=this.texMat('broken_brick_wall',4,3,0xc0aa96), plaster=this.texMat('damaged_plaster',3,2,0xcbb9a2)
    const floorTex=this.texMat('cracked_concrete_wall',6,6,0xa99c8a)
    // exterior approach: ruined blocks, sandbags, rubble cover
    for(const side of[-1,1]) for(let i=0;i<2;i++){ const z=4-i*13,x=side*19,h=8+rnd()*6
      this.box(x,h/2,z,12,h,11,0x8a5a44,true,0,this.texMat(i?'damaged_plaster':'broken_brick_wall',3,3,0xc4b2a4))
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<3;wn++)
        this.box(x-side*6.07,1.9+f*3,z-3.4+wn*3.4,0.14,1.6,1.15,WINDOW_GLASS,false) }
    for(const [x,z] of [[-6,-2],[6,-6],[-5,6]] as const){ this.box(x,0.55,z,3.4,1.1,1.2,0x8a7a58); this.box(x,1.25,z,2.8,0.35,0.95,0x7d6e50,false) }
    // house shell: side/back walls full height, front wall with breach x -2.2..2.2
    this.box(-12.3,4.8,-46,0.6,9.6,72,0x8a5a44,true,0,wallTex)
    this.box(12.3,4.8,-46,0.6,9.6,72,0x8a5a44,true,0,wallTex)
    this.box(0,4.8,-82.3,25.2,9.6,0.6,0x7c5040,true,0,wallTex)
    this.box(-7.1,4.8,-10,9.8,9.6,0.6,0x8a5a44,true,0,wallTex)
    this.box(7.1,4.8,-10,9.8,9.6,0.6,0x8a5a44,true,0,wallTex)
    this.box(0,6.4,-10,4.4,6.4,0.6,0x7c5040,true,0,plaster) // wall above breach (opening 0..3.2m)
    for(let f=0;f<3;f++) for(const wx of[-9,-5.5,5.5,9]) // front windows (dark/broken)
      this.box(wx,1.9+f*3.2,-9.66,1.25,1.7,0.12,rnd()<0.4?WINDOW_BROKEN:WINDOW_GLASS,false)
    // floor slabs (tops y=3.2 / 6.4) with stairwell openings
    this.box(-2.5,3.05,-58,19,0.3,48,0x8d867c,true,0,floorTex)   // level2 main x-12..7
    this.box(9.5,3.05,-64,5,0.3,36,0x8d867c,true,0,floorTex)     // level2 east z-82..-46
    this.box(11.75,3.05,-40,0.5,0.3,12,0x8d867c,true,0,floorTex) // stair1 hole edge
    this.box(2.5,6.25,-70,19,0.3,24,0x8d867c,true,0,floorTex)    // level3 main x-7..12
    this.box(-9.5,6.25,-74,5,0.3,16,0x8d867c,true,0,floorTex)    // level3 west z-82..-66
    this.box(-11.75,6.25,-62,0.5,0.3,8,0x8d867c,true,0,floorTex) // stair2 hole edge
    this.box(-5,9.45,-75,14,0.3,14,0x6f6258,false,0,floorTex)    // partial roof (breach east)
    for(let i=0;i<5;i++){ const beam=this.box(4+i*1.8,9.2,-74,0.24,0.24,13,0x2e2620,false); beam.rotation.z=0.1 }
    // stairs: east ground->level2, west level2->level3
    this.stairRamp(9.25,-30,0,-46,3.2)
    this.stairRamp(-9.25,-52,3.2,-68,6.4)
    this.box(6.9,1.6,-38,0.4,3.2,16,0x7c5040,true,0,plaster)     // stair1 west wall (door gap at z-30 end)
    this.box(-6.9,4.8,-60,0.4,3.2,16,0x7c5040,true,0,plaster)    // stair2 east wall
    // partitions with door gaps, per floor
    this.box(-7.5,1.6,-24,9,3.2,0.45,0x8a6a52,true,0,plaster)    // ground x-12..-3
    this.box(3.75,1.6,-24,5.5,3.2,0.45,0x8a6a52,true,0,plaster)  // ground x1..6.5 (door -3..1)
    this.box(-4,1.6,-30,0.45,3.2,8,0x7c5f49,true,0,plaster)
    this.box(-3,4.8,-52,6,3.2,0.45,0x8a6a52,true,0,plaster)     // level2 x-6..0
    this.box(7.2,4.8,-52,9.6,3.2,0.45,0x8a6a52,true,0,plaster)   // level2 x2.4..12 (door 0..2.4)
    this.box(3,4.8,-45,0.45,3.2,9,0x7c5f49,true,0,plaster)
    this.box(-7,8,-74,10,3.2,0.45,0x8a6a52,true,0,plaster)       // level3 x-12..-2
    this.box(7,8,-74,10,3.2,0.45,0x8a6a52,true,0,plaster)        // level3 x2..12 (door -2..2)
    this.box(-2.55,1.6,-34,18.9,3.2,0.45,0x6f4c3c,true,0,wallTex) // ground north wall x-12..6.9; east stair corridor stays open
    // interior cover/furniture per floor: crates, tables, beds, stove, shelves
    const cover:[number,number,number][]=[[-7,0,-18],[4,0,-20],[-2,0,-29],[5,3.2,-42],[-5,3.2,-47],[6,3.2,-57],[-3,3.2,-62],[3,6.4,-68],[-5,6.4,-78],[7,6.4,-80]]
    for(const [x,y,z] of cover){ this.box(x,y+0.6,z,1.4,1.2,1.4,0x6e5b40); this.box(x,y+1.55,z,1.15,0.7,1.15,0x77644a,false) }
    for(const [x,y,z] of [[-9,0,-27],[8,3.2,-58],[-8,6.4,-70]] as const){
      this.box(x,y+0.75,z,2.4,0.12,1.1,0x6e5638,false); this.box(x,y+0.38,z,2.2,0.76,0.9,0x54402a) } // table
    for(const [x,y,z] of [[10,0,-14],[-10,3.2,-38],[10,6.4,-66]] as const){
      this.box(x,y+0.35,z,1.1,0.5,2.3,0x5c6248); this.box(x,y+0.68,z-0.8,0.9,0.18,0.6,0xd8d2c4,false) } // bed + pillow
    for(const [x,y,z] of [[-10.5,0,-32],[10.5,3.2,-50],[-10.5,6.4,-80]] as const){
      const stove=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.48,1.15,10),this.mat(0x33383c,0.5))
      stove.position.set(x,y+0.58,z); stove.castShadow=true; this.scene.add(stove); this.solids.push(stove)
      this.colliders.push({min:new THREE.Vector3(x-0.45,y,z-0.45),max:new THREE.Vector3(x+0.45,y+1.15,z+0.45)})
      const pipe=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,2,7),this.mat(0x2e3236,0.5))
      pipe.position.set(x,y+2.1,z); this.scene.add(pipe) }
    // posters / signs (original coloured planes) + window light planes on side walls
    const posterCols=[0x9a3324,0xc9a44a,0x4a5a6a,0x7a3a2c]
    for(let i=0;i<8;i++){ const f=i%3, side=i%2?1:-1
      this.box(side*11.94,1.8+f*3.2,-18-i*8,0.06,1.5,1.05,posterCols[i%4],false) }
    for(let f=0;f<3;f++) for(const wz of[-20,-40,-60,-76]) for(const side of[-1,1])
      this.box(side*11.95,1.9+f*3.2,wz,0.08,1.6,1.2,0x36434e,false)
    // hanging lamps (quality-scaled point lights) — interior readability
    const lampPos:[number,number,number][]=[[0,2.9,-20],[9.25,4.6,-40],[0,6.1,-47],[-9.25,7.8,-62],[0,9.3,-77]]
    lampPos.forEach(([x,y,z],idx)=>{
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.14,10,8),new THREE.MeshBasicMaterial({color:0xffd9a0}))
      bulb.position.set(x,y,z); this.scene.add(bulb)
      this.box(x,y+0.35,z,0.04,0.6,0.04,0x222222,false)
      if(idx<q.lamps){ const pl=new THREE.PointLight(0xffc98a,16*nightLightBoost(this.night),17,1.7); pl.position.set(x,y-0.2,z); this.scene.add(pl); this.fireLights.push(pl) } })
    // instanced rubble/bricks: street + each floor (visual only)
    const M=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xb8aa98),q.rubble)
    for(let i=0;i<q.rubble;i++){ const zone=rnd()
      if(zone<0.4) V.set((rnd()-0.5)*22,0.18,8-rnd()*20)
      else if(zone<0.6) V.set((rnd()-0.5)*21,0.18,-12-rnd()*20)
      else if(zone<0.8) V.set((rnd()-0.5)*21,3.38,-36-rnd()*24)
      else V.set((rnd()-0.5)*21,6.58,-60-rnd()*20)
      E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.5+rnd()*1.3; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    const brk=new THREE.InstancedMesh(new THREE.BoxGeometry(0.26,0.09,0.13),this.mat(0x8a5140),q.bricks)
    for(let i=0;i<q.bricks;i++){ V.set((rnd()-0.5)*22,0.06,8-rnd()*30); E.set(0,rnd()*Math.PI,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); brk.setMatrixAt(i,M) }
    brk.receiveShadow=true; this.scene.add(brk)
    for(let i=0;i<18;i++){ const h=9+rnd()*20; this.box(-70+i*8.4,h/2,-112-rnd()*16,7,h,7,0x6d6a63,false) }
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.5,3.1,32,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:phase59Profile(this.settings.quality).smokeOpacity,roughness:1}))
      sm.position.set(-44+i*19,18,-100-rnd()*12); this.scene.add(sm); this.smokeCols.push(sm) }
    ;[[-8,-4],[8,-16]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.6,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,14*nightLightBoost(this.night),13,1.8); fl.position.set(x,1.9,z); this.scene.add(fl); this.fireLights.push(fl) } })
    this.addPickups(MISSION03.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,12,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,12,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,12,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,12,16)})
  }

  // ---------- Phase 10: Mission 02 Ruined Streets (INSPIRED layout) ----------
  private buildStreets(rnd:()=>number){
    const q=MISSION02.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const bounce=new THREE.DirectionalLight(0xffe2c4,0.5); bounce.position.set(-28,20,-50); this.scene.add(bounce)
    // ruined apartment blocks both sides; east side leaves alley gap x 8.5..12 (z -24..-56)
    const tex=['broken_brick_wall','damaged_plaster','cracked_concrete_wall']
    for(const side of[-1,1]) for(let i=0;i<7;i++){
      const z=2-i*14, x=side*19, h=8+rnd()*8
      if(side===1&&z<-20&&z>-60) continue // alley corridor stays open
      this.box(x,h/2,z,12,h,12,0x8a5a44,true,0,this.texMat(tex[i%3],3,3,0xc4b2a4))
      this.box(x,h+0.3,z,8,0.6,8,0x3d3833,false)
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<3;wn++)
        this.box(x-side*6.07,1.9+f*3,z-3.6+wn*3.6,0.14,1.6,1.15,rnd()<0.4?WINDOW_BROKEN:WINDOW_GLASS,false) }
    // alley walls: inner wall x=8.2 with entry/exit gaps, outer wall x=12.6
    this.box(8.2,2.2,-33,0.5,4.4,12,0x7c5040,true,0,this.texMat('damaged_plaster',3,2,0xc4b2a4))
    this.box(8.2,2.2,-50,0.5,4.4,8,0x8a5a44,true,0,this.texMat('broken_brick_wall',2,2,0xc4b2a4))
    this.box(12.6,3,-40,0.6,6,34,0x6f4c3c,true,0,this.texMat('cracked_concrete_wall',4,2,0xbfb4a2))
    for(let i=0;i<5;i++) this.box(10.4,0.55,-28-i*6,1.3,1.1,1.3,i%2?0x6e5b40:0x8a7a58) // alley cover crates/sandbags
    // tram crossing: rails across street at z=-42, sleepers, wrecked tram car
    this.box(0,0.07,-41.2,26,0.1,0.14,0x4a4d4f,false); this.box(0,0.07,-42.8,26,0.1,0.14,0x4a4d4f,false)
    const M=new THREE.Matrix4()
    const sleeper=new THREE.InstancedMesh(new THREE.BoxGeometry(0.34,0.07,2.4),this.mat(0x4e3d2c),40)
    for(let i=0;i<40;i++){ M.makeTranslation(-12+i*0.62,0.035,-42); sleeper.setMatrixAt(i,M) }
    sleeper.receiveShadow=true; this.scene.add(sleeper)
    this.box(-4,1.5,-42,7,3,2.6,0x5a4a3a,true,0,this.texMat('cracked_concrete_wall',3,1,0xa89a86)) // burnt tram body (cover)
    this.box(-4,3.25,-42,7.4,0.5,2.9,0x3a332c,false)
    for(let i=0;i<5;i++) this.box(-6.8+i*1.4,1.9,-40.65,0.9,1.1,0.12,WINDOW_GLASS,false) // tram windows
    // courtyard: broken walls forming U, well, crates (z -56..-72)
    this.box(-9,1.8,-64,0.5,3.6,14,0x7c5040,true,0,this.texMat('damaged_plaster',3,2,0xc4b2a4))
    this.box(9,1.8,-64,0.5,3.6,14,0x8a5a44,true,0,this.texMat('broken_brick_wall',3,2,0xc4b2a4))
    const well=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.25,1,12,1,true),this.texMat('cracked_concrete_wall',3,1,0xb8ac9c))
    well.position.set(0,0.5,-64); well.castShadow=true; this.scene.add(well); this.solids.push(well)
    this.colliders.push({min:new THREE.Vector3(-1.2,0,-65.2),max:new THREE.Vector3(1.2,1.05,-62.8)})
    for(const [x,z] of [[-6,-60],[6,-68],[-5,-70]] as const){ this.box(x,0.6,z,1.3,1.2,1.3,0x6e5b40); this.box(x,1.7,z,1.1,1,1.1,0x77644a,false) }
    // far barricade: sandbags + beams + wire at z=-80
    for(const [x,w] of [[-7,9],[5,11]] as const){ this.box(x,0.55,-80,w,1.1,1.2,0x8a7a58); this.box(x,1.25,-80,w*0.8,0.35,0.95,0x7d6e50,false) }
    for(let i=0;i<5;i++){ const beam=this.box(-8+i*4,0.8,-77.5,0.26,0.26,4.5,0x2e2620,false,0.4+i*0.25); beam.rotation.z=0.14 }
    // street cover, craters, puddles, rubble/bricks instanced
    for(const [x,z] of [[-6,-14],[6,-26],[-7,-36],[5,-52],[-6,-74]] as const)
      this.box(x,0.8,z,3.4,1.6,2.8,0x6b5f4e,true,0,this.texMat('rubble',1,1,0xb0a294))
    for(const [x,z,r] of [[3,-12,2.6],[-5,-30,3],[6,-58,2.7],[-3,-76,2.9]] as const){
      const cr=new THREE.Mesh(new THREE.CircleGeometry(r,18),this.texMat('burned_ground_01',2,2,0x8a7c6c))
      cr.rotation.x=-Math.PI/2; cr.position.set(x,0.045,z); cr.receiveShadow=true; this.scene.add(cr) }
    for(const [x,z] of [[-4,-22],[10.4,-44],[4,-66]] as const){
      const pu=new THREE.Mesh(new THREE.CircleGeometry(1.6,16),new THREE.MeshStandardMaterial({color:0x39566b,roughness:0.12,metalness:0.5}))
      pu.rotation.x=-Math.PI/2; pu.position.set(x,0.05,z); this.scene.add(pu) }
    const E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xb8aa98),q.rubble)
    for(let i=0;i<q.rubble;i++){ const side=rnd()<0.5?-1:1
      V.set(side*(5.5+rnd()*7),0.18,-2-rnd()*86); E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.6+rnd()*1.6; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    const brk=new THREE.InstancedMesh(new THREE.BoxGeometry(0.26,0.09,0.13),this.mat(0x8a5140),q.bricks)
    for(let i=0;i<q.bricks;i++){ V.set((rnd()-0.5)*23,0.06,-2-rnd()*86); E.set(0,rnd()*Math.PI,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); brk.setMatrixAt(i,M) }
    brk.receiveShadow=true; this.scene.add(brk)
    for(const [x,z] of [[-8,-8],[8,-18],[-8,-48],[8,-72]] as const){
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,5.2,8),this.mat(0x33383c,0.5))
      pole.position.set(x,2.6,z); pole.rotation.z=x<0?0.07:-0.09; pole.castShadow=true; this.scene.add(pole); this.solids.push(pole)
      this.colliders.push({min:new THREE.Vector3(x-0.2,0,z-0.2),max:new THREE.Vector3(x+0.2,5,z+0.2)}) }
    for(let i=0;i<18;i++){ const h=9+rnd()*20; this.box(-70+i*8.4,h/2,-112-rnd()*16,7,h,7,0x6d6a63,false) }
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.5,3.1,32,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:phase59Profile(this.settings.quality).smokeOpacity,roughness:1}))
      sm.position.set(-44+i*17,18,-98-rnd()*12); this.scene.add(sm); this.smokeCols.push(sm) }
    ;[[-7,-34],[10.4,-52]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.6,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,14*nightLightBoost(this.night),13,1.8); fl.position.set(x,1.9,z); this.scene.add(fl); this.fireLights.push(fl) } })
    this.addPickups(MISSION02.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,6,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,6,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,6,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,6,16)})
  }

  // ---------- Phase 9: Mission 01 Across the Volga (INSPIRED layout) ----------
  private buildRiver(rnd:()=>number){
    const q=MISSION01.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const bounce=new THREE.DirectionalLight(0xcfe4f2,0.5); bounce.position.set(30,16,60); this.scene.add(bounce)
    // Volga water behind/east of the landing (spawn bank), foam edge, far bank
    const water=new THREE.Mesh(new THREE.PlaneGeometry(260,64),new THREE.MeshStandardMaterial({color:0x2c5a7c,roughness:0.18,metalness:0.45}))
    water.rotation.x=-Math.PI/2; water.position.set(0,0.04,48); this.scene.add(water); this.solids.push(water)
    for(let i=0;i<9;i++) this.box(-24+i*6,0.07,16.6+(i%2)*0.7,4.6,0.05,0.5,0xdfe9e4,false) // foam strips
    this.box(0,1.4,72,260,2.8,10,0x5a6248,false) // far (east) bank silhouette
    for(let i=0;i<26;i++){ const tree=new THREE.Mesh(new THREE.ConeGeometry(1.6+rnd(),5+rnd()*3,7),this.mat(0x44513c))
      tree.position.set(-70+i*5.6+rnd()*2,4.5,69+rnd()*4); this.scene.add(tree) }
    // muddy landing slope + sand strip
    this.box(0,0.12,12.5,30,0.24,8,0x8a7a5c,false,0,this.texMat('burned_ground_01',8,2,0xd8c8a8))
    // wooden jetty: instanced planks + posts, spawn -> bank
    const M=new THREE.Matrix4()
    const planks=new THREE.InstancedMesh(new THREE.BoxGeometry(3.6,0.12,0.55),this.mat(0x6e5638,0.9),30)
    for(let i=0;i<30;i++){ M.makeTranslation(0,0.32,13.5-i*0.62); planks.setMatrixAt(i,M) }
    planks.castShadow=true; planks.receiveShadow=true; this.scene.add(planks); this.solids.push(planks)
    for(let i=0;i<8;i++) for(const sx of[-1.8,1.8]){
      const post=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.11,1.5,7),this.mat(0x54402a))
      post.position.set(sx,0.4,12-i*2.4); this.scene.add(post) }
    // two landing barges flanking the jetty (original procedural hulls)
    for(const sx of[-8.5,8.5]){
      this.box(sx,0.55,15,5.4,1.1,11,0x4c5548,true,0,this.texMat('cracked_concrete_wall',2,3,0x9aa48e))
      this.box(sx,1.35,19.6,4.6,0.9,1.6,0x424b3e,false) // stern block
      this.box(sx,0.28,9.2,4.2,0.14,2.6,0x6e5638,false) // lowered ramp
      const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.08,5.4,7),this.mat(0x3a3f42,0.5))
      mast.position.set(sx,3.6,18); this.scene.add(mast)
      for(let i=0;i<4;i++) this.box(sx-1.6+(i%2)*3.2,1.45,13.5+Math.floor(i/2)*2.4,1.2,0.7,1.2,0x6e5b40,false) }
    // reeds along the waterline (quality-scaled, visual only)
    const reed=new THREE.InstancedMesh(new THREE.ConeGeometry(0.09,1.5,5),this.mat(0x6a7a4a),q.reeds)
    const E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    for(let i=0;i<q.reeds;i++){ const side=rnd()<0.5?-1:1
      V.set(side*(4+rnd()*16),0.65,13.5+rnd()*3.5); E.set((rnd()-0.5)*0.35,0,(rnd()-0.5)*0.35); Q.setFromEuler(E)
      const sc=0.7+rnd()*0.9; Sc.set(sc,sc,sc); M.compose(V,Q,Sc); reed.setMatrixAt(i,M) }
    this.scene.add(reed)
    // cratered bank: scorch craters + puddles + instanced rubble
    for(const [x,z,r] of [[-6,-8,2.8],[7,-20,3.2],[-3,-30,2.5],[8,-44,3],[-8,-58,2.6],[5,-68,2.9]] as const){
      const cr=new THREE.Mesh(new THREE.CircleGeometry(r,18),this.texMat('burned_ground_01',2,2,0x7c6c5c))
      cr.rotation.x=-Math.PI/2; cr.position.set(x,0.045,z); cr.receiveShadow=true; this.scene.add(cr) }
    for(const [x,z] of [[4,-16],[-7,-40],[6,-62]] as const){
      const pu=new THREE.Mesh(new THREE.CircleGeometry(1.8,16),new THREE.MeshStandardMaterial({color:0x39566b,roughness:0.12,metalness:0.5}))
      pu.rotation.x=-Math.PI/2; pu.position.set(x,0.05,z); this.scene.add(pu) }
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xb8aa98),q.rubble)
    for(let i=0;i<q.rubble;i++){ const side=rnd()<0.5?-1:1
      V.set(side*(5+rnd()*7.5),0.18,-4-rnd()*80); E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.6+rnd()*1.6; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    for(const [x,z] of [[-10,-24],[10,-38],[-10,-52],[9,-70]] as const)
      this.box(x,0.8,z,3.4,1.6,2.8,0x6b5f4e,true,0,this.texMat('rubble',1,1,0xb0a294)) // rubble cover cores
    // bank defences + trench line (sandbag segments with gaps to push through)
    for(const [x,z,w] of [[-7,-32,9],[6.5,-32,8],[-6.5,-52,10],[7,-52,7],[0,-64,12]] as const){
      this.box(x,0.5,z,w,1,1.1,0x8a7a58); this.box(x,1.15,z,w*0.82,0.32,0.9,0x7d6e50,false) }
    this.box(0,0.06,-50.5,24,0.1,2.2,0x4e4234,false) // trench floor strip
    for(let i=0;i<5;i++){ // anti-tank hedgehogs
      const hx=-9+i*4.5
      for(const rz of[0.7,-0.7]){ const beam=this.box(hx,0.55,-44,0.16,1.7,0.16,0x3a3f42,false); beam.rotation.z=rz }
      this.colliders.push({min:new THREE.Vector3(hx-0.6,0,-44.6),max:new THREE.Vector3(hx+0.6,1.2,-43.4)}) }
    // ruined city edge: brick blocks both sides from z=-58, windows, broken roofs
    for(const side of[-1,1]) for(let i=0;i<4;i++){
      const z=-58-i*11, x=side*18, h=8+rnd()*7
      this.box(x,h/2,z,11,h,10,0x8a5a44,true,0,this.texMat(i%2?'broken_brick_wall':'damaged_plaster',3,3,0xc4b2a4))
      this.box(x,h+0.3,z,7,0.6,7,0x3d3833,false)
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<3;wn++)
        this.box(x-side*5.57,1.9+f*3,z-3+wn*3,0.14,1.6,1.15,WINDOW_GLASS,false) }
    for(let i=0;i<18;i++){ const h=9+rnd()*20; this.box(-70+i*8.4,h/2,-112-rnd()*16,7,h,7,0x6d6a63,false) } // skyline
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.5,3.1,32,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:phase59Profile(this.settings.quality).smokeOpacity,roughness:1}))
      sm.position.set(-44+i*17,18,-98-rnd()*12); this.scene.add(sm); this.smokeCols.push(sm) }
    ;[[-8,-26],[8,-58]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.6,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,14*nightLightBoost(this.night),13,1.8); fl.position.set(x,1.9,z); this.scene.add(fl); this.fireLights.push(fl) } })
    this.addPickups(MISSION01.pickups)
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,6,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,6,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,6,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,6,16)})
  }

  // ---------- Phase 7: Pavlov vicinity vertical slice (INSPIRED layout) ----------
  private buildPavlov(rnd:()=>number){
    const q=PAVLOV_SLICE.detail[this.settings.quality]
    this.scene.fog=new THREE.Fog(lookForMode(this.mission.theme,this.night).fog,lookForMode(this.mission.theme,this.night).fogNear,lookForMode(this.mission.theme,this.night).fogFar)
    const bounce=new THREE.DirectionalLight(0xffd9b0,0.55); bounce.position.set(-30,18,-60); this.scene.add(bounce)
    // main four-storey apartment block (west), broken top, balconies, windows
    const bx=-19,bz=-46,bw=13,bd=34
    this.box(bx,6,bz,bw,12,bd,0x8a5a44,true,0,this.texMat('broken_brick_wall',4,3,0xa89888))
    for(let i=0;i<9;i++) this.box(bx+ (rnd()-0.5)*8,12.3+rnd()*1.4,bz-15+i*3.8,2.4,0.8+rnd()*1.6,2.6,0x6f4c3c,false,0,this.texMat('damaged_plaster',1,1,0xbfae9c))
    for(let f=0;f<4;f++) for(let wn=0;wn<8;wn++){ const z=bz-14+wn*4, y=1.9+f*3
      const broken=rnd()<0.45
      this.box(bx+bw/2+0.07,y,z,0.14,1.7,1.25,broken?0x14181c:0x27313a,false)
      this.box(bx+bw/2+0.12,y+0.95,z,0.2,0.16,1.5,0x9a8d7a,false) // lintel
      this.box(bx+bw/2+0.12,y-0.95,z,0.24,0.14,1.5,0x8d8070,false) // sill
      if(f>0&&wn%2===0){ this.box(bx+bw/2+0.75,y-1.05,z,1.5,0.14,2.2,0x7d766c,false) // balcony slab
        this.box(bx+bw/2+1.45,y-0.55,z,0.06,0.9,2.2,0x3a3f42,false) } }
    // enterable ground-floor annex with doorway gap (east side)
    const ax=10.5,az=-58
    this.box(ax,1.6,az-4.5,5,3.2,0.5,0x7c5040,true,0,this.texMat('damaged_plaster',2,1,0xc4b2a4))
    this.box(ax,1.6,az+4.5,5,3.2,0.5,0x7c5040,true,0,this.texMat('damaged_plaster',2,1,0xc4b2a4))
    this.box(ax+2.5,1.6,az,0.5,3.2,9.5,0x6f4c3c)
    this.box(ax-2.5,1.6,az-3.2,0.5,3.2,3.4,0x8a5a44); this.box(ax-2.5,1.6,az+3.2,0.5,3.2,3.4,0x8a5a44) // doorway gap z az±1.5
    this.box(ax,3.4,az,5.6,0.35,10,0x4a4238,false) // roof slab
    this.box(ax+1,0.55,az+2.5,1.6,1.1,1.1,0x6e5b40) // interior crate cover
    // east ruined blocks + factory silhouette far end
    for(const [x,z,h] of [[22,-18,9],[23,-38,13],[21,-78,8],[-19,-84,10]] as const){
      this.box(x,h/2,z,12,h,15,0x7d766c,true,0,this.texMat('cracked_concrete_wall',3,3,0xbfb4a2))
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<4;wn++)
        this.box(x-(x>0?6.07:-6.07),1.9+f*3,z-5+wn*3.4,0.14,1.6,1.1,WINDOW_GLASS,false) }
    for(let i=0;i<4;i++){ const ch=new THREE.Mesh(new THREE.CylinderGeometry(1,1.4,24,10),this.mat(0x7a4a3c))
      ch.position.set(-18+i*12,12,-108); this.scene.add(ch) }
    for(let i=0;i<14;i++){ const h=8+rnd()*16
      this.box(-38-rnd()*14,h/2,10-i*9,10+rnd()*8,h,8,0x6d6a63,false)
      const h2=8+rnd()*16; this.box(38+rnd()*14,h2/2,6-i*9,10+rnd()*8,h2,8,0x716c62,false) }
    // square: fountain basin, craters, puddles
    const basin=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.7,0.9,18,1,true),this.texMat('cracked_concrete_wall',4,1,0xb8ac9c))
    basin.position.set(0,0.45,-24); basin.castShadow=true; this.scene.add(basin); this.solids.push(basin)
    this.colliders.push({min:new THREE.Vector3(-3.4,0,-27.4),max:new THREE.Vector3(3.4,0.95,-20.6)})
    const stub=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.6,1.7,10),this.mat(0x8d867c)); stub.position.set(0,1.2,-24); stub.rotation.z=0.18; this.scene.add(stub)
    for(const [x,z,r] of [[-6,-14,2.6],[7,-42,3.1],[-4,-63,2.4],[8,-76,2.8]] as const){
      const cr=new THREE.Mesh(new THREE.CircleGeometry(r,18),this.texMat('burned_ground_01',2,2,0x8a7c6c))
      cr.rotation.x=-Math.PI/2; cr.position.set(x,0.045,z); cr.receiveShadow=true; this.scene.add(cr) }
    for(const [x,z] of [[4,-10],[-7,-36],[6,-55]] as const){
      const pu=new THREE.Mesh(new THREE.CircleGeometry(1.7,16),new THREE.MeshStandardMaterial({color:0x39566b,roughness:0.12,metalness:0.5}))
      pu.rotation.x=-Math.PI/2; pu.position.set(x,0.05,z); this.scene.add(pu) }
    // tram rails + sleepers (instanced)
    this.box(-1.1,0.07,-45,0.14,0.1,95,0x4a4d4f,false); this.box(0.35,0.07,-45,0.14,0.1,95,0x4a4d4f,false)
    const sleeper=new THREE.InstancedMesh(new THREE.BoxGeometry(2.2,0.07,0.34),this.mat(0x4e3d2c),60)
    const M=new THREE.Matrix4()
    for(let i=0;i<60;i++){ M.makeTranslation(-0.38,0.035,2-i*1.55); sleeper.setMatrixAt(i,M) }
    sleeper.receiveShadow=true; this.scene.add(sleeper)
    // instanced rubble + bricks (visual; core piles get colliders below)
    const rub=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.4,0.55),this.texMat('rubble',1,1,0xb8aa98),q.rubble)
    const E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),Sc=new THREE.Vector3()
    for(let i=0;i<q.rubble;i++){ const side=rnd()<0.5?-1:1
      V.set(side*(6+rnd()*6.5),0.18,-4-rnd()*82); E.set(rnd()*0.7,rnd()*Math.PI,rnd()*0.7); Q.setFromEuler(E)
      const sc=0.6+rnd()*1.7; Sc.set(sc,sc*(0.5+rnd()*0.6),sc); V.y+=groundedY(0.4*Sc.y,0.35)-0.18; M.compose(V,Q,Sc); rub.setMatrixAt(i,M) }
    rub.castShadow=this.settings.quality!=='low'; rub.receiveShadow=true; this.scene.add(rub)
    const brk=new THREE.InstancedMesh(new THREE.BoxGeometry(0.26,0.09,0.13),this.mat(0x8a5140),q.bricks)
    for(let i=0;i<q.bricks;i++){ V.set((rnd()-0.5)*22,0.06,-2-rnd()*86); E.set(0,rnd()*Math.PI,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); brk.setMatrixAt(i,M) }
    brk.receiveShadow=true; this.scene.add(brk)
    for(const [x,z] of [[-10,-16],[10,-30],[-10,-50],[9,-68],[-9,-80]] as const)
      this.box(x,0.8,z,3.4,1.6,2.8,0x6b5f4e,true,0,this.texMat('rubble',1,1,0xb0a294)) // rubble pile cores (cover)
    // sandbag lines + barricade + burnt beams + lamp posts
    for(const [x,z,w] of [[-5.5,4,6],[5.5,4,6],[-5,-32,8],[5,-52,8],[0,-74,11]] as const){
      this.box(x,0.5,z,w,1,1.1,0x8a7a58); this.box(x,1.15,z,w*0.82,0.32,0.9,0x7d6e50,false) }
    for(let i=0;i<5;i++){ const beam=this.box(-8+i*4,0.7,-40+(i%2)*2,0.28,0.28,5.5,0x2e2620,false,0.5+i*0.22); beam.rotation.z=0.12 }
    for(const [x,z] of [[-8,-8],[8,-26],[-8,-48],[8,-66]] as const){
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,5.2,8),this.mat(0x33383c,0.5))
      pole.position.set(x,2.6,z); pole.rotation.z=x<0?0.06:-0.1; pole.castShadow=true; this.scene.add(pole); this.solids.push(pole)
      this.box(x+(x<0?0.8:-0.8),5.1,z,1.7,0.1,0.1,0x33383c,false)
      this.colliders.push({min:new THREE.Vector3(x-0.2,0,z-0.2),max:new THREE.Vector3(x+0.2,5,z+0.2)}) }
    // barbed-wire obstacle (posts + torus loops, quality-scaled)
    for(let i=0;i<6;i++) this.box(-10+i*4,0.6,-84,0.12,1.2,0.12,0x4e3d2c)
    const wire=new THREE.InstancedMesh(new THREE.TorusGeometry(0.42,0.02,5,14),this.mat(0x555a5e,0.45),q.wireLoops)
    for(let i=0;i<q.wireLoops;i++){ V.set(-10+ (i%20)*(20/19),0.45+Math.floor(i/20)*0.45,-84); E.set(0,Math.PI/2,0); Q.setFromEuler(E); Sc.set(1,1,1); M.compose(V,Q,Sc); wire.setMatrixAt(i,M) }
    this.scene.add(wire)
    // smoke columns (animated in loop) + burning barrels with flicker lights
    for(let i=0;i<q.smoke;i++){ const sm=new THREE.Mesh(new THREE.CylinderGeometry(1.4,3,30,8),
      new THREE.MeshStandardMaterial({color:0x3c3c3c,transparent:true,opacity:phase59Profile(this.settings.quality).smokeOpacity,roughness:1}))
      sm.position.set(-42+i*18,17,-96-rnd()*12); this.scene.add(sm); this.smokeCols.push(sm) }
    ;[[-7,-20],[8,-60]].forEach(([x,z],idx)=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.set(x,0.55,z); b.castShadow=true; this.scene.add(b); this.solids.push(b)
      this.colliders.push({min:new THREE.Vector3(x-0.45,0,z-0.45),max:new THREE.Vector3(x+0.45,1.1,z+0.45)})
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.set(x,1.6,z); this.scene.add(flame); this.smokeCols.push(flame)
      if(idx<q.fireLights){ const fl=new THREE.PointLight(0xff9a4d,14*nightLightBoost(this.night),13,1.8); fl.position.set(x,1.9,z); this.scene.add(fl); this.fireLights.push(fl) } })
    // ammo pickups (FICTIONAL gameplay spawns, walk over to collect)
    for(const pk of PAVLOV_SLICE.pickups){
      const g=new THREE.Group()
      const crate=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.5,0.6),this.mat(pk.kind==='mosin'?0x6e5b40:0x55604e))
      crate.position.y=0.28; crate.castShadow=true; g.add(crate)
      const band=new THREE.Mesh(new THREE.BoxGeometry(0.88,0.1,0.63),new THREE.MeshBasicMaterial({color:0xffd34d}))
      band.position.y=0.55; g.add(band); g.position.set(pk.x,0,pk.z); this.scene.add(g)
      this.pickups.push({mesh:g,kind:pk.kind,amount:pk.amount,taken:false,baseY:0}) }
    // boundaries
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(-13,6,16)})
    this.colliders.push({min:new THREE.Vector3(13,0,-92),max:new THREE.Vector3(14,6,16)})
    this.colliders.push({min:new THREE.Vector3(-14,0,-92),max:new THREE.Vector3(14,6,-91)})
    this.colliders.push({min:new THREE.Vector3(-14,0,15),max:new THREE.Vector3(14,6,16)})
  }

  // ---------- licensed real assets (see public/assets/ASSET_MANIFEST.md) ----------
  private async loadAssets(){
    const loader=new GLTFLoader()
    const defs:[string,string][]=[['soldier','wehrmacht_soldier'],['ruins','city_ruins'],['panzer','panzer_i'],
      ['hs129','crashed_hs129'],['barrier','concrete_road_barrier'],['crate','wooden_military_crate'],
      ['barrel','barrel_03'],['ammo','ammo_box'],['jerrycan','metal_jerrycan_green'],['cannon','cannon_01'],
      // owner-uploaded assets (Phase 12, owner instruction; licence warning in ASSET_MANIFEST)
      ['t34','t34'],['panzeriv','panzer_iv'],['pillbox','pillbox'],['rubblepile','rubble_pile'],
      ['wallbrick','wall_brick'],['carwreck','car_wreck'],['lamppost','lamppost'],['barrelfire','barrel_fire'],
      ['panzergrenadier','panzergrenadier'],['sentinel','red_star_sentinel'],
      // Phase 18 combat assets (owner uploads; teammate CC0, rest UNKNOWN)
      ['mp40','mp40'],['teammate','soviet_teammate'],['aagun','anti_aircraft_gun'],
      ['bf109','bf109'],['sovietfighter','soviet_fighter'],['mosinview','mosin_viewmodel'],
      // Phase 22: WW2 weapons pack extracts, CC-BY-4.0 J.AkioHonda
      ['ppshview','ppsh41'],['tt33view','tt33'],['mauser','mauser_c96']]
    // Phase16 release-safe: UNKNOWN-licence models are not even loaded
    const filtered=filterAssetDefs(defs,RELEASE_SAFE); this.assetsTotal=filtered.length; this.assetsLoaded=0
    await Promise.all(filtered.map(async([key,file])=>{ try{
      const gltf=await loader.loadAsync(`assets/models/${file}.glb`)
      gltf.scene.traverse(o=>{ const mm=o as THREE.Mesh; if(mm.isMesh){ mm.castShadow=true; mm.receiveShadow=true
        const mats=Array.isArray(mm.material)?mm.material:[mm.material]
        for(const mt of mats){ const std=mt as THREE.MeshStandardMaterial; if(std.isMeshStandardMaterial){ // Phase43 PBR: env response by surface roughness, no plastic paint / chrome armor
          const kind=pbrKindForName(std.name||mm.name||'',std.roughness,std.metalness) // Phase56 name-aware PBR
          const pp=pbrProfile(kind); std.envMapIntensity=pp.envMapIntensity
          if(kind==='glass'){ std.roughness=Math.min(std.roughness,0.1) }
          if(kind==='rubber'){ std.roughness=Math.max(std.roughness,0.9); std.metalness=0 }
          if(kind==='paint'){ std.roughness=Math.max(std.roughness,0.38); std.metalness=Math.min(std.metalness,0.35) }
          if(kind==='armor'){ std.roughness=Math.max(std.roughness,0.5) } } } } })
      this.templates.set(key,gltf.scene as THREE.Group)
    }catch(e){ console.warn('asset failed',file,e) } finally{ this.assetsLoaded++ } }))
    if(this.disposed) return
    console.log('ASSETS_READY',[...this.templates.keys()].join(','))
    for(const e of this.enemies) this.applySoldier(e)
    this.applySquadModels(); this.applyWeaponModels(); this.applyAAModel(); this.applyTankModel(); this.applyPlayerPlaneModel(); this.placeFlagSentries(); void this.loadVfx()
    // city ruins facades (CC-BY falk lochmann), raw span ~300m -> scale 0.035
    for(const [x,z,ry] of (this.mission.theme==='house'?[]:[[-13.2,-24,Math.PI/2],[13.2,-40,-Math.PI/2],[-13.2,-62,Math.PI/2],[13.2,-78,-Math.PI/2]] as const))
      this.placeModel('ruins',x,z,ry,0.035)
    // Panzer I wreck (CC-BY D_U) replaces procedural tank landmark
    if(this.wreckGroup&&this.templates.has('panzer')){ this.wreckGroup.visible=false
      this.placeModel('panzer',this.wreckGroup.position.x,this.wreckGroup.position.z,0.5,0.105) }
    // crashed Hs 129 (CC-BY PolyDucky) as side landmark outside play boundary
    this.placeModel('hs129',this.mission.id%2?19:-19,-38,this.mission.id%2?-0.7:0.7,6)
    // Poly Haven CC0 props along street edges (visual dressing by existing cover)
    const props:[string,number,number,number,number][]=[
      ['barrier',-10.5,-18,0.2,2.2],['barrier',10.5,-34,-0.2,2.2],['barrier',-10.5,-58,0.1,2.2],['barrier',10.5,-72,0,2.2],
      ['crate',-10.8,-26,0.4,1.0],['crate',10.8,-48,-0.3,1.0],['crate',-10.8,-70,0.2,1.0],
      ['barrel',10.8,-20,0,0.95],['barrel',-10.8,-44,0,0.95],['barrel',10.8,-64,0,0.95],
      ['ammo',-10.6,-32,0.5,0.55],['ammo',10.6,-56,-0.4,0.55],
      ['jerrycan',10.6,-28,0.8,0.5],['jerrycan',-10.6,-52,-0.6,0.5],
      ['cannon',11,-42,-0.5,3.4],['cannon',-11,-80,0.4,3.4]]
    if(this.mission.theme!=='house') for(const [k,x,z,ry,size] of props) this.placeModel(k,x,z,ry,undefined,size)
    // owner-uploaded assets in every outdoor mission (tanks/characters/props)
    // Phase16 release-safe build: original procedural replacements at the
    // same positions/footprints instead of UNKNOWN-licence models.
    if(this.mission.theme!=='house'){
      if(RELEASE_SAFE) this.placeProceduralReplacements()
      else {
        this.placeModel('t34',-9.5,-52,0.35,undefined,6.8)
        // Phase87: panzer_iv is the LIVE enemy tank now (buildTank), not a wreck
        this.placeModel('pillbox',-10,-30,0.5,undefined,3.2)
        this.placeModel('carwreck',10,-24,0.9,undefined,4.4)
        this.placeModel('rubblepile',-10.5,-44,0.3,undefined,3.4)
        this.placeModel('rubblepile',10.5,-80,1.2,undefined,3.4)
        this.placeModel('wallbrick',-10.5,-72,Math.PI/2,undefined,4.2)
        this.placeModel('lamppost',-8.5,-14,0,undefined,5.2)
        this.placeModel('lamppost',8.5,-58,0,undefined,5.2)
        this.placeModel('barrelfire',7.5,-38,0,undefined,1.15)
        // Phase18: sentinel is now Zorynka, a moving allied squad member (buildSquad)
      }
    }
  }
  // Phase 16: original procedural stand-ins for the 9 UNKNOWN-licence
  // owner uploads, same positions as the model placements above.
  // Colliders for tank/pillbox/car footprints already exist (constructor).
  private placeProceduralReplacements(){
    const add=(g:THREE.Group,x:number,z:number,ry=0)=>{ g.position.set(x,0,z); g.rotation.y=ry
      g.traverse(o=>{ o.castShadow=true; o.receiveShadow=true }); this.scene.add(g); this.solids.push(g); return g }
    const bx=(g:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material)=>{
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); g.add(m); return m }
    const tank=(hullC:number,turretC:number)=>{ const g=new THREE.Group()
      bx(g,0,0.85,0,2.9,1.15,6.6,this.mat(hullC))
      for(const sx of[-1.45,1.45]) bx(g,sx,0.45,0,0.55,0.9,6.8,this.mat(0x33302c)) // tracks
      bx(g,0,1.75,-0.3,1.9,0.75,2.7,this.mat(turretC))
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,3.8,8),this.mat(0x3a4034,0.45))
      barrel.rotation.x=Math.PI/2.15; barrel.position.set(0,1.95,-3.4); g.add(barrel); return g }
    add(tank(0x4a5a42,0x54644a),-9.5,-52,0.35)          // replaces t34
    // Phase87 release-safe: procedural live tank replaces panzer_iv (buildTank)
    { const g=new THREE.Group()                          // replaces pillbox
      bx(g,0,1.05,0,3.1,2.1,3.1,this.texMat('cracked_concrete_wall',2,1,0xbfb4a2))
      bx(g,0,2.3,0,3.5,0.4,3.5,this.mat(0x7d766c))
      bx(g,0,1.45,1.57,1.7,0.42,0.08,this.mat(0x14181c)) // firing slit
      add(g,-10,-30,0.5) }
    { const g=new THREE.Group()                          // replaces car_wreck
      bx(g,0,0.62,0,1.8,0.72,4.3,this.mat(0x4c4438))
      bx(g,0,1.18,0.25,1.65,0.62,2.1,this.mat(0x554c3e))
      bx(g,0,1.2,0.25,1.7,0.45,1.9,this.mat(0x1c2126))   // burnt cabin glass band
      for(const [wx,wz] of [[-0.85,-1.45],[0.85,-1.45],[-0.85,1.45],[0.85,1.45]] as const){
        const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.36,0.18,12),this.mat(0x222222))
        wheel.rotation.z=Math.PI/2; wheel.position.set(wx,0.36,wz); g.add(wheel) }
      add(g,10,-24,0.9) }
    const rubblePile=(x:number,z:number,ry:number)=>{ const g=new THREE.Group()
      const rnd=seeded(Math.round(-z))
      for(let i=0;i<14;i++){ const m=bx(g,(rnd()-0.5)*2.4,0.25+rnd()*0.7,(rnd()-0.5)*2.4,
        0.5+rnd()*0.9,0.35+rnd()*0.5,0.5+rnd()*0.9,this.texMat('rubble',1,1,0xb0a294))
        m.rotation.set(rnd()*0.6,rnd()*Math.PI,rnd()*0.6) }
      add(g,x,z,ry) }
    rubblePile(-10.5,-44,0.3); rubblePile(10.5,-80,1.2)  // replaces rubble_pile x2
    { const g=new THREE.Group()                          // replaces wall_brick
      bx(g,0,1.35,0,4.2,2.7,0.45,this.texMat('broken_brick_wall',2,1,0xc0aa96))
      bx(g,-1.2,3,0,1.6,0.6,0.45,this.texMat('broken_brick_wall',1,1,0xb8a294)) // broken top
      add(g,-10.5,-72,Math.PI/2) }
    const lamppost=(x:number,z:number)=>{ const g=new THREE.Group()
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,5.2,8),this.mat(0x33383c,0.5))
      pole.position.y=2.6; pole.rotation.z=x<0?0.05:-0.08; g.add(pole)
      bx(g,x<0?0.8:-0.8,5.15,0,1.7,0.1,0.1,this.mat(0x33383c,0.5))
      bx(g,x<0?1.55:-1.55,5,0,0.42,0.22,0.42,this.mat(0x2c3844,0.4)) // lamp head
      add(g,x,z) }
    lamppost(-8.5,-14); lamppost(8.5,-58)                // replaces lamppost x2
    { const g=new THREE.Group()                          // replaces barrel_fire
      const b=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,1.1,10),this.mat(0x4c4238))
      b.position.y=0.55; g.add(b)
      const flame=new THREE.Mesh(new THREE.ConeGeometry(0.34,1.1,8),
        new THREE.MeshBasicMaterial({color:0xff8a3c,transparent:true,opacity:0.85}))
      flame.position.y=1.6; g.add(flame); this.smokeCols.push(flame)
      add(g,7.5,-38) }
    { // replaces red_star_sentinel: procedural Soviet guard (original)
      const g=new THREE.Group(); const uni=this.mat(0x5c6248), dark=this.mat(0x474d38), skin=this.mat(0xc9a17c,0.8)
      bx(g,0,0.4,0,0.42,0.8,0.26,dark); bx(g,0,1.14,0,0.52,0.68,0.3,uni)
      bx(g,0,0.86,0,0.54,0.12,0.32,this.mat(0x2e2a22))
      const head=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,10),skin); head.position.y=1.68; g.add(head)
      const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.21,14,8,0,Math.PI*2,0,Math.PI/1.9),this.mat(0x4a5540,0.6))
      helmet.position.y=1.72; g.add(helmet)
      bx(g,0,1.3,0.2,0.34,0.34,0.05,this.mat(0x9a3324))   // red chest plate (original marking)
      bx(g,-0.18,1.28,-0.28,0.12,0.12,0.5,uni); bx(g,0.3,1.26,-0.16,0.12,0.12,0.42,uni) // arms to rifle
      bx(g,0.18,1.32,-0.3,0.05,0.08,1.05,this.mat(0x5e4028,0.8))
      add(g,3.6,6.5,Math.PI) }
  }
  private placeModel(key:string,x:number,z:number,ry:number,scale?:number,targetSize?:number){
    const tpl=this.templates.get(key); if(!tpl) return
    const obj=tpl.clone(true); obj.rotation.y=ry
    if(scale!==undefined) obj.scale.setScalar(scale)
    else if(targetSize){ const b=new THREE.Box3().setFromObject(obj); const s=new THREE.Vector3(); b.getSize(s)
      obj.scale.setScalar(targetSize/Math.max(s.x,s.y,s.z,0.001)) }
    obj.position.set(x,0,z); obj.updateMatrixWorld(true)
    const b=new THREE.Box3().setFromObject(obj); obj.position.y-=b.min.y
    this.scene.add(obj); this.solids.push(obj); this.mergeModelMeshes(obj) // Phase16 draw calls
  }
  // Phase 22: real held gun from the CC-BY weapons pack, bbox-centred,
  // pack +X barrel rotated to face the character's forward (+Z local).
  private heldGun(key:string,len:number):THREE.Group|null{
    const tpl=this.templates.get(key); if(!tpl) return null
    const gun=tpl.clone(true)
    const b=new THREE.Box3().setFromObject(gun); const sz=new THREE.Vector3(); b.getSize(sz)
    gun.scale.setScalar(len/Math.max(sz.x,sz.y,sz.z,0.001)); gun.rotation.y=-Math.PI/2
    gun.updateMatrixWorld(true)
    const b2=new THREE.Box3().setFromObject(gun); const c=new THREE.Vector3(); b2.getCenter(c)
    gun.position.set(-c.x,-c.y,-c.z)
    const holder=new THREE.Group(); holder.add(gun); this.mergeModelMeshes(gun); return holder
  }
  private applySoldier(e:Enemy){
    const variant=e.group.userData.variant===1&&this.templates.has('panzergrenadier')
    const tpl=variant?this.templates.get('panzergrenadier'):undefined // Phase41: wehrmacht model is unrigged A-pose, cannot hold rifle; procedural pose reads better
    if(!tpl||e.group.userData.realModel) return
    e.group.userData.realModel=true; e.legL=undefined; e.legR=undefined // procedural legs replaced by model
    for(const c of [...e.group.children]) if(c!==e.rifle) e.group.remove(c)
    const model=tpl.clone(true)
    if(variant){ const b=new THREE.Box3().setFromObject(model); const h=Math.max(b.max.y-b.min.y,0.001)
      const sc=1.82/h; model.scale.setScalar(sc); model.position.y=-b.min.y*sc; model.rotation.y=Math.PI }
    else { // raw model 2.0m centred, faces +Z (toward player under lookAt); scale to 1.8m, feet at y=0
      model.scale.setScalar(0.9); model.position.y=0.9 }
    const clonedMats=new Map<string,THREE.Material>()
    model.traverse(o=>{ const mm=o as THREE.Mesh; if(mm.isMesh&&!Array.isArray(mm.material)){
      let mt=clonedMats.get(mm.material.uuid)
      if(!mt){ mt=(mm.material as THREE.MeshStandardMaterial).clone()
        if((mt as THREE.MeshStandardMaterial).emissive) (mt as THREE.MeshStandardMaterial).emissive.setHex(0x1c1c1c)
        clonedMats.set(mm.material.uuid,mt) }
      mm.material=mt } })
    e.group.add(model); this.mergeModelMeshes(model) // Phase16 draw calls
    // Phase87 detail overlay on the uploaded model: armband + canister
    const band=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,0.14,10),this.mat(0xa02318,0.8))
    band.position.set(-0.3,1.32,0.18); band.rotation.z=0.4; e.group.add(band)
    const can=new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.3,10),this.mat(0x4e5548,0.55))
    can.position.set(0.14,1.0,-0.26); e.group.add(can)
    e.rifle.rotation.y=Math.PI; e.rifle.position.set(0.18,1.32,0.28)
    // Phase18: panzergrenadier carries the uploaded MP40 model
    if(variant&&this.templates.has('mp40')&&!e.group.userData.mp40){
      e.group.userData.mp40=true; e.rifle.visible=false
      const gun=this.templates.get('mp40')!.clone(true)
      const b=new THREE.Box3().setFromObject(gun); const sz=new THREE.Vector3(); b.getSize(sz)
      gun.scale.setScalar(0.62/Math.max(sz.x,sz.y,sz.z,0.001))
      gun.position.set(0.16,1.3,0.34); gun.rotation.y=Math.PI; e.group.add(gun); this.mergeModelMeshes(gun) }
    // Phase22: officer carries a Mauser C96 (CC-BY pack) instead of rifle
    if(e.role==='officer'&&!e.group.userData.mauser){
      const gun=this.heldGun('mauser',0.42)
      if(gun){ e.group.userData.mauser=true; e.rifle.visible=false
        gun.position.set(0.2,1.28,0.36); e.group.add(gun) } }
  }

  // Phase87: rounded hands gripping the gun — scaled-sphere palm,
  // 3-segment capsule fingers curled around grip/forestock with
  // knuckle spheres, capsule thumb + wrist, sleeved forearm. No
  // blocky skin box (removed below); hands sit low so they never
  // block the sights.
  private addHands(parent:THREE.Group,foreZ:number,gripZ:number){
    const hp=handProfile(); const skin=new THREE.MeshStandardMaterial({color:hp.skin,roughness:0.62})
    const sleeve=new THREE.MeshStandardMaterial({color:0x5c6248,roughness:0.95}), cuff=new THREE.MeshStandardMaterial({color:0x474d38,roughness:0.95})
    const cap=(r:number,len:number)=>new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,10),skin)
    const hand=(x:number,y:number,z:number,grip:boolean)=>{
      const h=new THREE.Group(); h.position.set(x,y,z); h.rotation.x=grip?0.5:0.25
      const palm=new THREE.Mesh(new THREE.SphereGeometry(0.052*hp.scale,16,12),skin)
      palm.scale.set(0.78,0.45,1.2); h.add(palm)
      // four fingers curling over/under the wood: base segment angled
      // down, middle + tip wrapping back toward the palm
      for(let i=0;i<4;i++){ const fx=(-0.033+i*0.022)*hp.scale, fl=(0.85+((i===1||i===2)?0.25:0))*hp.scale
        const base=cap(0.0105*hp.scale,0.028*fl); base.position.set(fx,-0.016,-0.038); base.rotation.x=2.25; h.add(base)
        const knuckle=new THREE.Mesh(new THREE.SphereGeometry(0.0115*hp.scale,10,8),skin)
        knuckle.position.set(fx,-0.038,-0.058); h.add(knuckle)
        const mid=cap(0.0095*hp.scale,0.024*fl); mid.position.set(fx,-0.045,-0.038); mid.rotation.x=1.15; h.add(mid)
        const tip=cap(0.0085*hp.scale,0.018*fl); tip.position.set(fx,-0.034,-0.014); tip.rotation.x=0.35; h.add(tip) }
      const thumb=cap(0.011*hp.scale,0.034*hp.scale)
      thumb.position.set(grip?-0.04:0.042,-0.004,-0.03); thumb.rotation.set(0.7,0,grip?0.85:-0.85); h.add(thumb)
      const wrist=cap(0.026*hp.scale,0.045*hp.scale)
      wrist.position.set(0,-0.02,0.062); wrist.rotation.x=1.15; h.add(wrist)
      parent.add(h); return h }
    const arm=(x:number,y:number,z:number,rz:number,rx:number)=>{
      const a=new THREE.Group(); a.position.set(x,y,z); a.rotation.set(rx,0,rz)
      const fore=new THREE.Mesh(new THREE.CylinderGeometry(hp.foreRadius,hp.foreRadius*1.3,hp.foreLen,14),sleeve)
      fore.position.y=-0.24; a.add(fore)
      const cf=new THREE.Mesh(new THREE.CylinderGeometry(hp.foreRadius*1.12,hp.foreRadius*1.18,0.09,14),cuff)
      cf.position.y=-0.045; a.add(cf); parent.add(a) }
    hand(-0.015,-0.052,foreZ,false)               // left hand under forestock, fingers wrap up
    arm(-0.05,-0.12,foreZ+0.16,0.35,0.38)
    hand(0.04,-0.075,gripZ,true)                  // right hand wrapped on the grip
    arm(0.1,-0.14,gripZ+0.15,-0.38,0.42)
  }
  private buildViewmodel(){
    const wood=this.mat(0x5a3c24,0.75), steel=this.mat(0x2e3236,0.45)
    const mk=(parent:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{
      const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); q.position.set(x,y,z); parent.add(q); return q }
    // Mosin
    const mosin=new THREE.Group(); mosin.name='mosin'
    mk(mosin,0,-0.01,-0.25,0.045,0.075,0.95,wood); mk(mosin,0,0.045,-0.72,0.03,0.03,0.5,steel)
    mk(mosin,0,-0.07,0.18,0.05,0.14,0.3,wood); mk(mosin,0.05,0.02,-0.05,0.1,0.025,0.025,steel)
    mk(mosin,0,0.09,-0.88,0.012,0.07,0.012,steel)
    this.addHands(mosin,-0.55,0.14);
    // PPSh
    const ppsh=new THREE.Group(); ppsh.name='ppsh'
    mk(ppsh,0,0,-0.2,0.06,0.1,0.8,wood); mk(ppsh,0,0.04,-0.62,0.045,0.06,0.34,steel)
    const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.11,0.055,18),steel)
    drum.rotation.z=Math.PI/2; drum.position.set(0,-0.14,-0.18); ppsh.add(drum)
    mk(ppsh,0,-0.09,0.22,0.05,0.15,0.26,wood); mk(ppsh,0,0.1,-0.72,0.012,0.06,0.012,steel)
    this.addHands(ppsh,-0.42,0.12);
    ppsh.visible=false
    const mp40=new THREE.Group(); mp40.name='mp40'
    mk(mp40,0,0,-0.18,0.05,0.09,0.72,steel); mk(mp40,0,-0.16,-0.3,0.04,0.24,0.07,steel)
    mk(mp40,0,-0.08,0.2,0.045,0.13,0.22,wood); mk(mp40,0,0.08,-0.52,0.012,0.06,0.012,steel)
    this.addHands(mp40,-0.3,0.12);
    mp40.visible=false
    const tt33=new THREE.Group(); tt33.name='tt33'
    mk(tt33,0,0,-0.12,0.04,0.06,0.34,steel); mk(tt33,0,-0.09,0.03,0.04,0.14,0.07,wood)
    mk(tt33,0,0.05,-0.26,0.01,0.045,0.01,steel)
    this.addHands(tt33,0.02,0.05);
    tt33.visible=false
    const c96=new THREE.Group(); c96.name='c96'
    mk(c96,0,0,-0.14,0.04,0.055,0.38,steel); mk(c96,0,-0.1,0.05,0.04,0.16,0.07,wood)
    mk(c96,0,0.05,-0.3,0.01,0.045,0.01,steel)
    this.addHands(c96,0.03,0.06);
    c96.visible=false

    // Phase39 procedural detail so fallback guns read as guns:
    // round barrels, bolt handles, curved mags, trigger guards, sights.
    const cyl=(parent:THREE.Group,x:number,y:number,z:number,r:number,len:number,m:THREE.Material,rx=Math.PI/2)=>{
      const c=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,12),m); c.position.set(x,y,z); c.rotation.x=rx; parent.add(c); return c }
    cyl(mosin,0,0.055,-0.78,0.016,0.62,steel); cyl(mosin,0.055,0.03,-0.02,0.013,0.09,steel,0)
    mk(mosin,0,-0.075,-0.12,0.045,0.09,0.16,steel) // magazine
    const tg1=new THREE.Mesh(new THREE.TorusGeometry(0.035,0.008,8,16,Math.PI),steel)
    tg1.position.set(0,-0.06,0.05); tg1.rotation.z=Math.PI; mosin.add(tg1)
    cyl(ppsh,0,0.05,-0.66,0.02,0.4,steel)
    for(let i=0;i<5;i++) mk(ppsh,0,0.075,-0.52-i*0.07,0.05,0.03,0.03,steel) // shroud slots
    cyl(mp40,0,0.03,-0.55,0.017,0.3,steel); mk(mp40,0,-0.2,-0.3,0.045,0.1,0.08,steel)
    cyl(tt33,0,0.01,-0.14,0.02,0.36,steel); mk(tt33,0,-0.02,-0.05,0.045,0.05,0.2,steel)
    cyl(c96,0,0.01,-0.16,0.018,0.4,steel); mk(c96,0,-0.05,-0.12,0.04,0.09,0.12,steel)
    this.viewmodel.add(mosin,ppsh,mp40,tt33,c96); this.viewmodel.scale.setScalar(viewmodelScale()); this.viewmodel.position.set(0.2,-0.2,-0.5)
    this.camera.add(this.viewmodel); this.scene.add(this.camera)
    this.muzzle.position.set(0.24,-0.16,-1.5); this.camera.add(this.muzzle)
    const vl=viewmodelLights(); const fill=new THREE.PointLight(0xffe8d0,vl.fill,2.6); fill.position.set(-0.3,0.3,-0.2); this.camera.add(fill) // Phase24 viewmodel fill
    const rim=new THREE.PointLight(0xbdd4e8,vl.rim,2.2); rim.position.set(0.45,0.35,-0.9); this.camera.add(rim) // Phase24 cool rim
  }
  private switchWeapon(i:number){ if(this.inAA||this.inAT||this.inPlane||i===this.weaponIdx||this.switchTo>=0) return
    if(this.reloadT>0) this.reloadT=0 // Phase35: switching cancels reload (no ammo gained)
    this.switchFrom=this.weaponIdx; this.switchTo=i; this.switchT=0; this.ads=false; this.audio.switchWeapon() }
  private applySwitchSwap(){ this.weaponIdx=this.switchTo
    this.viewmodel.children.forEach((c,idx)=>c.visible=idx===this.weaponIdx); this.fireCd=Math.max(this.fireCd,0.18) }
  private startReload(){ const w=WEAPONS[this.weaponIdx]
    if(!canStartReload(this.reloadT>0,this.ammo[this.weaponIdx],w.mag,this.reserve[this.weaponIdx])) return
    this.reloadT=w.reloadTime; this.reloadStageSeen='start'; this.reloadRecorded=this.audio.weaponReload(w.id); if(!this.reloadRecorded) this.audio.reload() }

  /** Leg swing + body roll from real speed; uploaded-model actors have
   * no leg pivots, so they get bob/roll only (never a frozen slide). */
  private applyWalkPose(group:THREE.Group,legL:THREE.Object3D|undefined,legR:THREE.Object3D|undefined,stride:number,speed:number){
    const pose=walkPose(stride,speed)
    if(legL&&legL.parent===group) legL.rotation.x=pose.legSwing
    if(legR&&legR.parent===group) legR.rotation.x=-pose.legSwing
    group.rotation.z=pose.roll
    return pose
  }
  private makeSoldier():Enemy{
    const g=new THREE.Group(); const uni=this.mat(0x4e5548), dark=this.mat(0x39402f), skin=this.mat(0xc9a17c,0.8)
    const legPivots:THREE.Group[]=[]
    for(const lx of[-0.12,0.12]){ const pivot=new THREE.Group(); pivot.position.set(lx,0.84,0) // hip pivot: leg swing
      const leg=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.82,0.2),dark); leg.position.y=-0.41; pivot.add(leg)
      const boot=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.12,0.3),this.mat(0x2a241c,0.7)); boot.position.set(0,-0.78,-0.04); pivot.add(boot)
      g.add(pivot); legPivots.push(pivot) }
    for(const px of[-0.16,0,0.16]){ const pouch=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.16,0.07),this.mat(0x5c5a44)); pouch.position.set(px,0.98,-0.19); g.add(pouch) }
    const torso=new THREE.Mesh(new THREE.BoxGeometry(0.52,0.68,0.3),uni); torso.position.y=1.14; g.add(torso)
    const belt=new THREE.Mesh(new THREE.BoxGeometry(0.54,0.12,0.32),this.mat(0x2e2a22)); belt.position.y=0.86; g.add(belt)
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,10),skin); head.position.y=1.68; g.add(head)
    const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.21,14,8,0,Math.PI*2,0,Math.PI/1.9),this.mat(0x3f4638,0.6))
    helmet.position.y=1.72; g.add(helmet)
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.25,0.03,16),this.mat(0x3f4638,0.6)); brim.position.y=1.74; g.add(brim)
    const pack=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.5,0.18),this.mat(0x5c5a44)); pack.position.set(0,1.18,0.24); g.add(pack)
    const rifle=new THREE.Group()
    const rb=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.08,1.05),this.mat(0x5e4028,0.8)); rifle.add(rb)
    const rbar=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.5,6),this.mat(0x2e3236,0.4))
    rbar.rotation.x=Math.PI/2; rbar.position.set(0,0.04,-0.7); rifle.add(rbar)
    rifle.position.set(0.14,1.3,-0.32); rifle.rotation.set(-0.08,0.18,0); g.add(rifle)
    const armL=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.12,0.62),uni); armL.position.set(-0.1,1.24,-0.38); armL.rotation.set(0.25,0.35,0); g.add(armL)
    const armR=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.12,0.5),uni); armR.position.set(0.3,1.22,-0.22); armR.rotation.set(0.35,-0.2,0); g.add(armR)
    for(const [hx,hy,hz] of [[0.08,1.28,-0.62],[0.2,1.18,-0.3]] as const){ const hd=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),skin); hd.position.set(hx,hy,hz); g.add(hd) }
    // Phase87 enemy detail: red armband w/ white disc, collar tabs,
    // shoulder boards, gas-mask canister, bread bag, entrenching tool
    const band=new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.085,0.13,10),this.mat(0xa02318,0.8))
    band.position.set(-0.24,1.3,-0.3); band.rotation.set(0.25,0.35,0.5); g.add(band)
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(0.038,0.038,0.02,10),this.mat(0xe8e2d4,0.8))
    disc.position.set(-0.3,1.32,-0.34); disc.rotation.set(1.2,0.35,0.5); g.add(disc)
    for(const sx of[-0.14,0.14]){ const tab=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.05,0.02),this.mat(0x8a3324,0.8))
      tab.position.set(sx,1.44,-0.16); g.add(tab)
      const board=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.03,0.07),this.mat(0x6b6250,0.8))
      board.position.set(sx*1.7,1.5,0); g.add(board) }
    const can=new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.3,10),this.mat(0x4e5548,0.55))
    can.position.set(0.16,1.02,0.3); can.rotation.z=0.25; g.add(can) // gas-mask canister
    const bag=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.26,0.1),this.mat(0x7a6e52,0.9))
    bag.position.set(-0.2,0.82,0.2); g.add(bag) // bread bag
    const tool=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.42,0.03),this.mat(0x5e4028,0.8))
    tool.position.set(0.28,0.72,0.12); tool.rotation.z=0.15; g.add(tool) // entrenching tool
    g.traverse(o=>{o.castShadow=true})
    const e:Enemy={group:g,hp:100,state:'patrol',shootCd:rand(0.8,2),strafeDir:1,strafeT:0,home:new THREE.Vector3(),walkPhase:rand(0,6),rifle,burst:{burstLeft:3,cd:rand(0.8,2),reloading:0},coverT:rand(2,5),flinch:0,variant:0,role:'rifleman',velX:0,velZ:0,stride:rand(0,6),flinchSm:0,legL:legPivots[0],legR:legPivots[1]}
    g.userData.enemy=e; return e
  }
  private spawnObjectiveEnemies(){
    const o=this.mission.objectives[this.objectiveIdx]; if(!o) return
    for(let i=0;i<o.enemies;i++){ const e=this.makeSoldier()
      const anchor=this.mission.id===1?MISSION01.enemySpawns[this.objectiveIdx]?.[i]:this.mission.id===2?MISSION02.enemySpawns[this.objectiveIdx]?.[i]:this.mission.id===3?MISSION03.enemySpawns[this.objectiveIdx]?.[i]:this.mission.id===4?MISSION04.enemySpawns[this.objectiveIdx]?.[i]:this.mission.id===5?MISSION05.enemySpawns[this.objectiveIdx]?.[i]:this.mission.id===6?MISSION06.enemySpawns[this.objectiveIdx]?.[i]:this.mission.id===8?MISSION08.enemySpawns[this.objectiveIdx]?.[i]:undefined
      if(anchor) e.group.position.set(anchor.x,(anchor as {y?:number}).y??0,anchor.z)
      else { const enc=encounterFor(this.mission.id,this.objectiveIdx); e.group.position.set(clamp(o.x+rand(-enc.spread,enc.spread),-11,11),0,o.z+rand(-7,5)) }
      { const [px,pz]=pushOutOfBoxes(e.group.position.x,e.group.position.z,this.colliderBoxes(),0.4,0.35,e.group.position.y); e.group.position.x=px; e.group.position.z=pz } e.home.copy(e.group.position); e.variant=i%2; e.group.userData.variant=i%2
      e.role=roleForEncounter(this.mission.id,this.objectiveIdx,i,o.enemies); const rd=ENEMY_ROLES[e.role]
      e.hp=scaledEnemyHp(rd.hp,this.difficulty); e.state=encounterFor(this.mission.id,this.objectiveIdx).initialState; e.variant=enemyModelFor(e.role,i)==='panzergrenadier'?1:0; e.group.userData.variant=e.variant; e.burst.burstLeft=rd.burst
      { const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.19,0.1,10),this.mat(rd.cap,0.6)); cap.position.y=1.86; e.group.add(cap)
        const band=new THREE.Mesh(new THREE.BoxGeometry(0.56,0.09,0.34),this.mat(rd.armband,0.7)); band.position.y=1.32; e.group.add(band)
        if(e.role==='marksman'){ const scope=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.22,8),this.mat(0x1c1e20,0.4)); scope.rotation.x=Math.PI/2; scope.position.set(0.18,1.48,-0.35); e.group.add(scope) }
        if(e.role==='officer'){ const bin=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.12,0.1),this.mat(0x22261f,0.5)); bin.position.set(0,1.28,-0.22); e.group.add(bin) } } this.scene.add(e.group); this.enemies.push(e); this.applySoldier(e) }
  }
  private burst(pos:THREE.Vector3,color:number,count:number,speed:number,life=0.6,size=0.06){
    const geo=new THREE.BufferGeometry(); const arr=new Float32Array(count*3); const v=new Float32Array(count*3)
    for(let i=0;i<count;i++){ arr.set([pos.x,pos.y,pos.z],i*3)
      v.set([rand(-1,1)*speed,rand(0.2,1.4)*speed,rand(-1,1)*speed],i*3) }
    geo.setAttribute('position',new THREE.BufferAttribute(arr,3))
    const p=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity:0.95}))
    this.scene.add(p); this.particles.push({p,v,life})
    while(this.particles.length>260){ const old=this.particles.shift()!; this.scene.remove(old.p); old.p.geometry.dispose(); (old.p.material as THREE.Material).dispose() } }
  private tracer(from:THREE.Vector3,to:THREE.Vector3,color=0xffd98a){
    const geo=new THREE.BufferGeometry().setFromPoints([from,to])
    const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:0.85}))
    this.scene.add(line); this.tracers.push({line,life:0.07})
    while(this.tracers.length>90){ const old=this.tracers.shift()!; this.scene.remove(old.line); old.line.geometry.dispose(); (old.line.material as THREE.Material).dispose() } }

  private shoot(){
    const w=WEAPONS[this.weaponIdx]
    const dry=dryFireAction(this.ammo[this.weaponIdx],this.reserve[this.weaponIdx])
    if(dry!=='fire'){ this.audio.dry(); this.fireCd=dry==='reload'?0.3:0.65
      if(dry==='reload') this.startReload()
      else { this.notice='No reserve ammo — find an ammo crate (gold ring, E)'; this.noticeT=3 }
      if(!WEAPONS[this.weaponIdx].auto) this.mouseDown=false
      return }
    this.ammo[this.weaponIdx]--; this.fireCd=w.fireInterval; if(!this.audio.weaponShot(w.id)) this.audio.shot(this.weaponIdx===0); this.muzzleFlashSprite()
    const feel=WEAPON_FEEL[w.id]; this.recoilVel+=feel.recoilKick*(this.ads?0.55:1)*3.2; this.recoilSide+=rand(-1,1)*feel.recoilSide*0.12; this.muzzle.intensity=26
    this.ejectCasing()
    const dir=new THREE.Vector3(); this.camera.getWorldDirection(dir)
    const sprinting=this.keys.has('ShiftLeft')&&!this.crouch&&!this.ads
    const movingNow=['KeyW','KeyA','KeyS','KeyD'].some(k=>this.keys.has(k))
    const spread=w.spread*spreadFactor(this.ads,this.crouch,sprinting,movingNow)
    dir.x+=rand(-spread,spread); dir.y+=rand(-spread,spread); dir.z+=rand(-spread,spread); dir.normalize()
    const origin=this.camera.position.clone()
    const ray=new THREE.Raycaster(origin,dir,0.1,220)
    const targets:THREE.Object3D[]=[...this.solids]
    for(const e of this.enemies) if(e.state!=='dead') targets.push(e.group)
    const hits=ray.intersectObjects(targets,true)
    { // Phase87 personal guns chip the tank / sting the plane
      const src:DamageSource=w.id==='mosin'?'rifle':(w.id==='tt33'||w.id==='c96')?'pistol':'smg'
      if(this.tankAlive&&this.tank){ const t=this.raySphere(origin,dir,this.tank.position.clone().add(new THREE.Vector3(0,1.4,0)),2.7)
        if(t!==null){ this.tracer(origin.clone(),origin.clone().add(dir.clone().multiplyScalar(t)))
          this.damageTank(gunDamage(src,'tank'),origin.clone().add(dir.clone().multiplyScalar(t))); return } }
      if(this.plane&&this.planeState.state!=='gone'&&this.planeState.state!=='crashing'){
        const t=this.raySphere(origin,dir,this.plane.position,3.2)
        if(t!==null){ this.damageEnemyPlane(gunDamage(src,'plane')); return } } }
    const envDist=this.physicsReady?this.physics.raycastEnv(origin,dir):null
    const muzzleWorld=new THREE.Vector3(); this.muzzle.getWorldPosition(muzzleWorld)
    if(hits.length){ const h=hits[0]; this.tracer(muzzleWorld,h.point)
      let obj:THREE.Object3D|null=h.object; let enemy:Enemy|undefined
      while(obj){ if(obj.userData.enemy){ enemy=obj.userData.enemy as Enemy; break } obj=obj.parent }
      if(enemy&&enemy.state!=='dead'&&!shotBlockedByEnv(envDist,h.distance)){ const head=h.point.y>enemy.group.position.y+1.5
        enemy.hp-=damageFalloff(w.damage,h.distance)*(head?2:1); enemy.state='combat'; enemy.flinch=0.28; enemy.burst.cd=Math.max(enemy.burst.cd,0.35)
        this.burst(h.point,0x8a1f1f,10,1.6,0.5); this.hitmark=hitmarkDuration(false); this.audio.hit()
        if(enemy.hp<=0) this.killEnemy(enemy)
      } else { this.burst(h.point,0xcbb98a,12,2.0,0.7); this.impactSpark(h.point) }
    } else this.tracer(muzzleWorld,origin.clone().add(dir.multiplyScalar(120)))
  }
  private ejectCasing(){ const pos=new THREE.Vector3(); this.muzzle.getWorldPosition(pos); this.burst(pos,0xd8b25e,1,0.7,0.45,0.035) }
  private impactSpark(pos:THREE.Vector3){ this.sheetSprite('hit-spark',3,3,pos.clone(),0.5,30,9/30) }
  private killEnemy(e:Enemy){ if(e.state==='dead') return // Phase35: no double-kill counting
    e.state='dead'; e.velX=0; e.velZ=0; this.kills++; this.hitmark=hitmarkDuration(true); this.audio.thud(); this.audio.killConfirm()
    // fall is damped in updateEnemies (no instant corpse snap)
    this.burst(e.group.position.clone().add(new THREE.Vector3(0,0.6,0)),0x9a8a70,16,2.2,0.8) }

  private colliderBoxes(){ if(!this.boxesCache) this.boxesCache=this.colliders.filter(c=>c.rx===undefined).map(c=>({minX:c.min.x,maxX:c.max.x,minZ:c.min.z,maxZ:c.max.z,maxY:c.max.y,minY:c.min.y})); return this.boxesCache } // Phase42 cached, was allocating per enemy per frame
  private collide(p:THREE.Vector3,r=0.45){
    for(const c of this.colliders){
      if(p.x>c.min.x-r&&p.x<c.max.x+r&&p.z>c.min.z-r&&p.z<c.max.z+r&&p.y-1.6<c.max.y&&p.y>c.min.y){
        const dxl=p.x-(c.min.x-r),dxr=(c.max.x+r)-p.x,dzl=p.z-(c.min.z-r),dzr=(c.max.z+r)-p.z
        const m=Math.min(dxl,dxr,dzl,dzr)
        if(m===dxl)p.x=c.min.x-r; else if(m===dxr)p.x=c.max.x+r; else if(m===dzl)p.z=c.min.z-r; else p.z=c.max.z+r } } }
  private losBlocked(from:THREE.Vector3,to:THREE.Vector3){
    if(!losClear(from,to,this.colliderBoxes())) return true
    const dir=to.clone().sub(from); const dist=dir.length()
    if(dist<1.2) return false
    const ray=new THREE.Raycaster(from,dir.normalize(),0.3,dist-0.6)
    return ray.intersectObjects(this.solids,false).length>0 }

  private updatePlayer(dt:number){
    if(this.inPlane){ this.health=Math.min(100,this.health+dt*DIFFICULTIES[this.difficulty].playerRegen); return }
    const wantCrouch=this.keys.has('ControlLeft')||this.keys.has('ControlRight')
    this.crouch=this.physics.setCrouch(wantCrouch)
    const sprint=this.keys.has('ShiftLeft')&&!this.crouch&&!this.ads
    const speed=this.crouch?SPEEDS.crouch:sprint?SPEEDS.sprint:this.ads?1.6:SPEEDS.walk
    const fwd=new THREE.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw))
    const right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw))
    const move=new THREE.Vector3()
    if(this.keys.has('KeyW'))move.add(fwd); if(this.keys.has('KeyS'))move.sub(fwd)
    if(this.keys.has('KeyD'))move.add(right); if(this.keys.has('KeyA'))move.sub(right)
    if(this.inAA||this.inAT) move.set(0,0,0)
    const moving=move.lengthSq()>0
    if(moving) move.normalize().multiplyScalar(speed)
    // damped horizontal velocity: no instant start/stop/direction snap;
    // grounded stays responsive, airborne keeps momentum
    this.moveVel=dampVec2(this.moveVel,{x:move.x,z:move.z},
      this.grounded?SMOOTH.playerVelGround:SMOOTH.playerVelAir,dt)
    let jumped=false; const jumpPressed=this.jumpEdge.update(this.keys.has('Space'))
    this.physics.advance(dt,()=>{
      this.physics.setMoveVelocity(this.moveVel.x,this.moveVel.z)
      if(jumpPressed&&!jumped){ jumped=this.physics.jump() } })
    // render position interpolated between the last two 60Hz physics
    // steps (accumulator alpha) — smooth at 30Hz and 144Hz alike; the
    // old alpha=dt/(steps*step) alternated lag/no-lag and juddered
    const ip=interpPos(this.physics.prevPos(),this.physics.pos(),this.physics.interpAlpha())
    this.eyeOffSm=damp(this.eyeOffSm,this.crouch?0.65:0.72,SMOOTH.eye,dt) // crouch eye glide, no snap
    this.pos.set(ip.x,ip.y+this.eyeOffSm,ip.z)
    this.grounded=this.physics.grounded()
    const vy=this.physics.vel().y
    if(this.grounded&&!this.wasGrounded&&this.prevVelY<-2.5)
      this.landDip=Math.min(0.14,-this.prevVelY*0.02) // landing cushion
    this.landDip=damp(this.landDip,0,SMOOTH.landDip,dt)
    this.wasGrounded=this.grounded; this.prevVelY=vy
    const speedActual=Math.hypot(this.moveVel.x,this.moveVel.z)
    if(speedActual>0.8&&this.grounded){ this.stepT-=dt*(0.7+speedActual*0.18); if(this.stepT<=0){ this.audio.step(sprint); this.stepT=0.42 } }
    const rs=stepRecoil(this.recoil,this.recoilVel,dt,WEAPON_FEEL[WEAPONS[this.weaponIdx].id].recover); this.recoil=rs.offset; this.recoilVel=rs.vel; this.recoilSide=damp(this.recoilSide,0,7,dt)
    // walk bob: stride phase from real speed, amplitude eases in/out
    // (no pop on start/stop), subtle on camera, fuller on viewmodel
    this.bobAmp=damp(this.bobAmp,this.grounded?Math.min(1,speedActual/SPEEDS.sprint):0,SMOOTH.bobAmp,dt)
    if(this.grounded) this.bobPhase=strideAdvance(this.bobPhase,speedActual,dt)
    const feel=WEAPON_FEEL[WEAPONS[this.weaponIdx].id]
    const bob=Math.sin(this.bobPhase)*0.032*this.bobAmp*feel.bob
    const bobX=Math.cos(this.bobPhase*0.5)*0.012*this.bobAmp*feel.bob
    this.camera.position.copy(this.pos)
    this.camera.position.y+=Math.sin(this.bobPhase*2)*0.008*this.bobAmp-this.landDip
    this.camera.rotation.order='YXZ'; this.camera.rotation.y=this.yaw
    this.camera.rotation.x=this.pitch+this.recoil*0.045
    this.camera.rotation.z=this.recoilSide+Math.sin(this.bobPhase)*0.0035*this.bobAmp
    const targetFov=this.ads?WEAPONS[this.weaponIdx].adsFov:(this.settings.fov??75)
    if(Math.abs(this.camera.fov-targetFov)>0.05){ this.camera.fov=damp(this.camera.fov,targetFov,12,dt); this.camera.updateProjectionMatrix() }
    this.swayX=damp(this.swayX,0,8,dt); this.swayY=damp(this.swayY,0,8,dt)
    const base=this.ads?feel.ads:feel.hip
    this.sprintDipSm=damp(this.sprintDipSm,sprint&&moving&&!this.ads?1:0,9,dt)
    const sprintDip=this.sprintDipSm*0.09
    let poseY=0,posePitch=this.recoil*0.14,poseRoll=this.recoilSide*1.4,poseZ=this.recoil*0.075
    if(this.reloadT>0){ const rp=reloadPose(1-this.reloadT/WEAPONS[this.weaponIdx].reloadTime)
      poseY+=rp.y; posePitch+=rp.pitch; poseRoll+=rp.roll; poseZ+=rp.z }
    if(this.switchTo>=0){ this.switchT+=dt/feel.switchTime; const sp=switchPose(this.switchT)
      poseY-=sp.dip*0.34; posePitch-=sp.dip*0.7
      if(sp.swap&&this.weaponIdx!==this.switchTo) this.applySwitchSwap()
      if(this.switchT>=1) this.switchTo=-1 }
    this.viewmodel.visible=!this.inAA&&!this.inAT
    const breath=this.ads?0:Math.sin(performance.now()*0.0016)*0.004 // Phase24 idle breathing
    this.viewmodel.position.set(base[0]+bobX-this.swayX*feel.sway,base[1]+bob+breath-sprintDip+poseY+this.swayY*feel.sway,base[2]+poseZ)
    this.viewmodel.rotation.set(posePitch-this.sprintDipSm*0.35+(this.ads?0:0.05),this.swayX*1.6*feel.sway+(this.ads?0:0.07),poseRoll+(this.ads?0:0.05)) // Phase39 hip angle shows gun side+hands
    this.muzzle.intensity=Math.max(0,this.muzzle.intensity-dt*260)
    { const dia=this.marker?.getObjectByName('markerDiamond'); if(dia){ const t=performance.now()*0.002; dia.position.y=markerProfile().diamondY+Math.sin(t)*0.18; dia.rotation.y=t*1.4 } }
    this.fireCd-=dt
    if(this.reloadT>0){ this.reloadT-=dt
      const stage=reloadStage(1-Math.max(0,this.reloadT)/WEAPONS[this.weaponIdx].reloadTime)
      if(stage!==this.reloadStageSeen){ this.reloadStageSeen=stage; if(reloadStageAudible(this.reloadRecorded)) this.audio.reloadStage(stage) } // Phase42 no synth over recorded reload
      if(this.reloadT<=0){ const w=WEAPONS[this.weaponIdx]
        const take=reloadTake(this.ammo[this.weaponIdx],w.mag,this.reserve[this.weaponIdx])
        this.ammo[this.weaponIdx]+=take; this.reserve[this.weaponIdx]-=take } }
    else if(!this.inAA&&!this.inAT&&this.switchTo<0&&this.mouseDown&&this.fireCd<=0){ this.shoot()
      if(!WEAPONS[this.weaponIdx].auto) this.mouseDown=false }
    this.health=Math.min(100,this.health+dt*DIFFICULTIES[this.difficulty].playerRegen) // difficulty-scaled regen
  }
  private updateEnemies(dt:number){
    const eye=this.pos.clone(); const boxes=this.colliderBoxes()
    for(const e of this.enemies){ const p=e.group.position
      if(e.state==='dead'){ // smooth fall instead of instant corpse snap
        e.group.rotation.x=damp(e.group.rotation.x,-Math.PI/2,5,dt)
        p.y=damp(p.y,e.home.y+0.25,5,dt); continue }
      e.flinch=Math.max(0,e.flinch-dt)
      e.flinchSm=damp(e.flinchSm,e.flinch>0?1:0,10,dt)
      // target: player or ally, whichever is visible (never through walls)
      const cands=[...(this.inPlane&&eye.y>17?[]:[{pos:eye,kind:'player' as const,ally:-1}]),
        ...this.allies.map((a,i)=>({pos:a.group.position.clone().add(new THREE.Vector3(0,1.35,0)),kind:'ally' as const,ally:i})).filter(c=>this.allies[c.ally].hp>0)]
      const fromEye=p.clone().add(new THREE.Vector3(0,1.5,0))
      const target=nearestVisible(fromEye,cands,boxes,ENEMY_ROLES[e.role].range)
      const distToPlayer=eye.distanceTo(fromEye)
      if(e.state==='patrol'&&target&&distToPlayer<encounterFor(this.mission.id,this.objectiveIdx).alertRange) e.state='combat'
      if(e.state==='patrol'){ e.walkPhase+=dt*2
        const nx=e.home.x+Math.sin(e.walkPhase*0.4)*2.4
        const patrolVelX=Math.cos(e.walkPhase*0.4)*1.92 // d(nx)/dt, eases to 0 at turnarounds
        if(Math.abs(patrolVelX)>0.15) // damped turn, no ±90° snap at each end
          e.group.rotation.y=dampAngle(e.group.rotation.y,headingYaw(patrolVelX,0),SMOOTH.enemyYaw,dt)
        p.x=nx; { const [px,pz]=pushOutOfBoxes(p.x,p.z,boxes,0.4,0.35,e.home.y); p.x=px; p.z=pz }
        const pSpeed=Math.abs(patrolVelX)
        e.stride=strideAdvance(e.stride,pSpeed,dt)
        p.y=e.home.y+this.applyWalkPose(e.group,e.legL,e.legR,e.stride,pSpeed).bob; continue }
      const face=target?target.pos:eye
      e.group.rotation.y=dampAngle(e.group.rotation.y,headingYaw(face.x-p.x,face.z-p.z),SMOOTH.enemyYaw,dt)
      // cover discipline: periodically pick a cover point, move to it,
      // peek-fire from there; advance only when no LOS at all.
      e.coverT-=dt
      if(e.coverT<=0){ e.coverT=rand(2.6,4.6)
        const c=pickCover({x:p.x,y:1.5,z:p.z},{x:eye.x,y:eye.y,z:eye.z},boxes)
        e.coverPos=new THREE.Vector3(clamp(c.x,-12,12),e.home.y,clamp(c.z,-90,13)) }
      const goal=e.coverPos??p
      const toGoal=goal.clone().sub(p); toGoal.y=0
      const advance=!target&&distToPlayer>14
      // desired velocity, then damped: cover/strafe direction changes
      // and flinch stops glide instead of snapping
      let dvx=0,dvz=0
      if(e.flinch<=0){
        const goalDist=toGoal.length()
        if(goalDist>0.7){ const d=toGoal.normalize(); const sp=Math.min(ENEMY_ROLES[e.role].speed,goalDist*2.5); dvx=d.x*sp; dvz=d.z*sp }
        else if(advance){ const dir=eye.clone().sub(p).setY(0).normalize(); dvx=dir.x*2.1; dvz=dir.z*2.1 }
        else { e.strafeT-=dt; if(e.strafeT<=0){ e.strafeT=rand(1.4,2.8); e.strafeDir*=-1 }
          const dir=eye.clone().sub(p).setY(0).normalize()
          dvx=-dir.z*e.strafeDir*0.55; dvz=dir.x*e.strafeDir*0.55 }
      }
      const ev=dampVec2({x:e.velX,z:e.velZ},{x:dvx,z:dvz},SMOOTH.enemyVel,dt)
      e.velX=ev.x; e.velZ=ev.z; p.x+=ev.x*dt; p.z+=ev.z*dt
      p.x=clamp(p.x,-12,12); p.z=clamp(p.z,-90,13)
      { const [px,pz]=pushOutOfBoxes(p.x,p.z,boxes,0.4,0.35,e.home.y); p.x=px; p.z=pz }
      const eSpeed=Math.hypot(ev.x,ev.z)
      e.stride=strideAdvance(e.stride,eSpeed,dt)
      p.y=e.home.y+this.applyWalkPose(e.group,e.legL,e.legR,e.stride,eSpeed).bob-e.flinchSm*0.06
      e.group.rotation.x=-e.flinchSm*0.09 // hit lean, eased in/out
      // burst fire with reload pauses; MP40 variant bursts, rifle single
      const rd=ENEMY_ROLES[e.role]; const burstSize=rd.burst, interval=rd.interval, reload=rd.reload
      const canFire=!!target&&e.flinch<=0
      const step=burstStep(e.burst,dt,burstSize,interval,reload,canFire); e.burst=step.state
      if(step.fire&&target){
        const muzzle=new THREE.Vector3(); e.rifle.getWorldPosition(muzzle); muzzle.y+=0.05
        const dist=muzzle.distanceTo(target.pos)
        const pan=panForBearing(relativeBearing(this.pos.x,this.pos.z,this.yaw,p.x,p.z))
        this.audio.enemyShot(this.pos.distanceTo(p),pan)
        const officerNear=this.enemies.some(o2=>o2!==e&&o2.role==='officer'&&o2.state!=='dead'&&o2.group.position.distanceTo(p)<16)
        const hitChance=clamp(0.4-dist*0.006+rd.hitBonus+DIFFICULTIES[this.difficulty].enemyHit+officerAuraBonus(officerNear)-(this.crouch&&target.kind==='player'?0.14:0),0.05,0.68)
        const aim=target.pos.clone()
        if(Math.random()>hitChance){ aim.x+=rand(-1.7,1.7); aim.y+=rand(-0.5,1.1); aim.z+=rand(-1.7,1.7) }
        else if(target.kind==='ally'){ const a=this.allies[target.ally]; a.hp-=scaledEnemyDamage(rand(rd.damage[0],rd.damage[1]),this.difficulty)
          this.burst(aim,0x8a1f1f,6,1.3,0.4); if(a.hp<=0) this.audio.thud() }
        else { this.health-=scaledEnemyDamage(rand(rd.damage[0],rd.damage[1]),this.difficulty); this.damageFlash=0.35; this.audio.hurt()
          if(this.health<=0&&!this.finished){ this.finished=true; document.exitPointerLock(); this.cb.onDeath() } }
        this.tracer(muzzle,aim,0xff9a5e); this.burst(muzzle,0xffc46b,4,1.2,0.15,0.05)
      }
    }
  }
  private updateObjective(){
    if(this.mission.id===8){ // Phase87 flight-stage gate, cumulative flags
      const stage=mission8Stage(this.m8)
      while(this.objectiveIdx<stage&&this.objectiveIdx<this.mission.objectives.length){
        this.objectiveIdx++; this.audio.objective()
        this.health=Math.min(100,this.health+DIFFICULTIES[this.difficulty].checkpointHeal)
        this.saveCheckpoint()
        if(this.objectiveIdx>=this.mission.objectives.length){
          if(!this.finished){ this.finished=true; document.exitPointerLock(); this.cb.onComplete(this.kills) } }
        else { this.updateMarker(); this.spawnObjectiveEnemies() } }
      return }
    const o=this.mission.objectives[this.objectiveIdx]; if(!o) return
    const alive=this.enemies.filter(e=>e.state!=='dead').length
    const d=Math.hypot(this.pos.x-o.x,(this.pos.y-1.62)-(o.y??0),this.pos.z-o.z)
    if(objectiveReady(alive,d)){ this.objectiveIdx++; this.audio.objective()
      this.health=Math.min(100,this.health+DIFFICULTIES[this.difficulty].checkpointHeal)
      this.reserve=capReserve([this.reserve[0]+10,this.reserve[1]+70,this.reserve[2]+64,this.reserve[3]+32,this.reserve[4]+30])
      for(const a of this.allies) if(a.hp<=0){ a.hp=55; a.group.rotation.x=0 } // checkpoint revives squad
      this.saveCheckpoint()
      this.notice=checkpointLabel(Math.min(this.objectiveIdx,this.mission.objectives.length-1),this.mission.objectives.length)+' saved — squad regrouped'; this.noticeT=4
      this.regroupSquad(true)
      if(this.objectiveIdx>=this.mission.objectives.length){ if(!this.finished){ this.finished=true; document.exitPointerLock(); this.cb.onComplete(this.kills) } }
      else { this.updateMarker(); this.spawnObjectiveEnemies() } }
  }

  // ---------- Phase 21: checkpoints + squad regroup ----------
  private saveCheckpoint(){
    this.checkpoint=makeCheckpoint({objectiveIdx:this.objectiveIdx,
      x:this.pos.x,y:Math.max(0,this.pos.y-1.62),z:this.pos.z,yaw:this.yaw,
      health:this.health,ammo:[...this.ammo] as Checkpoint['ammo'],
      reserve:[...this.reserve] as Checkpoint['reserve'],kills:this.kills,
      allyHp:[this.allies[0]?.hp??100,this.allies[1]?.hp??100]}) }
  hasCheckpoint(){ return !!this.checkpoint&&this.checkpoint.objectiveIdx>0 }
  /** Death respawn: restore checkpoint state, re-spawn only that
   * objective's enemies. No objective is skipped. */
  respawnAtCheckpoint(){
    const c=this.checkpoint; if(!c) return false
    this.finished=false; this.paused=false; this.inAA=false; this.inAT=false; this.inPlane=false; this.mouseDown=false
    this.flight=newFlight(); this.m8.landed=false
    if(this.playerPlane) this.playerPlane.position.set(MISSION08.planeSpawn.x,MISSION08.planeSpawn.y,MISSION08.planeSpawn.z)
    this.reloadT=0; this.switchTo=-1; this.fireCd=0; this.ads=false; this.damageFlash=0; this.hitmark=0 // Phase35: no stale weapon state after respawn
    this.objectiveIdx=c.objectiveIdx; this.health=Math.max(c.health,60)
    this.ammo=WEAPONS.map((w,i)=>c.ammo[i]??w.mag); this.reserve=WEAPONS.map((w,i)=>c.reserve[i]??w.reserve); this.kills=c.kills; this.yaw=c.yaw; this.pitch=0
    for(const e of this.enemies) this.scene.remove(e.group); this.enemies=[]
    this.moveVel={x:0,z:0}; this.bobAmp=0
    this.allies.forEach((a,i)=>{ a.hp=Math.max(c.allyHp[i]??100,55); a.group.rotation.x=0; a.velX=0; a.velZ=0; a.baseY=c.y
      const s=formationSlot(c.x,c.z,c.yaw,a.side); a.group.position.set(s.x,c.y,s.z) })
    this.squadHold=false
    if(this.physicsReady) this.physics.teleport(c.x,c.y+0.95,c.z)
    this.pos.set(c.x,c.y+1.62,c.z); this.updateMarker(); this.spawnObjectiveEnemies()
    this.notice=checkpointLabel(c.objectiveIdx,this.mission.objectives.length)+' — back in the fight'; this.noticeT=4
    this.renderer.domElement.requestPointerLock(); return true }
  regroupSquad(silent=false){
    this.squadHold=false; let moved=0
    for(const a of this.allies){ const d=Math.hypot(a.group.position.x-this.pos.x,a.group.position.z-this.pos.z)
      const plan=regroupPlan(d,a.hp)
      if(plan.teleport){ const s=formationSlot(this.pos.x,this.pos.z,this.yaw,a.side)
        a.group.position.set(clamp(s.x,-12.5,12.5),Math.max(0,this.pos.y-1.62),clamp(s.z,-90,14)); moved++ } }
    if(!silent){ this.notice=moved?'Squad regrouped on you (G)':'Squad forming up (G · F hold/follow)'; this.noticeT=3; this.audio.interact() } }
  // ---------- Phase 18: Red Army allied squad (male + female) ----------
  private proceduralSoldier(uniform:number,helmetC:number){
    const g=new THREE.Group(); const uni=this.mat(uniform), dark=this.mat(0x474d38), skin=this.mat(0xc9a17c,0.8)
    const bx=(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{
      const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); q.position.set(x,y,z); g.add(q); return q }
    const legPivots:THREE.Group[]=[]
    for(const lx of[-0.11,0.11]){ const pivot=new THREE.Group(); pivot.position.set(lx,0.84,0) // hip pivot: leg swing
      const leg=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.8,0.24),dark); leg.position.y=-0.4; pivot.add(leg)
      const boot=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.12,0.3),this.mat(0x2a241c,0.7)); boot.position.set(0,-0.78,-0.03); pivot.add(boot)
      g.add(pivot); legPivots.push(pivot) }
    bx(0,1.14,0,0.52,0.68,0.3,uni); bx(0,0.86,0,0.54,0.12,0.32,this.mat(0x2e2a22))
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,10),skin); head.position.y=1.68; g.add(head)
    const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.21,14,8,0,Math.PI*2,0,Math.PI/1.9),this.mat(helmetC,0.6))
    helmet.position.y=1.72; g.add(helmet)
    bx(0,1.3,-0.17,0.2,0.2,0.04,this.mat(0x9a3324)) // red star chest plate (original)
    const rifle=new THREE.Group()
    const rb=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.08,1.05),this.mat(0x5e4028,0.8)); rifle.add(rb)
    const rbar=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.5,6),this.mat(0x2e3236,0.4))
    rbar.rotation.x=Math.PI/2; rbar.position.set(0,0.04,-0.7); rifle.add(rbar)
    rifle.position.set(0.14,1.3,-0.32); rifle.rotation.set(-0.08,0.18,0); g.add(rifle)
    bx(-0.18,1.3,-0.3,0.13,0.13,0.55,uni); bx(0.32,1.28,-0.18,0.13,0.13,0.45,uni)
    g.traverse(o=>{o.castShadow=true}); return {group:g,rifle,legL:legPivots[0],legR:legPivots[1]}
  }
  private buildSquad(){
    SQUAD.forEach((def,i)=>{
      const {group,rifle,legL,legR}=this.proceduralSoldier(i?0x5c6248:0x565e46,0x4a5540)
      const side=i?1:-1
      group.position.set(side*2.4,0,11.5); this.scene.add(group)
      // green ally marker cone (clear friendly identification)
      const mark=new THREE.Mesh(new THREE.ConeGeometry(0.16,0.34,4),new THREE.MeshBasicMaterial({color:0x51d66b}))
      mark.rotation.x=Math.PI; mark.position.y=2.15; mark.name='allyMarker'; group.add(mark)
      this.allies.push({group,name:def.name,hp:100,shootCd:rand(0.6,1.4),side,walkPhase:rand(0,6),rifle,velX:0,velZ:0,stride:rand(0,6),baseY:0,legL,legR})
    })
  }
  private applySquadModels(){
    const keys=['teammate','sentinel']
    this.allies.forEach((a,i)=>{
      const tpl=this.templates.get(keys[i]); if(!tpl||a.group.userData.realModel) return
      a.group.userData.realModel=true; a.legL=undefined; a.legR=undefined // procedural legs replaced by model
      for(const c of [...a.group.children]) if(c!==a.rifle&&c.name!=='allyMarker') a.group.remove(c)
      const model=tpl.clone(true)
      const b=new THREE.Box3().setFromObject(model); const h=Math.max(b.max.y-b.min.y,0.001)
      const sc=1.8/h; model.scale.setScalar(sc); model.position.y=-b.min.y*sc
      if(i===0) model.rotation.y=Math.PI // teammate faces +Z in file
      a.group.add(model); this.mergeModelMeshes(model)
      a.rifle.rotation.y=Math.PI; a.rifle.position.set(0.18,1.32,0.28)
      // Phase22: Volkov carries the real PPSh-41 model (CC-BY pack)
      if(i===0&&!a.group.userData.ppsh){ const gun=this.heldGun('ppshview',0.84)
        if(gun){ a.group.userData.ppsh=true; a.rifle.visible=false
          gun.position.set(0.18,1.3,0.34); a.group.add(gun) } }
    })
  }
  private updateAllies(dt:number){
    const boxes=this.colliderBoxes()
    const playerFloor=Math.max(0,Math.round((this.pos.y-1.62)/3.2)*3.2)
    for(const a of this.allies){
      if(a.hp<=0){ a.group.rotation.x=damp(a.group.rotation.x,-Math.PI/2,5,dt); continue }
      const p=a.group.position
      if(Math.abs(p.y-a.baseY)>1.5) a.baseY=p.y // regroup/respawn teleport resync
      const follow=allyFollowTarget(this.pos.x,this.pos.z,this.yaw,a.side)
      const targetPos=(this.squadHold||this.inPlane)?{x:p.x,z:p.z,y:p.y}:{x:follow.x,z:follow.z,y:playerFloor}
      const distToPlayer=Math.hypot(p.x-this.pos.x,p.z-this.pos.z)
      // catch-up speed scales with distance; steer around walls, don't grind
      const speed=distToPlayer>10?6.4:this.keys.has('ShiftLeft')?5.6:4.6
      const wp=steerWaypoint({x:p.x,y:p.y,z:p.z},targetPos,boxes,a.side)
      // damped velocity toward the waypoint with ease-out arrival:
      // the follow point orbits as the player turns, and direct
      // position stepping made allies jitter around it
      const wpDx=wp.x-p.x, wpDz=wp.z-p.z, wpDist=Math.hypot(wpDx,wpDz)
      if(wpDist>18){ p.x=wp.x; p.z=wp.z; a.velX=0; a.velZ=0 } // rejoin teleport, never stuck forever
      else {
        const desired=wpDist<0.35?{x:0,z:0}
          :{x:wpDx/wpDist*Math.min(speed,wpDist*3),z:wpDz/wpDist*Math.min(speed,wpDist*3)}
        const av=dampVec2({x:a.velX,z:a.velZ},desired,SMOOTH.allyVel,dt)
        a.velX=av.x; a.velZ=av.z; p.x+=av.x*dt; p.z+=av.z*dt }
      p.x=clamp(p.x,-12.5,12.5); p.z=clamp(p.z,-90,14)
      // separation: never block the player or each other (soft push)
      for(const other of [this.pos,...this.allies.filter(o=>o!==a).map(o=>o.group.position)]){
        const dx=p.x-other.x, dz=p.z-other.z, d=Math.hypot(dx,dz)
        if(d>0.001&&d<1.15){ p.x=damp(p.x,other.x+dx/d*1.15,10,dt); p.z=damp(p.z,other.z+dz/d*1.15,10,dt) } }
      const [px,pz]=pushOutOfBoxes(p.x,p.z,boxes,0.4,0.35,p.y); p.x=px; p.z=pz
      // floor following (Mission 3 stairs): ease to player's floor nearby;
      // bob rides on baseY instead of accumulating into p.y each frame
      a.baseY=damp(a.baseY,distToPlayer<7?playerFloor:a.baseY,2.2,dt)
      const aSpeed=Math.hypot(a.velX,a.velZ)
      a.stride=strideAdvance(a.stride,this.squadHold?0:aSpeed,dt)
      p.y=a.baseY+this.applyWalkPose(a.group,a.legL,a.legR,a.stride,this.squadHold?0:aSpeed).bob
      // nearest VISIBLE enemy only — no shooting through walls, and a
      // walled-off nearest enemy no longer blocks engaging a visible one
      const from=p.clone().add(new THREE.Vector3(0,1.45,0))
      const cands=this.enemies.filter(e=>e.state!=='dead')
        .map(e=>({pos:e.group.position.clone().add(new THREE.Vector3(0,1.25,0)),enemy:e}))
      const seen=nearestVisible(from,cands,boxes,50)
      if(seen){
        const best=seen.enemy
        a.group.rotation.y=dampAngle(a.group.rotation.y,headingYaw(best.group.position.x-p.x,best.group.position.z-p.z),SMOOTH.allyYaw,dt)
        a.shootCd-=dt
        if(a.shootCd<=0){
          a.shootCd=rand(1.0,1.9)
          const muzzle=new THREE.Vector3(); a.rifle.getWorldPosition(muzzle)
          const pan=panForBearing(relativeBearing(this.pos.x,this.pos.z,this.yaw,p.x,p.z))
          this.audio.allyShot(this.pos.distanceTo(p),pan)
          this.tracer(muzzle,seen.pos,0xffe9a8); this.burst(muzzle,0xffc46b,4,1.2,0.15,0.05)
          if(Math.random()<0.55){ best.hp-=rand(18,34)*DIFFICULTIES[this.difficulty].allyDamage; best.state='combat'; best.flinch=Math.max(best.flinch,0.2)
            this.burst(seen.pos,0x8a1f1f,7,1.4,0.45)
            if(best.hp<=0) this.killEnemy(best) }
        }
      } else if(this.tankAlive&&this.tank&&p.distanceTo(this.tank.position)<52){
        // Phase87 squad fights the tank when no infantry target is visible
        a.group.rotation.y=dampAngle(a.group.rotation.y,headingYaw(this.tank.position.x-p.x,this.tank.position.z-p.z),SMOOTH.allyYaw,dt)
        a.shootCd-=dt
        if(a.shootCd<=0){ a.shootCd=rand(1.1,2.0)
          const muzzle=new THREE.Vector3(); a.rifle.getWorldPosition(muzzle)
          this.audio.allyShot(this.pos.distanceTo(p),panForBearing(relativeBearing(this.pos.x,this.pos.z,this.yaw,p.x,p.z)))
          const hitP=this.tank.position.clone().add(new THREE.Vector3(rand(-1,1),1.5,rand(-1,1)))
          this.tracer(muzzle,hitP,0xffe9a8)
          if(Math.random()<0.6) this.damageTank(gunDamage('ally','tank'),hitP) }
      } else a.group.rotation.y=dampAngle(a.group.rotation.y,this.yaw+Math.PI,SMOOTH.allyYaw,dt)
    }
  }
  // ---------- Phase 18: uploaded weapon viewmodels ----------
  private applyWeaponModels(){
    const swap=(idx:number,key:string,len:number,ry:number)=>{
      const tpl=this.templates.get(key); if(!tpl) return
      const old=this.viewmodel.children[idx]; if(!old||old.userData.realModel) return
      const model=tpl.clone(true)
      const b=new THREE.Box3().setFromObject(model); const sz=new THREE.Vector3(); b.getSize(sz)
      model.scale.setScalar(len/Math.max(sz.x,sz.y,sz.z,0.001)); model.rotation.y=ry
      model.updateMatrixWorld(true)
      const b2=new THREE.Box3().setFromObject(model); const c=new THREE.Vector3(); b2.getCenter(c)
      model.position.set(-c.x,-c.y-0.02,-c.z-0.12) // Phase22: bbox-centred, pack offsets removed
      const holder=new THREE.Group(); holder.name=old.name; holder.userData.realModel=true
      holder.visible=old.visible; holder.add(model)
      // hands stay visible under the real gun
      this.addHands(holder,idx>=3?0.0:-0.38,idx>=3?0.04:0.1) // Phase39 real hands
      const steel=this.mat(0x23272c,0.4)
      const sight=new THREE.Mesh(new THREE.BoxGeometry(0.012,0.06,0.012),steel)
      sight.position.set(0,0.075,idx>=3?-0.16:-0.42); holder.add(sight)
      const bolt=new THREE.Mesh(new THREE.SphereGeometry(0.022,10,8),steel)
      bolt.position.set(0.055,0.01,0.02); holder.add(bolt)
      this.viewmodel.remove(old); this.viewmodel.add(holder)
      this.viewmodel.children.sort((a,b2)=>['mosin','ppsh','mp40','tt33','c96'].indexOf(a.name)-['mosin','ppsh','mp40','tt33','c96'].indexOf(b2.name))
    }
    swap(0,'mosinview',0.95,viewmodelYaw('mosin'))
    swap(1,'ppshview',0.84,viewmodelYaw('ppsh'))
    swap(2,'mp40',0.66,viewmodelYaw('mp40')) // Phase42 was sideways
    swap(3,'tt33view',0.34,viewmodelYaw('tt33'))
    swap(4,'mauser',0.38,viewmodelYaw('c96'))
  }

  // ---------- Phase 20: environmental interactables ----------
  private buildInteractables(){
    this.interactables=interactablesFor(this.mission.theme)
    const colors:Record<string,number>={'field-dressing':0xd8d2c2,'ammo-crate':0x6e5b40,'field-radio':0x39402f,'field-phone':0x2e3236}
    for(const def of this.interactables){
      const g=new THREE.Group(); g.position.set(def.x,def.y??0,def.z)
      const base=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.62,0.62),this.mat(colors[def.kind],0.8)); base.position.y=0.31; g.add(base)
      const lid=new THREE.Mesh(new THREE.BoxGeometry(0.94,0.1,0.66),this.mat(0x8a7a58,0.8)); lid.position.y=0.66; g.add(lid)
      if(def.kind==='field-dressing'){ const c1=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.1,0.03),this.mat(0xb03a2a)); c1.position.set(0,0.36,0.33); g.add(c1)
        const c2=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.34,0.03),this.mat(0xb03a2a)); c2.position.set(0,0.36,0.33); g.add(c2) }
      if(def.kind==='field-radio'||def.kind==='field-phone'){
        const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,2.6,6),this.mat(0x2e3236,0.4)); mast.position.set(0.3,1.6,0); g.add(mast)
        const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),new THREE.MeshBasicMaterial({color:0xffd34d})); lamp.position.set(-0.25,0.78,0.2); lamp.name='interactLamp'; g.add(lamp) }
      const ring=new THREE.Mesh(new THREE.RingGeometry(0.85,1.0,28),new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:0.55,side:THREE.DoubleSide,depthWrite:false}))
      ring.rotation.x=-Math.PI/2; ring.position.y=0.04; g.add(ring)
      g.traverse(o=>{o.castShadow=true}); this.scene.add(g)
    }
  }
  private nearInteractable(){
    return nearestInteractable(this.interactables,this.interactUsedAt,performance.now()/1000,
      this.pos.x,this.pos.y-1.62,this.pos.z)
  }
  private useInteractable(){
    const near=this.nearInteractable(); if(!near||this.finished) return
    if(near.readyIn>0){ this.notice=`${near.def.label} — ready in ${Math.ceil(near.readyIn)}s`; this.noticeT=2.5; return }
    const alive=this.enemies.filter(e=>e.state!=='dead')
    const obj=this.mission.objectives[this.objectiveIdx]
    const gate=canUseInteract(near.def.kind,{health:this.health,reserve:this.reserve as [number,number,number,number,number],
      enemiesAlive:alive.length,objectiveDist:obj?Math.hypot(this.pos.x-obj.x,this.pos.z-obj.z):999,
      allyHurt:this.allies.some(a=>a.hp<70),squadHolding:this.squadHold})
    if(!gate.allowed){ this.notice=gate.reason; this.noticeT=3; return } // anti-bypass: not consumed
    const res=resolveInteract(near.def.kind,this.health,this.reserve as [number,number,number,number,number],alive.length)
    this.health=res.health; this.reserve=capReserve(res.reserve)
    if(res.allyHeal) for(const a of this.allies) if(a.hp>0) a.hp=Math.min(100,a.hp+res.allyHeal)
    if(near.def.kind==='field-phone') this.squadHold=false
    if(res.artillery){ this.audio.radioCall()
      const o=this.mission.objectives[this.objectiveIdx]
      const cx=o?o.x:this.pos.x, cz=o?o.z:this.pos.z
      { const tid=window.setTimeout(()=>{ this.timers.delete(tid); if(this.disposed||this.finished) return
        this.audio.explosion(); this.explosionSprite(new THREE.Vector3(cx,2.2,cz),9)
        this.smokeSprite(new THREE.Vector3(cx,4,cz),3.4); this.burst(new THREE.Vector3(cx,1,cz),0xcbb98a,36,5,1.1,0.09)
        for(const e of this.enemies){ if(e.state==='dead') continue
          const d=Math.hypot(e.group.position.x-cx,e.group.position.z-cz)
          const ad=artilleryDamage(d); if(ad>0){ e.hp-=ad; e.state='combat'; e.flinch=0.4; if(e.hp<=0) this.killEnemy(e) } }
        if(this.tankAlive&&this.tank&&Math.hypot(this.tank.position.x-cx,this.tank.position.z-cz)<13)
          this.damageTank(gunDamage('artillery','tank'))
      },1400); this.timers.add(tid) } }
    else this.audio.interact()
    this.interactUsedAt.set(near.index,performance.now()/1000)
    if(near.def.cooldown===0) this.interactUsedAt.set(near.index,performance.now()/1000+1e9)
    this.notice=res.notice; this.noticeT=4
  }
  // ---------- Phase 87: AT gun, live tank, flags, player plane ----------
  private buildATGun(){
    if(this.mission.theme==='house') return
    const g=new THREE.Group(); g.position.set(-6.5,0,-4)
    const sand=new THREE.Mesh(new THREE.TorusGeometry(1.6,0.4,8,18),this.mat(0x8a7a58))
    sand.rotation.x=Math.PI/2; sand.position.y=0.3; g.add(sand)
    for(const sx of[-0.85,0.85]){ const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.52,0.14,16),this.mat(0x3f4638,0.6))
      wheel.rotation.z=Math.PI/2; wheel.position.set(sx,0.52,-0.15); g.add(wheel)
      const leg=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.12,1.9),this.mat(0x4e5548,0.6))
      leg.position.set(sx*0.7,0.28,1.0); leg.rotation.y=sx*0.32; g.add(leg) }
    const barrelG=new THREE.Group(); barrelG.position.y=0.95; barrelG.rotation.order='YXZ'
    const shield=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.0,0.09),this.mat(0x55604e,0.55))
    shield.position.set(0,0.05,-0.35); shield.rotation.x=-0.18; barrelG.add(shield)
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.075,3.1,10),this.mat(0x2e3236,0.4))
    barrel.rotation.x=Math.PI/2; barrel.position.set(0,0.12,-1.7); barrelG.add(barrel)
    const brake=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,0.34,10),this.mat(0x23272c,0.4))
    brake.rotation.x=Math.PI/2; brake.position.set(0,0.12,-3.15); barrelG.add(brake)
    const breech=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.4,0.6),this.mat(0x3a4034,0.5))
    breech.position.set(0,0.05,0.15); barrelG.add(breech)
    for(let i=0;i<4;i++){ const shell=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.55,8),this.mat(0xc9a44a,0.35))
      shell.position.set(1.25,0.28,-0.6+i*0.34); g.add(shell) } // ready shells by the gun
    g.add(barrelG); this.atBarrel=barrelG
    g.traverse(o=>{o.castShadow=true}); this.scene.add(g); this.atGun=g
    this.colliders.push({min:new THREE.Vector3(-7.4,0,-4.9),max:new THREE.Vector3(-5.6,1.3,-3.1)})
  }
  private toggleAT(){
    if(!this.atGun) return
    if(this.inAT){ this.inAT=false; this.yaw=this.atYaw; this.pitch=0; return }
    if(this.pos.distanceTo(this.atGun.position)<3.4){ this.inAT=true; this.ads=false
      this.atYaw=this.yaw; this.atPitch=clamp(this.pitch,-0.08,1.1)
      this.notice='Anti-tank gun — mouse aim · click fire · E exit. Hurts tank AND plane.'; this.noticeT=3.5 }
  }
  /** Ray vs sphere: distance along ray of closest approach, or null. */
  private raySphere(origin:THREE.Vector3,dir:THREE.Vector3,center:THREE.Vector3,radius:number){
    const oc=center.clone().sub(origin); const t=oc.dot(dir)
    if(t<0) return null
    const d2=oc.lengthSq()-t*t
    return d2<=radius*radius?t:null
  }
  private damageTank(amount:number,at?:THREE.Vector3){
    if(!this.tankAlive||!this.tank) return
    this.tankHp-=amount; this.hitmark=hitmarkDuration(false); this.audio.hit()
    const p=at??this.tank.position.clone().add(new THREE.Vector3(0,1.6,0))
    this.burst(p,0xffa03c,12,3,0.6,0.09)
    if(this.tankHp<=0){ this.tankAlive=false; this.kills++; this.m8.tankDown=true
      this.hitmark=hitmarkDuration(true); this.audio.explosion()
      this.explosionSprite(this.tank.position.clone().add(new THREE.Vector3(0,2,0)),10)
      this.fireSprite(this.tank.position.clone().add(new THREE.Vector3(0,2.2,0)),4.2)
      this.smokeSprite(this.tank.position.clone().add(new THREE.Vector3(0,4,0)),3.6)
      this.tank.rotation.z=0.06; this.notice='Panzer IV destroyed!'; this.noticeT=4 }
  }
  private damageEnemyPlane(amount:number){
    if(!this.plane||this.planeState.state==='gone'||this.planeState.state==='crashing') return
    this.planeState=aircraftDamage(this.planeState,amount)
    this.burst(this.plane.position,0xffa03c,12,3,0.6,0.09); this.hitmark=hitmarkDuration(false); this.audio.hit()
    if(this.planeState.state==='crashing'){ this.explosionSprite(this.plane.position,7)
      if(this.mission.id===8){ this.m8.kills=(this.m8.kills??0)+1
        this.m8.enemyPlaneDown=(this.m8.kills??0)>=dogfightWaveTotal()
        this.notice=this.m8.enemyPlaneDown?'All bandits down! '+DOGFIGHT.radio[3]
          :`Bf 109 down (${this.m8.kills}/${dogfightWaveTotal()}) — ${DOGFIGHT.radio[Math.min(this.radioIdx++,2)]}`
      } else { this.m8.enemyPlaneDown=true; this.notice='Enemy Bf 109 going down!' }
      this.noticeT=5 }
  }
  private fireATGun(){
    if(!this.atGun||this.atAmmoState.ammo<=0||this.atCd>0) return
    this.atCd=AT_GUN.fireInterval
    this.atAmmoState=stepEmplacement(this.atAmmoState,0,true,AT_GUN.shells,AT_GUN.reloadTime)
    this.audio.aaShot(); this.recoilVel+=1.6; this.muzzle.intensity=24
    const from=this.atGun.position.clone().add(new THREE.Vector3(0,1.1,0))
    const dir=new THREE.Vector3(-Math.sin(this.atYaw)*Math.cos(this.atPitch),Math.sin(this.atPitch),-Math.cos(this.atYaw)*Math.cos(this.atPitch))
    const to=from.clone().add(dir.clone().multiplyScalar(AT_GUN.range))
    this.tracer(from,to,0xffd34d); this.burst(from,0xffc46b,10,2.2,0.25,0.09)
    // AT shell damages BOTH the tank and the plane (owner requirement)
    let hitSomething=false
    if(this.tankAlive&&this.tank){ const t=this.raySphere(from,dir,this.tank.position.clone().add(new THREE.Vector3(0,1.4,0)),2.6)
      if(t!==null&&t<AT_GUN.range){ hitSomething=true
        const p=from.clone().add(dir.clone().multiplyScalar(t))
        this.explosionSprite(p,4.5); this.damageTank(gunDamage('at','tank'),p) } }
    if(!hitSomething&&this.plane&&this.planeState.state!=='gone'&&this.planeState.state!=='crashing'){
      const hit=aaHit(this.atYaw,this.atPitch,this.plane.position.x,this.plane.position.y,this.plane.position.z,from.x,from.y,from.z)
      if(hit.hit){ hitSomething=true; this.explosionSprite(this.plane.position,5)
        this.damageEnemyPlane(gunDamage('at','plane')) } }
    if(!hitSomething){ const end=from.clone().add(dir.clone().multiplyScalar(60))
      if(end.y<1) end.y=1
      this.burst(end,0xcbb98a,16,3.4,0.8,0.09); this.smokeSprite(end,2.2) }
  }
  private buildTank(){
    if(!tankInMission(this.mission.theme)) return
    const g=new THREE.Group()
    const start=this.mission.id===8?MISSION08.tankSpawn:{x:8,z:-58}
    g.position.set(start.x,0,start.z)
    // procedural hull (release-safe stand-in; uploaded panzer_iv model
    // replaces it in applyTankModel, turret shell stays and rotates)
    const hull=new THREE.Group(); hull.name='tankHull'
    const bx=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>{
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.mat(c,0.55)); m.position.set(x,y,z); hull.add(m); return m }
    bx(0,1.0,0,2.9,1.15,6.4,0x5c584c)
    for(const sx of[-1.5,1.5]){ bx(sx,0.5,0,0.6,1.0,6.7,0x33302c)
      for(let i=0;i<6;i++){ const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.14,12),this.mat(0x454038,0.6))
        wheel.rotation.z=Math.PI/2; wheel.position.set(sx+(sx<0?-0.32:0.32),0.42,-2.6+i*1.05); hull.add(wheel); this.tankWheels.push(wheel) } }
    bx(0,1.68,0.4,2.5,0.35,4.6,0x666254)
    g.add(hull)
    // rotating turret shell envelops the model turret; barrel forward -Z
    const turret=new THREE.Group(); turret.position.set(0,1.95,0.45); turret.rotation.order='YXZ'
    const shell=new THREE.Mesh(new THREE.BoxGeometry(2.15,0.95,2.7),this.mat(0x605c4e,0.5))
    shell.position.set(0,0.42,0.1); turret.add(shell)
    const cupola=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.38,0.3,12),this.mat(0x555144,0.5))
    cupola.position.set(-0.45,1.02,0.55); turret.add(cupola)
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,3.9,10),this.mat(0x3a3a34,0.4))
    barrel.rotation.x=Math.PI/2; barrel.position.set(0,0.45,-3.1); turret.add(barrel)
    const brake=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.14,0.4,10),this.mat(0x2e2e2a,0.4))
    brake.rotation.x=Math.PI/2; brake.position.set(0,0.45,-4.95); turret.add(brake)
    // white cross side markings (historical vehicle marking)
    for(const sx of[-1.09,1.09]){ const v=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.62,0.16),this.mat(0xd8d2c4,0.7))
      v.position.set(sx,0.42,0.35); turret.add(v)
      const h=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.16,0.62),this.mat(0xd8d2c4,0.7))
      h.position.set(sx,0.42,0.35); turret.add(h) }
    g.add(turret); this.tankTurret=turret
    g.traverse(o=>{o.castShadow=true}); this.scene.add(g)
    this.tank=g; this.tankAlive=true; this.tankHp=TANK.hp
  }
  private applyTankModel(){
    const tpl=this.templates.get('panzeriv')
    if(!tpl||!this.tank||this.tank.userData.realModel) return
    this.tank.userData.realModel=true
    const hull=this.tank.getObjectByName('tankHull'); if(hull) hull.visible=false
    const model=tpl.clone(true)
    const b=new THREE.Box3().setFromObject(model); const sz=new THREE.Vector3(); b.getSize(sz)
    model.scale.setScalar(6.4/Math.max(sz.x,sz.y,sz.z,0.001))
    model.rotation.y=PANZERIV_MODEL_YAW // barrel +Z in file -> forward -Z
    model.updateMatrixWorld(true)
    const b2=new THREE.Box3().setFromObject(model); const c=new THREE.Vector3(); b2.getCenter(c)
    model.position.set(-c.x,-b2.min.y,-c.z)
    this.tank.add(model); this.mergeModelMeshes(model)
  }
  private updateTank(dt:number){
    // shells in flight (tank main gun)
    for(let i=this.shells.length-1;i>=0;i--){ const sh=this.shells[i]
      sh.life-=dt; sh.vel.y-=3.2*dt; sh.mesh.position.addScaledVector(sh.vel,dt)
      const p=sh.mesh.position
      const nearPlayer=p.distanceTo(this.pos)<1.6
      const nearAlly=this.allies.find(a=>a.hp>0&&p.distanceTo(a.group.position.clone().add(new THREE.Vector3(0,1.2,0)))<1.6)
      if(nearPlayer||nearAlly||p.y<=0.25||sh.life<=0){
        this.explosionSprite(p.clone(),4.2); this.burst(p,0xcbb98a,20,4,0.9,0.1); this.audio.explosion()
        const dp=p.distanceTo(this.pos)
        if(dp<TANK.splashRadius&&!this.finished){ this.health-=TANK.shellDamagePlayer*(1-dp/(TANK.splashRadius*1.6))
          this.damageFlash=0.5; this.audio.hurt()
          if(this.health<=0){ this.finished=true; document.exitPointerLock(); this.cb.onDeath() } }
        for(const a of this.allies){ if(a.hp<=0) continue
          if(p.distanceTo(a.group.position.clone().add(new THREE.Vector3(0,1.2,0)))<TANK.splashRadius){
            a.hp-=TANK.shellDamageAlly; this.burst(a.group.position.clone().add(new THREE.Vector3(0,1.2,0)),0x8a1f1f,8,1.6,0.5)
            if(a.hp<=0) this.audio.thud() } }
        this.scene.remove(sh.mesh); sh.mesh.geometry.dispose(); this.shells.splice(i,1) } }
    if(!this.tank||!this.tankAlive) return
    const tp=this.tank.position
    if(!this.inPlane&&this.physicsReady){ const dx=this.pos.x-tp.x, dz=this.pos.z-tp.z, d=Math.hypot(dx,dz)
      if(d>0.01&&d<2.7&&this.pos.y<3) this.physics.teleport(tp.x+dx/d*2.7,Math.max(0.95,this.pos.y-0.67),tp.z+dz/d*2.7) }
    const cands=[{kind:'player' as const,dist:tp.distanceTo(this.pos),alive:!this.finished,altitude:this.pos.y},
      ...this.allies.map(a=>({kind:'ally' as const,dist:tp.distanceTo(a.group.position),alive:a.hp>0,altitude:0}))]
    const target=pickTankTarget(cands)
    this.tankAmmoState=stepTankAmmo(this.tankAmmoState,dt,false)
    if(!target){ this.tankSpeed=damp(this.tankSpeed,0,1.5,dt); tp.y=damp(tp.y,0,6,dt); return }
    const targetPos=target.kind==='player'?this.pos.clone()
      :this.allies.reduce((best,a)=>a.hp>0&&tp.distanceTo(a.group.position)<tp.distanceTo(best)?a.group.position.clone().add(new THREE.Vector3(0,1.2,0)):best,
        new THREE.Vector3(0,1.2,-40))
    // hull advances on the shooter team, turret tracks the target
    const toTarget=targetPos.clone().sub(tp); toTarget.y=0
    const dist=toTarget.length()
    if(dist>0.1){ const hullYaw=Math.atan2(-toTarget.x,-toTarget.z)
      const prevYaw=this.tank.rotation.y
      // damped hull slew (rate-capped) + eased drive speed; the hull
      // drives along its own forward, never slides sideways to target
      this.tank.rotation.y=dampAngle(prevYaw,hullYaw,SMOOTH.tankHullYaw,dt,0.5)
      const dy=wrapAngle(hullYaw-this.tank.rotation.y)
      const drive=tankSpeedStep(this.tankSpeed,dist,dt,Math.abs(dy)<0.6)
      this.tankSpeed=drive.speed
      if(drive.step>0){ const fwd=new THREE.Vector3(-Math.sin(this.tank.rotation.y),0,-Math.cos(this.tank.rotation.y))
        tp.addScaledVector(fwd,drive.step)
        tp.x=clamp(tp.x,-12,12); tp.z=clamp(tp.z,-90,13)
        const [px,pz]=pushOutOfBoxes(tp.x,tp.z,this.colliderBoxes(),1.9,0.35,0); tp.x=px; tp.z=pz }
      // track/wheel roll + suspension bob/lean from real speed & turn
      this.tankTrackPhase+=this.tankSpeed*dt/0.34
      if(this.tankWheels[0]?.parent?.visible)
        for(const w of this.tankWheels) w.rotation.x=this.tankTrackPhase
      const speedF=Math.min(1,this.tankSpeed/TANK.speed)
      const yawRate=dt>0?wrapAngle(this.tank.rotation.y-prevYaw)/dt:0
      tp.y=Math.sin(this.tankTrackPhase*2)*0.015*speedF
      this.tank.rotation.z=damp(this.tank.rotation.z,
        clamp(-yawRate*0.05,-0.04,0.04)+Math.sin(this.tankTrackPhase)*0.006*speedF,6,dt) }
    if(this.tankTurret){ const local=this.tank.worldToLocal(targetPos.clone())
      const wantYaw=Math.atan2(-local.x,-(local.z-0.45))
      this.tankTurret.rotation.y=dampAngle(this.tankTurret.rotation.y,wantYaw,SMOOTH.tankTurretYaw,dt,TANK.turretRate)
      const horiz=Math.hypot(local.x,local.z-0.45)
      this.tankTurret.rotation.x=damp(this.tankTurret.rotation.x,
        clamp(-Math.atan2(targetPos.y-2.4,Math.max(horiz,1)),-0.32,0.18),SMOOTH.tankTurretPitch,dt) }
    // main gun: shell counter + reload discipline, lead the target a little
    this.tankFireCd-=dt
    if(this.tankFireCd<=0&&this.tankAmmoState.shells>0&&dist<78&&dist>7){
      this.tankFireCd=TANK.fireInterval*rand(0.85,1.2)
      this.tankAmmoState=stepTankAmmo(this.tankAmmoState,0,true)
      const muzzle=new THREE.Vector3(0,0.45,-5.1)
      if(this.tankTurret) this.tankTurret.localToWorld(muzzle)
      const aim=targetPos.clone(); aim.x+=rand(-1.6,1.6); aim.z+=rand(-1.6,1.6)
      const vel=aim.sub(muzzle).normalize().multiplyScalar(TANK.shellSpeed)
      vel.y+=dist*0.028 // slight arc
      const mesh=new THREE.Mesh(new THREE.SphereGeometry(0.13,8,6),
        new THREE.MeshBasicMaterial({color:0xffc46b}))
      mesh.position.copy(muzzle); this.scene.add(mesh)
      this.shells.push({mesh,vel,life:4})
      this.tracer(muzzle,muzzle.clone().add(vel.clone().normalize().multiplyScalar(6)),0xffd34d)
      this.burst(muzzle,0xffc46b,10,2.4,0.3,0.1); this.audio.aaShot() }
  }
  private flagTexture(){
    const c=document.createElement('canvas'); c.width=256; c.height=160
    const g=c.getContext('2d')!
    g.fillStyle='#a51f1f'; g.fillRect(0,0,256,160) // historical flag field
    g.fillStyle='#f2ede2'; g.beginPath(); g.arc(128,80,52,0,Math.PI*2); g.fill()
    g.strokeStyle='#151515'; g.lineWidth=17; g.lineCap='square'
    // hooked-cross emblem, drawn as four bent arms (historical detail)
    for(let i=0;i<4;i++){ const a=i*Math.PI/2+0.42
      const x1=128+Math.cos(a)*10, y1=80+Math.sin(a)*10
      const x2=128+Math.cos(a)*34, y2=80+Math.sin(a)*34
      const x3=x2+Math.cos(a+Math.PI/2)*30, y3=y2+Math.sin(a+Math.PI/2)*30
      g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.lineTo(x3,y3); g.stroke() }
    g.fillStyle='rgba(60,40,30,0.25)'
    for(let i=0;i<40;i++) g.fillRect(Math.random()*256,Math.random()*160,8,3) // weathering
    const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; return tex
  }
  private buildFlags(){
    if(this.mission.theme==='house') return
    const tex=this.flagTexture()
    for(const spot of FLAG_POLES){
      const g=new THREE.Group(); g.position.set(spot.x,0,spot.z)
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.09,7.6,8),this.mat(0x3a3d40,0.5))
      pole.position.y=3.8; g.add(pole)
      const finial=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),this.mat(0xc9a44a,0.35))
      finial.position.y=7.72; g.add(finial)
      const flag=new THREE.Mesh(new THREE.PlaneGeometry(2.5,1.55,8,4),
        new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:0.9}))
      flag.position.set(spot.x<0?1.28:-1.28,6.75,0); flag.name='flagCloth'; g.add(flag)
      const base=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.7,0.5,10),this.mat(0x6d675c,0.9))
      base.position.y=0.25; g.add(base)
      g.traverse(o=>{o.castShadow=true}); this.scene.add(g); this.flags.push(g) }
  }
  /** Uploaded wehrmacht_soldier (unrigged A-pose) as static flag
   * sentries — feasible use without breaking combat poses. */
  private placeFlagSentries(){
    const tpl=this.templates.get('soldier'); if(!tpl||this.mission.theme==='house') return
    FLAG_POLES.slice(0,2).forEach((spot,i)=>{
      const model=tpl.clone(true)
      const b=new THREE.Box3().setFromObject(model); const h=Math.max(b.max.y-b.min.y,0.001)
      model.scale.setScalar(1.8/h)
      model.position.set(spot.x+(spot.x<0?1.1:-1.1),-b.min.y*(1.8/h),spot.z+0.8)
      model.rotation.y=i?Math.PI*0.85:Math.PI*1.15
      this.scene.add(model); this.mergeModelMeshes(model) })
  }
  private makeFighter(soviet=false):THREE.Group{
    const g=new THREE.Group()
    const tpl=this.templates.get(soviet?'sovietfighter':'bf109')
    if(tpl){ const model=tpl.clone(true); model.name='fighterModel'
      const b=new THREE.Box3().setFromObject(model); const sz=new THREE.Vector3(); b.getSize(sz)
      model.scale.setScalar((soviet?10.2:9.9)/Math.max(sz.x,sz.y,sz.z,0.001)); model.rotation.y=soviet?SOVIET_MODEL_YAW:BF109_MODEL_YAW
      model.updateMatrixWorld(true)
      const b2=new THREE.Box3().setFromObject(model); const c=new THREE.Vector3(); b2.getCenter(c)
      model.position.set(-c.x,-c.y,-c.z)
      g.add(model); this.mergeModelMeshes(model)
    } else { // release-safe original procedural fighter, nose -Z
      const body=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.24,8.8,10),this.mat(soviet?0x4a5d3a:0x5a6252,0.55))
      body.rotation.x=Math.PI/2; g.add(body)
      const wing=new THREE.Mesh(new THREE.BoxGeometry(9.9,0.14,1.7),this.mat(0x525c4a,0.55)); wing.position.z=-0.6; g.add(wing)
      const tail=new THREE.Mesh(new THREE.BoxGeometry(3,0.12,1),this.mat(0x525c4a,0.55)); tail.position.z=4; g.add(tail)
      const fin=new THREE.Mesh(new THREE.BoxGeometry(0.12,1.3,1.1),this.mat(soviet?0xb03024:0xc9a44a,0.55)); fin.position.set(0,0.6,4); g.add(fin)
      const nose=new THREE.Mesh(new THREE.CylinderGeometry(0.44,0.44,0.7,10),this.mat(0xc9a44a,0.5))
      nose.rotation.x=Math.PI/2; nose.position.z=-4.3; g.add(nose)
      const canopy=new THREE.Mesh(new THREE.SphereGeometry(0.42,12,8),this.mat(0x2c3844,0.25))
      canopy.scale.set(0.8,0.7,1.7); canopy.position.set(0,0.48,0.5); g.add(canopy)
    }
    const propG=new THREE.Group(); propG.name='prop'; propG.position.z=soviet?SOVIET_PROP_Z:BF109_PROP_Z
    for(let i=0;i<3;i++){ const blade=new THREE.Mesh(new THREE.BoxGeometry(0.16,1.55,0.05),this.mat(0x1c1c1c,0.4))
      blade.position.y=0.78; const pivot=new THREE.Group(); pivot.rotation.z=i*Math.PI*2/3; pivot.add(blade); propG.add(pivot) }
    const disc=new THREE.Mesh(new THREE.CircleGeometry(1.6,24),new THREE.MeshBasicMaterial({color:0x222222,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}))
    propG.add(disc); g.add(propG)
    g.traverse(o=>{o.castShadow=true})
    return g
  }
  private buildPlayerPlane(){
    const g=this.makeFighter(true) // Soviet Yak fighter, not captured Bf 109
    for(let i=0;i<DOGFIGHT.wingmen;i++){ const w=this.makeFighter(true)
      w.position.set(i?14:-14,26,-70-i*18); this.scene.add(w); this.wingmen.push(w) }
    g.position.set(MISSION08.planeSpawn.x,MISSION08.planeSpawn.y,MISSION08.planeSpawn.z)
    this.scene.add(g); this.playerPlane=g; this.playerProp=g.getObjectByName('prop')
    // signpost ring so the plane is findable from spawn
    const ring=new THREE.Mesh(new THREE.RingGeometry(5.4,5.9,36),
      new THREE.MeshBasicMaterial({color:0x7ab8d4,transparent:true,opacity:0.75,side:THREE.DoubleSide,depthWrite:false}))
    ring.rotation.x=-Math.PI/2; ring.position.set(MISSION08.planeSpawn.x,0.09,MISSION08.planeSpawn.z)
    this.scene.add(ring)
  }
  private applyPlayerPlaneModel(){
    if(!this.playerPlane||this.playerPlane.userData.realModel||!this.templates.has('sovietfighter')) return
    if(this.playerPlane.getObjectByName('fighterModel')){ this.playerPlane.userData.realModel=true; return }
    this.playerPlane.userData.realModel=true
    const pos=this.playerPlane.position.clone(), rot=this.playerPlane.rotation.clone()
    this.scene.remove(this.playerPlane)
    const g=this.makeFighter(true); g.position.copy(pos); g.rotation.copy(rot)
    for(const w of this.wingmen){ const wp=w.position.clone(); const wg=this.makeFighter(true); wg.position.copy(wp); this.scene.remove(w); this.scene.add(wg); this.wingmen[this.wingmen.indexOf(w)]=wg }
    this.scene.add(g); this.playerPlane=g; this.playerProp=g.getObjectByName('prop')
  }
  private enterPlane(){
    if(!this.playerPlane||this.inPlane) return
    this.inPlane=true; this.ads=false; this.mouseDown=false
    this.yaw=this.playerPlane.rotation.y; this.pitch=0
    this.planeVisYaw=this.yaw; this.planeVisPitch=0; this.planeVisBank=this.flight.bank
    this.planeCamSm=null; this.planeLookSm=null
    this.notice=PLANE_CONTROLS_HINT; this.noticeT=6
    if(!this.planeSpawned) this.spawnPlane() // enemy fighter is up
  }
  private exitPlane(){
    if(!this.playerPlane) return
    this.inPlane=false; this.mouseDown=false
    const p=this.playerPlane.position
    const exit=new THREE.Vector3(clamp(p.x+3.4,-12,12),0,clamp(p.z+1,-90,13))
    if(this.physicsReady) this.physics.teleport(exit.x,0.95,exit.z)
    this.moveVel={x:0,z:0}; this.bobAmp=0
    this.pos.set(exit.x,1.62,exit.z); this.pitch=0
    this.notice='Out of the plane — E by your Soviet Yak to fly again'; this.noticeT=3
  }
  private firePlaneGuns(dt:number){
    this.planeFireCd-=dt
    const firing=this.mouseDown||this.keys.has('Space')
    if(!firing||this.planeFireCd>0||!this.playerPlane) return
    if(this.planeAmmo<=0){ this.notice='Plane guns empty — land and use the AT/AA guns'; this.noticeT=3; this.planeFireCd=0.5; return }
    this.planeFireCd=PLANE.fireInterval; this.planeAmmo--; this.planeWing*=-1
    this.audio.aaShot(); this.muzzle.intensity=16
    const dir=new THREE.Vector3(-Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch))
    const right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw))
    const from=this.playerPlane.position.clone().add(right.multiplyScalar(this.planeWing*2.1)).add(dir.clone().multiplyScalar(2))
    const to=from.clone().add(dir.clone().multiplyScalar(160))
    this.tracer(from,to,0xffe27a)
    // plane guns damage enemy plane, tank and soldiers
    if(this.plane&&this.planeState.state!=='gone'&&this.planeState.state!=='crashing'){
      const t=this.raySphere(from,dir,this.plane.position,3.4)
      if(t!==null){ this.damageEnemyPlane(gunDamage('plane-guns','plane')); return } }
    if(this.tankAlive&&this.tank){
      const t=this.raySphere(from,dir,this.tank.position.clone().add(new THREE.Vector3(0,1.4,0)),2.8)
      if(t!==null){ this.damageTank(gunDamage('plane-guns','tank'),
        from.clone().add(dir.clone().multiplyScalar(t))); return } }
    for(const e of this.enemies){ if(e.state==='dead') continue
      const t=this.raySphere(from,dir,e.group.position.clone().add(new THREE.Vector3(0,1.1,0)),0.85)
      if(t!==null){ e.hp-=gunDamage('plane-guns','soldier'); e.state='combat'; e.flinch=0.28
        this.burst(e.group.position.clone().add(new THREE.Vector3(0,1.1,0)),0x8a1f1f,8,1.6,0.5)
        if(e.hp<=0) this.killEnemy(e); return } }
  }
  private updatePlayerPlane(dt:number){
    if(!this.playerPlane) return
    const p=this.playerPlane.position
    if(this.playerProp) this.playerProp.rotation.z+=dt*(6+this.flight.throttle*64)
    if(!this.inPlane) return
    const step=stepFlight(this.flight,{
      throttleUp:this.keys.has('KeyW'), throttleDown:this.keys.has('KeyS'),
      bankLeft:this.keys.has('KeyA'), bankRight:this.keys.has('KeyD') },dt,p.y)
    this.flight=step.state; this.yaw+=step.yawDelta
    this.pitch=clamp(this.pitch,-0.62,0.62)
    const dir=new THREE.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw))
    p.addScaledVector(dir,this.flight.speed*dt)
    p.y+=flightVerticalSpeed(this.flight.speed,this.pitch,p.y)*dt
    p.x=clamp(p.x,PLANE.bounds.minX,PLANE.bounds.maxX)
    p.z=clamp(p.z,PLANE.bounds.minZ,PLANE.bounds.maxZ)
    if(p.y<PLANE.bounds.minY){ // ground: roll, or a hard arrival hurts
      if(this.pitch<-0.34&&this.flight.speed>24&&!this.finished){
        this.health-=22; this.damageFlash=0.6; this.audio.hurt(); this.burst(p,0xcbb98a,22,4,0.9,0.1)
        this.notice='Hard landing! Pull up (mouse) and slow down (S)'; this.noticeT=3.5
        if(this.health<=0){ this.finished=true; document.exitPointerLock(); this.cb.onDeath() } }
      p.y=PLANE.bounds.minY; if(this.pitch<0) this.pitch*=0.6 }
    p.y=Math.min(p.y,PLANE.bounds.maxY)
    // visual attitude damped toward sim attitude: mouse steps and bank
    // changes roll in smoothly instead of snapping the airframe
    this.planeVisYaw=dampAngle(this.planeVisYaw,this.yaw,SMOOTH.planeVisual,dt)
    this.planeVisPitch=damp(this.planeVisPitch,this.pitch,SMOOTH.planeVisual,dt)
    this.planeVisBank=damp(this.planeVisBank,this.flight.bank,7,dt)
    this.planeRollPhase+=this.flight.speed*dt*1.4
    const groundRumble=p.y<=PLANE.bounds.minY+0.05
      ?Math.sin(this.planeRollPhase)*0.012*Math.min(1,this.flight.speed/15):0
    this.playerPlane.rotation.order='YXZ'
    this.playerPlane.rotation.y=this.planeVisYaw // nose -Z = heading (-sin,-cos)
    this.playerPlane.rotation.x=-this.planeVisPitch
    this.playerPlane.rotation.z=this.planeVisBank+groundRumble
    this.pos.copy(p).add(new THREE.Vector3(0,0.4,0))
    if(planeCanTakeOff(this.flight.speed)&&p.y>9&&!this.m8.tookOff){
      this.m8.tookOff=true; this.notice='Airborne! '+DOGFIGHT.radio[0]+' Shoot: Space / left mouse · aim at ◎'; this.noticeT=6 }
    if(this.m8.enemyPlaneDown&&!this.m8.landed){
      const d=Math.hypot(p.x-MISSION08.landingMarker.x,p.z-MISSION08.landingMarker.z)
      if(planeLanded(this.flight.speed,p.y,d)){ this.m8.landed=true
        this.notice='Landed on the marker — mission complete!'; this.noticeT=5 } }
    this.firePlaneGuns(dt)
    // camera: external chase (default, whole plane) or cockpit (C)
    this.viewmodel.visible=false
    if(this.planeCam===1){ this.camera.position.copy(p).add(new THREE.Vector3(0,0.85,0))
        .add(dir.clone().multiplyScalar(0.6))
      this.camera.rotation.order='YXZ'; this.camera.rotation.y=this.yaw
      this.camera.rotation.x=this.pitch; this.camera.rotation.z=this.planeVisBank*0.7 }
    else { // chase camera damped (position + look target): rigid attach
      // amplified every mouse step into camera jitter
      const back=new THREE.Vector3(Math.sin(this.planeVisYaw),0,Math.cos(this.planeVisYaw))
      const wantCam=p.clone().add(back.multiplyScalar(13.5)).add(new THREE.Vector3(0,4.6,0))
      const visDir=new THREE.Vector3(-Math.sin(this.planeVisYaw),0,-Math.cos(this.planeVisYaw))
      const wantLook=p.clone().add(visDir.multiplyScalar(18)).add(new THREE.Vector3(0,0.6,0))
      if(!this.planeCamSm||this.planeCamSm.distanceTo(wantCam)>40){ this.planeCamSm=wantCam; this.planeLookSm=wantLook }
      else { this.planeCamSm.lerp(wantCam,1-Math.exp(-SMOOTH.planeCam*dt))
        this.planeLookSm!.lerp(wantLook,1-Math.exp(-12*dt)) }
      this.camera.position.copy(this.planeCamSm)
      this.camera.lookAt(this.planeLookSm!) }
    this.audio.planeEngine(4+ (1-this.flight.throttle)*10)
  }
  // ---------- Phase 18: AA gun + Bf 109 aircraft encounter ----------
  private buildAA(){
    if(this.mission.theme==='house') return
    const g=new THREE.Group(); g.position.set(6.5,0,-4)
    const sand=new THREE.Mesh(new THREE.TorusGeometry(1.7,0.42,8,18),this.mat(0x8a7a58))
    sand.rotation.x=Math.PI/2; sand.position.y=0.32; sand.castShadow=true; g.add(sand)
    const base=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.7,0.7,10),this.mat(0x4e5548,0.6))
    base.position.y=0.35; g.add(base)
    const barrelG=new THREE.Group(); barrelG.position.y=0.95
    for(const bx of[-0.16,0.16]){ const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.055,2.3,8),this.mat(0x2e3236,0.4))
      barrel.rotation.x=Math.PI/2; barrel.position.set(bx,0,-1.05); barrelG.add(barrel) }
    const shield=new THREE.Mesh(new THREE.BoxGeometry(1.15,0.85,0.08),this.mat(0x55604e,0.6))
    shield.position.set(0,0.1,-0.25); barrelG.add(shield)
    g.add(barrelG); this.aaBarrel=barrelG
    g.traverse(o=>{o.castShadow=true}); this.scene.add(g); this.aaGun=g
    this.colliders.push({min:new THREE.Vector3(5.6,0,-4.9),max:new THREE.Vector3(7.4,1.3,-3.1)})
  }
  private applyAAModel(){
    const tpl=this.templates.get('aagun'); if(!tpl||!this.aaGun||this.aaGun.userData.realModel) return
    this.aaGun.userData.realModel=true
    const model=tpl.clone(true)
    const b=new THREE.Box3().setFromObject(model); const sz=new THREE.Vector3(); b.getSize(sz)
    model.scale.setScalar(2.6/Math.max(sz.x,sz.y,sz.z,0.001))
    model.position.y=-b.min.y*model.scale.x+0.1
    this.aaGun.add(model); this.mergeModelMeshes(model)
  }
  private toggleAA(){
    if(!this.aaGun) return
    if(this.inAA){ this.inAA=false; this.aaGunState={...this.aaGunState,state:'idle'}
      this.yaw=this.aaYaw; this.pitch=0; return }
    if(this.pos.distanceTo(this.aaGun.position)<3.4){ this.inAA=true; this.ads=false
      this.aaSeat.copy(this.aaGun.position).add(new THREE.Vector3(0,0,1.6))
      this.aaYaw=this.yaw; this.aaPitch=clamp(Math.max(0.18,this.pitch),0.05,1.2)
      this.aaGunState={...this.aaGunState,state:this.aaGunState.ammo>0?'manned':'reloading'}
      if(this.aaGunState.state==='reloading') this.aaReloadT=2.2 }
  }
  private updateWingmen(dt:number){
    if(this.mission.id!==8) return
    this.wingT+=dt
    this.wingmen.forEach((w,i)=>{
      const base=this.inPlane&&this.playerPlane?this.playerPlane.position:new THREE.Vector3(0,26,-60)
      const a=this.wingT*0.45+i*Math.PI
      const tx=base.x+Math.sin(a)*(34+i*10), ty=Math.max(16,base.y+4+i*3+Math.sin(this.wingT+i)*2), tz=base.z+Math.cos(a)*(34+i*10)
      const prev=w.position.clone()
      w.position.set(damp(w.position.x,tx,0.7,dt),damp(w.position.y,ty,0.9,dt),damp(w.position.z,tz,0.7,dt))
      const vel=w.position.clone().sub(prev)
      if(vel.lengthSq()>0.0001){ const tmp=new THREE.Object3D(); tmp.position.copy(w.position)
        tmp.lookAt(w.position.clone().add(vel)); tmp.rotateZ(0.5)
        w.quaternion.slerp(tmp.quaternion,1-Math.exp(-4.5*dt)) }
      const prop=w.getObjectByName('prop'); if(prop) prop.rotation.z+=dt*55
      if(this.plane&&this.planeState.state==='attack'&&Math.random()<dt*0.7)
        this.tracer(w.position.clone(),this.plane.position.clone(),0x9fd4ff) // wingman covering fire
    })
  }
  private spawnPlane(){
    this.planeSpawned=true; this.planeT=0; this.planeState={hp:100,state:'attack'}
    const g=this.makeFighter() // Phase87 nose-forward model + spinning prop
    g.position.set(-70,34,-95); this.scene.add(g); this.plane=g
  }
  private updateAircraft(dt:number){
    this.aaCd-=dt; this.atCd-=dt
    if(this.inAT&&this.atGun){ // Phase87 AT gun seat + ammo/reload
      this.camera.position.set(this.atGun.position.x,1.8,this.atGun.position.z+1.9)
      this.camera.rotation.order='YXZ'; this.camera.rotation.y=this.atYaw; this.camera.rotation.x=this.atPitch
      this.atAmmoState=stepEmplacement(this.atAmmoState,dt,false,AT_GUN.shells,AT_GUN.reloadTime)
      if(this.mouseDown) this.fireATGun() }
    if(this.atBarrel){ this.atBarrel.rotation.y=dampAngle(this.atBarrel.rotation.y,this.inAT?this.atYaw:0.25,SMOOTH.barrel,dt)
      this.atBarrel.rotation.x=damp(this.atBarrel.rotation.x,this.inAT?-this.atPitch:0,SMOOTH.barrel,dt) }
    if(this.aaBarrel&&this.inAA){ this.aaBarrel.rotation.y=dampAngle(this.aaBarrel.rotation.y,this.aaYaw,SMOOTH.barrel,dt)
      this.aaBarrel.rotation.x=damp(this.aaBarrel.rotation.x,-this.aaPitch,SMOOTH.barrel,dt) }
    // AA sequence (Phase19): manned -> firing -> overheat/reload -> exit.
    // Player movement + personal weapon are locked while manning (see
    // updatePlayer); heat/ammo discipline via pure aaStep state machine.
    if(this.inAA&&this.aaGun){
      this.camera.position.set(this.aaGun.position.x,1.75,this.aaGun.position.z+1.7)
      this.camera.rotation.order='YXZ'; this.camera.rotation.y=this.aaYaw; this.camera.rotation.x=this.aaPitch
      if(this.aaGunState.state==='reloading'){ this.aaReloadT-=dt
        if(this.aaReloadT<=0){ this.aaGunState=aaReloadDone(this.aaGunState); this.audio.reloadStage('mag-in') } }
      const step=aaStep(this.aaGunState,dt,this.mouseDown&&this.aaCd<=0)
      if(step.fire){ this.aaCd=0.14; this.aaGunState=step.gun
        if(this.aaGunState.state==='reloading') this.aaReloadT=2.2
        this.audio.aaShot()
        const from=this.aaGun.position.clone().add(new THREE.Vector3(0,1.2,0))
        const dir=new THREE.Vector3(-Math.sin(this.aaYaw)*Math.cos(this.aaPitch),Math.sin(this.aaPitch),-Math.cos(this.aaYaw)*Math.cos(this.aaPitch))
        const to=from.clone().add(dir.clone().multiplyScalar(150))
        this.tracer(from,to,0xffe27a); this.burst(from,0xffc46b,6,1.8,0.16,0.07); this.muzzle.intensity=20
        this.recoilVel+=0.5
        let aaHitSomething=false
        if(this.plane&&this.planeState.state!=='gone'&&this.planeState.state!=='crashing'){
          const hit=aaHit(this.aaYaw,this.aaPitch,this.plane.position.x,this.plane.position.y,this.plane.position.z,from.x,from.y,from.z)
          if(hit.hit){ aaHitSomething=true; this.damageEnemyPlane(gunDamage('aa','plane')) } }
        // Phase87 AA gun also damages the tank (owner requirement)
        if(!aaHitSomething&&this.tankAlive&&this.tank){
          const tc=this.tank.position.clone().add(new THREE.Vector3(0,1.4,0))
          const hit=aaHit(this.aaYaw,this.aaPitch,tc.x,tc.y,tc.z,from.x,from.y,from.z)
          if(hit.hit&&hit.dist<150) this.damageTank(gunDamage('aa','tank'),tc) }
      } else this.aaGunState=step.gun
    }
    // lead marker: where to aim (plane pos + velocity lead)
    if(this.plane&&this.planeState.state!=='gone'&&this.planeState.state!=='crashing'){
      if(!this.leadMarker){ this.leadMarker=new THREE.Mesh(new THREE.RingGeometry(1.5,1.9,24),
        new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}))
        this.scene.add(this.leadMarker) }
      const lead=this.plane.position.clone().add(this.planeVel.clone().multiplyScalar(0.23)) // ~0.23s of travel, frame-rate independent
      this.leadMarker.position.copy(lead); this.leadMarker.lookAt(this.camera.position)
      this.leadMarker.visible=this.inAA||this.inPlane
      this.audio.planeEngine(this.pos.distanceTo(this.plane.position))
    } else { if(this.leadMarker) this.leadMarker.visible=false; this.audio.stopEngine() }
    if(!aircraftInMission(this.mission.id)||this.mission.theme==='house') return
    if(!this.planeSpawned){ this.planeT+=dt; if(this.mission.id===8||this.planeT>14||this.objectiveIdx>=1) this.spawnPlane(); return }
    if(!this.plane||this.planeState.state==='gone') return
    const p=this.plane.position
    if(this.planeState.state==='crashing'){
      p.y-=dt*13; p.x+=dt*16; p.z+=dt*9; this.plane.rotation.z+=dt*2.4; this.plane.rotation.x+=dt*0.7
      if(Math.random()<0.7) this.smokeSprite(p.clone(),2.6)
      if(p.y<=1.2){ p.y=1.2; this.planeState={hp:0,state:'gone'}
        if(this.mission.id===8&&(this.m8.kills??0)<dogfightWaveTotal()){
          this.scene.remove(this.plane); this.planeSpawned=false; this.planeT=12 } // next bandit inbound
        this.explosionSprite(p.clone().add(new THREE.Vector3(0,1.5,0)),11)
        this.fireSprite(p.clone().add(new THREE.Vector3(0,1.6,0)),4.5); this.smokeSprite(p.clone().add(new THREE.Vector3(0,3.4,0)),3.4)
        this.audio.explosion(); this.kills++ }
      return
    }
    // banking circuit over the battlefield, strafing passes
    this.planeT+=dt
    const c=planeCircuit(this.planeT)
    const prev=p.clone()
    if(this.mission.id===8&&this.inPlane&&this.playerPlane){ // dogfight: bandit orbits/attacks player smoothly
      const pp=this.playerPlane.position, a=this.planeT*0.55
      const tx=pp.x+Math.sin(a)*55, ty=Math.max(18,pp.y+8+Math.sin(this.planeT*0.8)*6), tz=pp.z+Math.cos(a)*55
      p.x=damp(p.x,tx,0.55,dt); p.y=damp(p.y,ty,0.8,dt); p.z=damp(p.z,tz,0.55,dt)
    } else p.set(c.x,c.y,c.z)
    this.updateWingmen(dt)
    this.planeVel.copy(p).sub(prev).divideScalar(Math.max(dt,0.001)) // m/s, not per-frame
    if(this.planeVel.lengthSq()>0){ const look=p.clone().add(this.planeVel)
      // slerp toward the circuit attitude (bank included): no per-frame
      // lookAt snap if frame time varies
      const tmp=new THREE.Object3D(); tmp.position.copy(p); tmp.lookAt(look); tmp.rotateZ(c.bank)
      if(!this.plane.userData.quatInit){ this.plane.quaternion.copy(tmp.quaternion); this.plane.userData.quatInit=true }
      else this.plane.quaternion.slerp(tmp.quaternion,1-Math.exp(-SMOOTH.enemyPlaneQuat*dt)) }
    const prop=this.plane.getObjectByName('prop'); if(prop) prop.rotation.z+=dt*c.propSpeed
    if(this.planeState.state==='smoking'&&Math.random()<0.55) this.smokeSprite(p.clone(),2.2)
    // strafing: brief tracer bursts toward player area, light damage
    if(Math.sin(this.planeT*0.9)>0.93&&Math.random()<dt*7){
      const target=this.pos.clone(); target.x+=rand(-2.4,2.4); target.z+=rand(-2.4,2.4)
      this.tracer(p.clone(),target,0xff9a5e); this.burst(target,0xcbb98a,8,2,0.5)
      if(Math.random()<0.3){ this.health-=rand(2,5); this.damageFlash=0.3; this.audio.hurt()
        if(this.health<=0&&!this.finished){ this.finished=true; document.exitPointerLock(); this.cb.onDeath() } }
    }
  }
  // ---------- Phase 18: threefx CC0 sprite VFX (fire/explosion/smoke) ----------
  private vfxTex=new Map<string,THREE.Texture>()
  private async loadVfx(){
    const loader=new THREE.TextureLoader()
    for(const name of ['fire-campfire','explosion','smoke-puff','hit-spark']){
      try{ const t=await loader.loadAsync(`assets/vfx/${name}.png`); t.colorSpace=THREE.SRGBColorSpace; this.vfxTex.set(name,t) }catch{ /* optional */ } }
    if(this.disposed) return
    // animated fire on burning barrels / furnace (uploaded VFX fire)
    const spots:Record<string,[number,number,number][]>={
      factory:[[-8,1.9,-28],[8,1.9,-56],[0,2.4,-84]],
      encirclement:[[-7,1.9,-38],[7,1.9,-60]],
      final:[[-8,2.2,-40],[8,2.2,-62]],
      pavlov:[[-8,1.9,-34],[7,1.9,-58]],
      streets:[[-7,1.9,-30],[8,1.9,-66]],
      river:[[-8,1.9,-40],[7,1.9,-70]],
      house:[] }
    for(const [x,y,z] of spots[this.mission.theme]??[]) this.fireSprite(new THREE.Vector3(x,y,z),1.7)
    console.log('VFX_READY',[...this.vfxTex.keys()].join(','))
  }
  private sheetSprite(name:string,cols:number,rows:number,pos:THREE.Vector3,scale:number,fps:number,life:number){
    const base=this.vfxTex.get(name); if(!base) return
    const tex=base.clone(); tex.needsUpdate=true; tex.repeat.set(1/cols,1/rows)
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}))
    sp.position.copy(pos); sp.scale.set(scale,scale,1); this.scene.add(sp)
    this.vfxSprites.push({sp,tex,cols,rows,frame:Math.floor(Math.random()*cols),fps,life,maxLife:life})
  }
  private fireSprite(pos:THREE.Vector3,scale:number){ this.sheetSprite('fire-campfire',6,6,pos,scale,14,1e9) }
  private explosionSprite(pos:THREE.Vector3,scale:number){ this.sheetSprite('explosion',9,8,pos,scale,22,72/22) }
  private smokeSprite(pos:THREE.Vector3,scale:number){ this.sheetSprite('smoke-puff',8,8,pos,scale,12,64/12) }
  private muzzleFlashSprite(){
    const base=this.vfxTex.get('hit-spark'); if(!base) return
    const pos=new THREE.Vector3(); this.muzzle.getWorldPosition(pos)
    this.sheetSprite('hit-spark',3,3,pos,0.55,30,9/30)
  }
  private updateVfx(dt:number){
    for(let i=this.vfxSprites.length-1;i>=0;i--){ const v=this.vfxSprites[i]
      v.life-=dt; v.frame+=dt*v.fps
      const total=v.cols*v.rows, f=Math.floor(v.frame)%total
      v.tex.offset.set((f%v.cols)/v.cols,1-(Math.floor(f/v.cols)+1)/v.rows)
      if(v.maxLife<1e8) (v.sp.material as THREE.SpriteMaterial).opacity=Math.max(0,Math.min(1,v.life*2))
      if(v.life<=0){ this.scene.remove(v.sp); v.tex.dispose(); (v.sp.material as THREE.Material).dispose(); this.vfxSprites.splice(i,1) } }
  }

  private loop=()=>{ if(this.disposed) return; this.raf=requestAnimationFrame(this.loop)
    const rawDt=this.clock.getDelta(); const dt=Math.min(0.05,rawDt)
    if(this.bench&&!this.benchDone&&this.physicsReady&&!this.paused){ this.benchT+=rawDt; if(this.benchT>2) this.benchStats.push(rawDt*1000) // Phase15: 2s warmup (asset load), then real frame ms; old gate gave frames=0 on slow hardware
      this.yaw=Math.sin(this.benchT*0.35)*0.9; this.keys.add('KeyW')
      if(this.benchT>=this.benchSec+2){ this.benchDone=true; this.keys.delete('KeyW')
        this.benchStats.drawCalls=this.renderer.info.render.calls; this.benchStats.triangles=this.renderer.info.render.triangles
        this.benchStats.mergeOk=this.mergeStats.ok; this.benchStats.meshesBefore=this.mergeStats.meshesBefore; this.benchStats.meshesAfter=this.mergeStats.meshesAfter;
        this.benchStats.mission=this.mission.id; this.benchStats.quality=this.settings.quality; this.benchStats.night=this.night; this.benchStats.loadMs=this.benchLoadMs;
        this.benchStats.heapMB=((performance as unknown as {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize??0)/1048576;
        try{ const gl=this.renderer.getContext(); const ext=gl.getExtension('WEBGL_debug_renderer_info'); this.benchStats.renderer=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):'' }catch{ this.benchStats.renderer='' }
        this.benchStats.adaptiveLevel=this.adaptive.level; this.benchStats.adaptiveChanges=this.adaptive.changes; this.benchStats.adaptiveReversals=this.adaptive.reversals; this.benchStats.adaptiveManual=this.adaptive.manual!==null; this.benchStats.adaptiveMode=this.settings.adaptive??'auto'; this.benchStats.grade=this.settings.grade??'cinematic'; this.benchStats.pixelRatio=this.renderer.getPixelRatio(); this.benchStats.shadowMap=this.sunLight?.shadow.mapSize.x??0; this.benchStats.fogLayers=this.fogLayers.filter(f=>f.visible).length; this.benchStats.rainCount=this.weatherCache?.rain??0; this.benchStats.reflectionMode=reflectionProfile(this.settings.quality).mode; this.benchStats.geometries=this.renderer.info.memory.geometries; this.benchStats.textures=this.renderer.info.memory.textures; this.benchStats.programs=this.renderer.info.programs?.length??0
        const sum=this.benchStats.summary(); (window as unknown as {__bench:unknown}).__bench=sum; document.title='BENCH '+JSON.stringify(sum); console.log('BENCH',JSON.stringify(sum)) } }
    this.frames++; this.fpsT+=rawDt // Phase15/16: HUD FPS from real frame time, not capped dt
    if(this.fpsT>=0.5){ this.fps=Math.round(this.frames/this.fpsT); this.frames=0; this.fpsT=0 }
    if(!this.paused&&this.physicsReady){ const nl=this.adaptive.update(rawDt*1000,rawDt); if(nl!==null) this.applyAdaptive(nl) } // Phase45 hysteresis scaling
    if(!this.paused&&!this.finished&&this.physicsReady){
      this.updatePlayer(dt); this.updateEnemies(dt); this.updateAllies(dt); this.updateAircraft(dt); this.updateTank(dt); this.updatePlayerPlane(dt); this.updateVfx(dt); this.updateObjective()
      for(const f of this.flags){ const cloth=f.getObjectByName('flagCloth'); if(cloth){ cloth.rotation.y=Math.sin(performance.now()*0.0016+f.position.z)*0.22; cloth.rotation.z=Math.sin(performance.now()*0.0021+f.position.x)*0.05 } }
      this.marker.rotation.y+=dt*1.4
      for(const pk of this.pickups){ if(pk.taken) continue; pk.mesh.rotation.y+=dt*1.8
        pk.mesh.position.y=pk.baseY+0.08+Math.sin(performance.now()*0.004)*0.05
        if(Math.hypot(this.pos.x-pk.mesh.position.x,this.pos.z-pk.mesh.position.z)<1.4&&Math.abs((this.pos.y-1.62)-pk.baseY)<2){ pk.taken=true; pk.mesh.visible=false
          if(pk.kind==='mosin') this.reserve[0]+=pk.amount; else this.reserve[1]+=pk.amount; this.reserve=capReserve(this.reserve)
          this.audio.objective(); this.burst(pk.mesh.position.clone().add(new THREE.Vector3(0,0.7,0)),0xffd34d,14,1.8,0.7) } }
      if(this.snowPts){ const arr=this.snowPts.geometry.getAttribute('position') as THREE.BufferAttribute
        for(let i=0;i<arr.count;i++){ let y=arr.getY(i)-dt*1.6; if(y<0.1)y=16; arr.setY(i,y); arr.setX(i,arr.getX(i)+Math.sin(performance.now()*0.001+i)*dt*0.5) } arr.needsUpdate=true }
      this.updateWeather(dt); if(this.dustPts){ this.dustPts.rotation.y+=dt*0.004; this.dustPts.position.y=Math.sin(performance.now()*0.0004)*0.25 }
      this.smokeCols.forEach((sm,i)=>{ sm.rotation.y+=dt*(0.05+i*0.02); const sc=1+Math.sin(performance.now()*0.003+i*1.7)*0.06; sm.scale.set(sc,1,sc) })
      this.searchlights.forEach((g,i)=>{ g.rotation.y=Math.sin(performance.now()*0.00022+i*2.1)*0.55 }) // Phase28 sweep
      this.fireLights.forEach((fl,i)=>{ fl.intensity=(12+Math.sin(performance.now()*0.02+i*3)*4+Math.random()*2)*nightLightBoost(this.night) })
      for(let i=this.particles.length-1;i>=0;i--){ const pt=this.particles[i]; pt.life-=dt
        const arr=(pt.p.geometry.getAttribute('position') as THREE.BufferAttribute)
        for(let j=0;j<arr.count;j++){ pt.v[j*3+1]-=5*dt
          arr.setXYZ(j,arr.getX(j)+pt.v[j*3]*dt,Math.max(0.03,arr.getY(j)+pt.v[j*3+1]*dt),arr.getZ(j)+pt.v[j*3+2]*dt) }
        arr.needsUpdate=true; (pt.p.material as THREE.PointsMaterial).opacity=Math.max(0,pt.life*1.6)
        if(pt.life<=0){ this.scene.remove(pt.p); pt.p.geometry.dispose(); (pt.p.material as THREE.Material).dispose(); this.particles.splice(i,1) } }
      for(let i=this.tracers.length-1;i>=0;i--){ const t=this.tracers[i]; t.life-=dt
        ;(t.line.material as THREE.LineBasicMaterial).opacity=Math.max(0,t.life*10)
        if(t.life<=0){ this.scene.remove(t.line); t.line.geometry.dispose(); (t.line.material as THREE.Material).dispose(); this.tracers.splice(i,1) } }
      this.noticeT=Math.max(0,this.noticeT-dt); this.hitmark=Math.max(0,this.hitmark-dt); this.damageFlash=Math.max(0,this.damageFlash-dt)
      const o=this.mission.objectives[this.objectiveIdx]
      this.hudAcc+=dt; if(hudDue(this.hudAcc,this.hitmark>0||this.damageFlash>0)){ this.hudAcc=0; this.cb.onHud({ health:Math.ceil(this.health), ammo:this.ammo[this.weaponIdx], reserve:this.reserve[this.weaponIdx],
        weapon:WEAPONS[this.weaponIdx].name, objective:o?o.text:'Mission complete',
        enemiesLeft:this.enemies.filter(e=>e.state!=='dead').length, kills:this.kills, fps:this.fps,
        hitmark:this.hitmark, damageFlash:this.damageFlash, reloading:this.reloadT>0,
        distance:o?Math.round(Math.hypot(this.pos.x-o.x,(this.pos.y-1.62)-(o.y??0),this.pos.z-o.z)):0,
        squad:this.allies.map(a=>`${a.name} ${Math.max(0,Math.ceil(a.hp))}`).join(' · ')+(this.squadHold?' · HOLD (F)':' · FOLLOW (F)'),
        notice:this.noticeT>0?this.notice:'',
        loading:this.assetsTotal&&this.assetsLoaded<this.assetsTotal?`Loading assets ${this.assetsLoaded}/${this.assetsTotal}…`:'',
        role:(()=>{ const alive=this.enemies.filter(e=>e.state!=='dead'); return alive.length?`Hostiles: ${alive.map(e=>ENEMY_ROLES[e.role].label).join(', ')}`:'' })(),
        prompt:this.inPlane?PLANE_CONTROLS_HINT
          :this.inAT?`AT GUN — shells ${this.atAmmoState.ammo}/${AT_GUN.shells}${this.atAmmoState.reloadT>0?' RELOADING…':''} · mouse aim · click fire (tank + plane) · E exit`
          :this.inAA?(this.aaGunState.state==='overheated'?'AA GUN OVERHEATED — let it cool · E exit':this.aaGunState.state==='reloading'?'AA GUN RELOADING… · E exit':'AA GUN — mouse aim at ◇ lead marker · hold fire (plane + tank) · E exit')
          :(this.playerPlane&&this.pos.distanceTo(this.playerPlane.position)<5.5?'E — enter your Soviet Yak fighter ✈ (W throttle · mouse steer · A/D bank · Space shoot · C camera)'
          :this.atGun&&this.pos.distanceTo(this.atGun.position)<3.4?'E — man the anti-tank gun'
          :this.aaGun&&this.pos.distanceTo(this.aaGun.position)<3.4?'E — man the AA gun'
          :(()=>{ const n=this.nearInteractable(); return n?`E — ${n.def.label}${n.readyIn>0?` (ready in ${Math.ceil(n.readyIn)}s)`:''}`:'' })()),
        aircraft:this.planeSpawned&&this.planeState.state!=='gone'&&this.plane?(()=>{ const cue=targetCue(this.plane.position.x-this.pos.x,this.plane.position.z-this.pos.z,this.yaw)
          return `▼ Bf 109 ${cue.arrow} ${cue.dist}m · HP ${Math.ceil(this.planeState.hp)}${this.mission.id===8?` · bandits ${this.m8.kills??0}/${dogfightWaveTotal()} · wingmen Orlov+Petrov`:''} · ◎ AIM HERE · Space/left-mouse shoot` })():'',
        weaponIdx:this.weaponIdx,
        reloadPct:this.reloadT>0?Math.round((1-this.reloadT/WEAPONS[this.weaponIdx].reloadTime)*100):0,
        spread:Math.round((this.ads?4:11)+Math.abs(this.recoil)*16+(this.mouseDown?5:0)),
        bearing:o?relativeBearing(this.pos.x,this.pos.z,this.yaw,o.x,o.z):0,
        aaAmmo:this.aaGunState.ammo, aaHeat:Math.round(this.aaGunState.heat*100),
        planeHp:Math.max(0,Math.ceil(this.planeState.hp)),
        encounter:encounterFor(this.mission.id,Math.min(this.objectiveIdx,this.mission.objectives.length-1)).label,
        checkpoint:checkpointLabel(Math.min(this.objectiveIdx,this.mission.objectives.length-1),this.mission.objectives.length),
        difficulty:DIFFICULTIES[this.difficulty].label,
        vehicle:this.inPlane?`✈ Soviet Yak · throttle ${Math.round(this.flight.throttle*100)}% · speed ${Math.round(this.flight.speed*3.6)} km/h · alt ${Math.max(0,Math.round((this.playerPlane?.position.y??0)-1.7))} m · guns ${this.planeAmmo}/${PLANE.ammo} · ${this.planeCam?'cockpit':'external'} cam (C)`
          :this.inAT?`AT GUN shells ${this.atAmmoState.ammo}/${AT_GUN.shells}${this.atAmmoState.reloadT>0?' · RELOADING':''}`
          :this.tankAlive?`⚠ Panzer IV HP ${Math.max(0,Math.ceil(this.tankHp))}/${TANK.hp} · tank shells ${this.tankAmmoState.shells}/${TANK.shells}${this.tankAmmoState.reloadT>0?' (reloading)':''} — AT gun (E, west) / AA gun (E, east) hurt it`
          :'',
        tankAmmo:this.tankAmmoState.shells, tankHp:Math.max(0,Math.ceil(this.tankHp)),
        planeAmmo:this.planeAmmo, atAmmo:this.atAmmoState.ammo }) }
    }
    if(this.dofEl){ const o=dofOpacity(this.ads,this.settings.quality); this.dofEl.style.opacity=String(o); this.dofEl.style.display=o>0?'block':'none' } // Phase83/86
    if(this.mbEl){ const av=dt>0?Math.hypot(this.yaw-this.prevYaw,this.pitch-this.prevPitch)/dt:0 // Phase84
      const mo=motionBlurStrength(av,this.settings.quality)*0.85; this.mbEl.style.opacity=String(mo); this.mbEl.style.display=mo>0.02?'block':'none' }
    this.prevYaw=this.yaw; this.prevPitch=this.pitch
    { const ssp=softShadowProfile(this.settings.quality) // Phase79 shadow camera follows player, snapped
      if(ssp.followPlayer&&this.sunLight){ const look=lookForMode(this.mission.theme,this.night)
        const tx=shadowSnap(this.pos.x,ssp.snap), tz=shadowSnap(this.pos.z,ssp.snap)
        this.sunLight.target.position.set(tx,0,tz)
        this.sunLight.position.set(tx+look.sunPos[0]*0.7,look.sunPos[1],tz+look.sunPos[2]*0.7) } }
    if(this.settings.quality==='medium'&&this.renderer.shadowMap.enabled){ this.shadowFrame++; this.renderer.shadowMap.needsUpdate=this.shadowFrame%2===0 } this.renderer.render(this.scene,this.camera) }
}
