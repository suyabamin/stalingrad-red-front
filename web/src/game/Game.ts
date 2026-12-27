import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MISSIONS, WEAPONS, SPEEDS, clamp, damageFalloff, type MissionDef } from './data'
import { GameAudio } from './audio'
import type { BoxDef, Physics } from './physics'

export interface HudState { health:number; ammo:number; reserve:number; weapon:string; objective:string; enemiesLeft:number; kills:number; fps:number; hitmark:number; damageFlash:number; reloading:boolean; distance:number }
export interface Settings { quality:'low'|'medium'|'high'; sensitivity:number; volume:number }
type Cb = { onHud:(h:HudState)=>void; onComplete:(kills:number)=>void; onDeath:()=>void; onPause:()=>void }

interface Enemy { group:THREE.Group; hp:number; state:'patrol'|'combat'|'dead'; shootCd:number; strafeDir:number; strafeT:number; home:THREE.Vector3; walkPhase:number; rifle:THREE.Group }
interface Collider { min:THREE.Vector3; max:THREE.Vector3 }

const rand=(a:number,b:number)=>a+Math.random()*(b-a)
// deterministic-ish placement per mission
function seeded(seed:number){ let s=seed*9973+17; return ()=>{ s=(s*16807)%2147483647; return s/2147483647 } }

export class Game {
  private renderer: THREE.WebGLRenderer; private scene=new THREE.Scene(); private camera: THREE.PerspectiveCamera
  private clock=new THREE.Clock(); private raf=0; private disposed=false
  private keys=new Set<string>(); private yaw=0; private pitch=0
  private pos=new THREE.Vector3(0,1.7,8); private velY=0; private grounded=true; private crouch=false
  private health=100; private weaponIdx=0; private ammo=[5,35]; private reserve=[40,175]
  private fireCd=0; private reloadT=0; private mouseDown=false; private ads=false
  private enemies: Enemy[]=[]; private colliders: Collider[]=[]; private solids: THREE.Object3D[]=[]
  private objectiveIdx=0; private kills=0; private mission: MissionDef
  private viewmodel=new THREE.Group(); private muzzle=new THREE.PointLight(0xffb45e,0,9)
  private particles: {p:THREE.Points; v:Float32Array; life:number}[]=[]
  private tracers: {line:THREE.Line; life:number}[]=[]
  private audio=new GameAudio(); private physics!: Physics; physicsReady=false; private settings: Settings; private cb: Cb
  private hitmark=0; private damageFlash=0; private stepT=0; private fps=60; private fpsT=0; private frames=0
  private marker!: THREE.Mesh; private paused=false; private templates=new Map<string,THREE.Group>(); private wreckGroup?:THREE.Group; private texCache=new Map<string,THREE.MeshStandardMaterial>(); private finished=false; private recoil=0
  private onKeyDown=(e:KeyboardEvent)=>{ this.keys.add(e.code)
    if(e.code==='Digit1') this.switchWeapon(0); if(e.code==='Digit2') this.switchWeapon(1)
    if(e.code==='KeyR') this.startReload()
    if(e.code==='Space') e.preventDefault() }
  private onKeyUp=(e:KeyboardEvent)=>this.keys.delete(e.code)
  private onMouseMove=(e:MouseEvent)=>{ if(document.pointerLockElement!==this.renderer.domElement||this.paused) return
    const s=0.0022*this.settings.sensitivity; this.yaw-=e.movementX*s; this.pitch=clamp(this.pitch-e.movementY*s,-1.45,1.45) }
  private onMouseDown=(e:MouseEvent)=>{ if(this.paused||this.finished) return
    if(document.pointerLockElement!==this.renderer.domElement){ this.renderer.domElement.requestPointerLock(); return }
    if(e.button===0) this.mouseDown=true; if(e.button===2) this.ads=true }
  private onMouseUp=(e:MouseEvent)=>{ if(e.button===0) this.mouseDown=false; if(e.button===2) this.ads=false }
  private onCtx=(e:Event)=>e.preventDefault()
  private onResize=()=>{ this.camera.aspect=innerWidth/innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth,innerHeight) }
  private onLockChange=()=>{ if(document.pointerLockElement!==this.renderer.domElement && !this.finished && !this.disposed) this.cb.onPause() }

  constructor(container:HTMLElement, missionId:number, settings:Settings, cb:Cb){
    this.mission=MISSIONS[missionId-1]; this.settings=settings; this.cb=cb
    this.renderer=new THREE.WebGLRenderer({antialias:settings.quality!=='low',powerPreference:'high-performance'})
    this.renderer.setSize(innerWidth,innerHeight)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, settings.quality==='high'?1.75:settings.quality==='medium'?1.25:1))
    this.renderer.shadowMap.enabled=settings.quality!=='low'
    this.renderer.shadowMap.type=THREE.PCFShadowMap
    container.appendChild(this.renderer.domElement)
    this.camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,0.08,400)
    this.audio.setVolume(settings.volume)
    this.buildWorld(); this.buildViewmodel(); this.spawnObjectiveEnemies(); void this.loadAssets()
    const boxes:BoxDef[]=this.colliders.map(c=>({x:(c.min.x+c.max.x)/2,y:(c.min.y+c.max.y)/2,z:(c.min.z+c.max.z)/2,w:c.max.x-c.min.x,h:c.max.y-c.min.y,d:c.max.z-c.min.z}))
    import('./physics').then(async m=>{ this.physics=new m.Physics(); await this.physics.init({x:0,y:0.95,z:8},boxes); this.physicsReady=true; console.log('RAPIER_READY',this.physics.pos()); (window as unknown as {__game:Game}).__game=this }).catch(e=>console.error('Rapier init failed',e))
    addEventListener('keydown',this.onKeyDown); addEventListener('keyup',this.onKeyUp)
    addEventListener('mousemove',this.onMouseMove); addEventListener('resize',this.onResize)
    this.renderer.domElement.addEventListener('mousedown',this.onMouseDown)
    addEventListener('mouseup',this.onMouseUp); this.renderer.domElement.addEventListener('contextmenu',this.onCtx)
    document.addEventListener('pointerlockchange',this.onLockChange)
    this.loop()
  }
  start(){ this.audio.init(); this.renderer.domElement.requestPointerLock() }
  setPaused(p:boolean){ this.paused=p; if(p){ this.mouseDown=false; document.exitPointerLock() } else { this.clock.getDelta(); this.renderer.domElement.requestPointerLock() } }
  dispose(){ this.disposed=true; cancelAnimationFrame(this.raf)
    removeEventListener('keydown',this.onKeyDown); removeEventListener('keyup',this.onKeyUp)
    removeEventListener('mousemove',this.onMouseMove); removeEventListener('resize',this.onResize)
    removeEventListener('mouseup',this.onMouseUp); document.removeEventListener('pointerlockchange',this.onLockChange)
    this.scene.traverse(o=>{ const m=o as THREE.Mesh; m.geometry?.dispose?.()
      const mat=m.material as THREE.Material|THREE.Material[]|undefined
      if(Array.isArray(mat)) mat.forEach(x=>x.dispose()); else mat?.dispose?.() })
    this.physics?.dispose(); this.renderer.dispose(); this.renderer.domElement.remove() }

  // ---------- world building (original procedural geometry) ----------
  private mat(color:number,rough=0.95){ return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:0.02}) }
  // Poly Haven CC0 textures (512px derivatives in public/assets/textures)
  private texMat(name:string,rx=2,ry=2,tint=0xffffff){
    const key=`${name}|${rx}|${ry}|${tint}`; const hit=this.texCache.get(key); if(hit) return hit
    const load=(suffix:string,srgb:boolean)=>{ const t=new THREE.TextureLoader().load(`assets/textures/${name}_${suffix}_512.jpg`)
      t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry); t.anisotropy=4
      if(srgb) t.colorSpace=THREE.SRGBColorSpace; return t }
    const m=new THREE.MeshStandardMaterial({map:load('diff',true),normalMap:load('nor_gl',false),color:tint,roughness:0.96,metalness:0.0})
    this.texCache.set(key,m); return m }
  private box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,collide=true,ry=0,matOverride?:THREE.Material){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),matOverride??this.mat(color))
    m.position.set(x,y,z); m.rotation.y=ry; m.castShadow=true; m.receiveShadow=true; this.scene.add(m); this.solids.push(m)
    if(collide&&ry===0) this.colliders.push({min:new THREE.Vector3(x-w/2,y-h/2,z-d/2),max:new THREE.Vector3(x+w/2,y+h/2,z+d/2)})
    return m }
  private buildWorld(){
    const m=this.mission, rnd=seeded(m.id)
    this.scene.background=new THREE.Color(m.sky); this.scene.fog=new THREE.Fog(m.fog,35,190)
    const sun=new THREE.DirectionalLight(0xfff0d8,2.6); sun.position.set(40,60,25)
    sun.castShadow=this.settings.quality!=='low'
    sun.shadow.mapSize.set(this.settings.quality==='high'?2048:1024,this.settings.quality==='high'?2048:1024)
    sun.shadow.camera.left=-70; sun.shadow.camera.right=70; sun.shadow.camera.top=70; sun.shadow.camera.bottom=-70; sun.shadow.camera.far=180; sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.03
    this.scene.add(sun); this.scene.add(new THREE.HemisphereLight(0xbdd3e2,0x554a3a,0.85))
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(220,260),this.texMat(m.theme==='river'?'burned_ground_01':'rubble',36,42,0xdccbb2))
    ground.rotation.x=-Math.PI/2; ground.position.z=-45; ground.receiveShadow=true; this.scene.add(ground); this.solids.push(ground)
    // street / path
    this.box(0,0.02,-45,10,0.04,190,0x4c463e,false,0,this.texMat('road_damaged',2,34,0xd6cec2))
    if(m.theme==='river'){ const water=new THREE.Mesh(new THREE.PlaneGeometry(220,42),new THREE.MeshStandardMaterial({color:0x2e5d7d,roughness:0.25,metalness:0.35}))
      water.rotation.x=-Math.PI/2; water.position.set(0,0.05,34); this.scene.add(water)
      for(let i=0;i<7;i++) this.box(-18+i*6,0.5,12,3.4,1,1.2,0x6e5b40) // landing crates
      this.box(0,1.2,16,16,0.5,3,0x77644a) }
    // ruined buildings both sides
    const brick=[0x8a5a44,0x7c5040,0x96644c,0x6f4c3c], conc=[0x8d867c,0x7d766c,0x99917f]
    for(let side=-1;side<=1;side+=2) for(let i=0;i<9;i++){
      const z=6-i*13-rnd()*4, x=side*(15+rnd()*7), w=9+rnd()*6, h=6+rnd()*11, d=8+rnd()*4
      const c=m.theme==='factory'?conc[i%3]:brick[i%4]
      const wallTex=m.theme==='factory'?'factory_brick':i%3===0?'broken_brick_wall':i%3===1?'damaged_plaster':'cracked_concrete_wall'
      this.box(x,h/2,z,w,h,d,c,true,0,this.texMat(wallTex,Math.max(1,Math.round(w/4)),Math.max(1,Math.round(h/4)),m.theme==='factory'?0xa89890:0xc4b2a4))
      this.box(x,h+0.3,z,w*0.7,0.6,d*0.7,0x3d3833,false) // broken roof slab
      for(let f=0;f<Math.floor(h/3);f++) for(let wn=0;wn<3;wn++)
        this.box(x-side*(w/2+0.06),1.8+f*3,z-d/2+1.6+wn*(d-3.2)/2,0.12,1.5,1.1,0x1c2126,false)
      if(rnd()<0.5) this.box(x-side*(w/2+1.5),0.7,z+rand(-3,3),2.6,1.4,2.2,0x6b5f4e,true,0,this.texMat('rubble',1,1,0xb0a294)) // rubble
    }
    if(m.theme==='factory'){ for(let i=0;i<5;i++){ const ch=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.5,26,10),this.mat(0x7a4a3c))
        ch.position.set(-24+i*12,13,-88); ch.castShadow=true; this.scene.add(ch) }
      for(let i=0;i<6;i++) this.box(rand(-9,9),1.1,-30-i*8,3.2,2.2,1.6,0x4e5a55) // machinery
      this.box(12,0.25,-55,0.5,0.5,80,0x333333,false); this.box(13.4,0.25,-55,0.5,0.5,80,0x333333,false) } // rails
    if(m.theme==='house'){ for(let i=0;i<5;i++){ this.box(-7,2.2,-24-i*11,1,4.4,8,0x8a6a52); this.box(7,2.2,-29-i*11,1,4.4,8,0x7c5f49) } }
    if(m.theme==='encirclement'||m.theme==='final'){ for(let i=0;i<4;i++) this.box(0,0.55,-26-i*14,20,1.1,1.4,0x5c4f38) } // trench/sandbag lines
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
    this.marker=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,7,20,1,true),
      new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:0.28,side:THREE.DoubleSide,depthWrite:false}))
    this.scene.add(this.marker); this.updateMarker()
  }
  private updateMarker(){ const o=this.mission.objectives[this.objectiveIdx]; if(o) this.marker.position.set(o.x,3.5,o.z) }

  // ---------- licensed real assets (see public/assets/ASSET_MANIFEST.md) ----------
  private async loadAssets(){
    const loader=new GLTFLoader()
    const defs:[string,string][]=[['soldier','wehrmacht_soldier'],['ruins','city_ruins'],['panzer','panzer_i'],
      ['hs129','crashed_hs129'],['barrier','concrete_road_barrier'],['crate','wooden_military_crate'],
      ['barrel','barrel_03'],['ammo','ammo_box'],['jerrycan','metal_jerrycan_green'],['cannon','cannon_01']]
    await Promise.all(defs.map(async([key,file])=>{ try{
      const gltf=await loader.loadAsync(`assets/models/${file}.glb`)
      gltf.scene.traverse(o=>{ const mm=o as THREE.Mesh; if(mm.isMesh){ mm.castShadow=true; mm.receiveShadow=true } })
      this.templates.set(key,gltf.scene as THREE.Group)
    }catch(e){ console.warn('asset failed',file,e) } }))
    if(this.disposed) return
    console.log('ASSETS_READY',[...this.templates.keys()].join(','))
    for(const e of this.enemies) this.applySoldier(e)
    // city ruins facades (CC-BY falk lochmann), raw span ~300m -> scale 0.035
    for(const [x,z,ry] of [[-13.2,-24,Math.PI/2],[13.2,-40,-Math.PI/2],[-13.2,-62,Math.PI/2],[13.2,-78,-Math.PI/2]] as const)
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
    for(const [k,x,z,ry,size] of props) this.placeModel(k,x,z,ry,undefined,size)
  }
  private placeModel(key:string,x:number,z:number,ry:number,scale?:number,targetSize?:number){
    const tpl=this.templates.get(key); if(!tpl) return
    const obj=tpl.clone(true); obj.rotation.y=ry
    if(scale!==undefined) obj.scale.setScalar(scale)
    else if(targetSize){ const b=new THREE.Box3().setFromObject(obj); const s=new THREE.Vector3(); b.getSize(s)
      obj.scale.setScalar(targetSize/Math.max(s.x,s.y,s.z,0.001)) }
    obj.position.set(x,0,z); obj.updateMatrixWorld(true)
    const b=new THREE.Box3().setFromObject(obj); obj.position.y-=b.min.y
    this.scene.add(obj); this.solids.push(obj)
  }
  private applySoldier(e:Enemy){
    const tpl=this.templates.get('soldier'); if(!tpl||e.group.userData.realModel) return
    e.group.userData.realModel=true
    for(const c of [...e.group.children]) if(c!==e.rifle) e.group.remove(c)
    const model=tpl.clone(true)
    // raw model 2.0m centred, faces +Z (toward player under lookAt); scale to 1.8m, feet at y=0
    model.scale.setScalar(0.9); model.position.y=0.9
    model.traverse(o=>{ const mm=o as THREE.Mesh; if(mm.isMesh){ const mt=(mm.material as THREE.MeshStandardMaterial).clone()
      if(mt.emissive) mt.emissive.setHex(0x1c1c1c); mm.material=mt } })
    e.group.add(model)
    e.rifle.rotation.y=Math.PI; e.rifle.position.set(0.18,1.32,0.28)
  }
  private buildViewmodel(){
    const wood=this.mat(0x6e4a2e,0.8), steel=this.mat(0x2e3236,0.45), skin=this.mat(0xc9a17c,0.8), sleeve=this.mat(0x5c6248)
    const mk=(parent:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{
      const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); q.position.set(x,y,z); parent.add(q); return q }
    // Mosin
    const mosin=new THREE.Group(); mosin.name='mosin'
    mk(mosin,0,0,-0.25,0.055,0.09,0.95,wood); mk(mosin,0,0.045,-0.72,0.03,0.03,0.5,steel)
    mk(mosin,0,-0.07,0.18,0.05,0.14,0.3,wood); mk(mosin,0.05,0.02,-0.05,0.1,0.025,0.025,steel)
    mk(mosin,0,0.09,-0.88,0.012,0.07,0.012,steel)
    mk(mosin,-0.02,-0.1,-0.55,0.07,0.07,0.16,skin); mk(mosin,0.03,-0.11,0.12,0.07,0.07,0.15,skin)
    mk(mosin,-0.05,-0.2,-0.35,0.09,0.09,0.4,sleeve)
    // PPSh
    const ppsh=new THREE.Group(); ppsh.name='ppsh'
    mk(ppsh,0,0,-0.2,0.06,0.1,0.8,wood); mk(ppsh,0,0.04,-0.62,0.045,0.06,0.34,steel)
    const drum=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.11,0.055,18),steel)
    drum.rotation.z=Math.PI/2; drum.position.set(0,-0.14,-0.18); ppsh.add(drum)
    mk(ppsh,0,-0.09,0.22,0.05,0.15,0.26,wood); mk(ppsh,0,0.1,-0.72,0.012,0.06,0.012,steel)
    mk(ppsh,-0.02,-0.1,-0.45,0.07,0.07,0.15,skin); mk(ppsh,0.03,-0.11,0.1,0.07,0.07,0.15,skin)
    mk(ppsh,-0.05,-0.2,-0.3,0.09,0.09,0.38,sleeve)
    ppsh.visible=false
    this.viewmodel.add(mosin,ppsh); this.viewmodel.scale.setScalar(0.72); this.viewmodel.position.set(0.2,-0.2,-0.5)
    this.camera.add(this.viewmodel); this.scene.add(this.camera)
    this.muzzle.position.set(0.24,-0.16,-1.5); this.camera.add(this.muzzle)
  }
  private switchWeapon(i:number){ if(i===this.weaponIdx||this.reloadT>0) return; this.weaponIdx=i
    this.viewmodel.children.forEach((c,idx)=>c.visible=idx===i); this.fireCd=Math.max(this.fireCd,0.35) }
  private startReload(){ const w=WEAPONS[this.weaponIdx]
    if(this.reloadT>0||this.ammo[this.weaponIdx]>=w.mag||this.reserve[this.weaponIdx]<=0) return
    this.reloadT=w.reloadTime; this.audio.reload() }

  private makeSoldier():Enemy{
    const g=new THREE.Group(); const uni=this.mat(0x4e5548), dark=this.mat(0x39402f), skin=this.mat(0xc9a17c,0.8)
    const legs=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.8,0.26),dark); legs.position.y=0.4; g.add(legs)
    const torso=new THREE.Mesh(new THREE.BoxGeometry(0.52,0.68,0.3),uni); torso.position.y=1.14; g.add(torso)
    const belt=new THREE.Mesh(new THREE.BoxGeometry(0.54,0.12,0.32),this.mat(0x2e2a22)); belt.position.y=0.86; g.add(belt)
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,10),skin); head.position.y=1.68; g.add(head)
    const helmet=new THREE.Mesh(new THREE.SphereGeometry(0.21,14,8,0,Math.PI*2,0,Math.PI/1.9),this.mat(0x3f4638,0.6))
    helmet.position.y=1.72; g.add(helmet)
    const pack=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.5,0.18),this.mat(0x5c5a44)); pack.position.set(0,1.18,0.24); g.add(pack)
    const rifle=new THREE.Group()
    const rb=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.08,1.05),this.mat(0x5e4028,0.8)); rifle.add(rb)
    const rbar=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.5,6),this.mat(0x2e3236,0.4))
    rbar.rotation.x=Math.PI/2; rbar.position.set(0,0.04,-0.7); rifle.add(rbar)
    rifle.position.set(0.18,1.32,-0.25); g.add(rifle)
    const armL=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.13,0.55),uni); armL.position.set(-0.18,1.3,-0.3); g.add(armL)
    const armR=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.13,0.45),uni); armR.position.set(0.32,1.28,-0.18); g.add(armR)
    g.traverse(o=>{o.castShadow=true})
    const e:Enemy={group:g,hp:100,state:'patrol',shootCd:rand(0.8,2),strafeDir:1,strafeT:0,home:new THREE.Vector3(),walkPhase:rand(0,6),rifle}
    g.userData.enemy=e; return e
  }
  private spawnObjectiveEnemies(){
    const o=this.mission.objectives[this.objectiveIdx]; if(!o) return
    for(let i=0;i<o.enemies;i++){ const e=this.makeSoldier()
      e.group.position.set(clamp(o.x+rand(-8,8),-11,11),0,o.z+rand(-7,5))
      e.home.copy(e.group.position); this.scene.add(e.group); this.enemies.push(e); this.applySoldier(e) }
  }
  private burst(pos:THREE.Vector3,color:number,count:number,speed:number,life=0.6,size=0.06){
    const geo=new THREE.BufferGeometry(); const arr=new Float32Array(count*3); const v=new Float32Array(count*3)
    for(let i=0;i<count;i++){ arr.set([pos.x,pos.y,pos.z],i*3)
      v.set([rand(-1,1)*speed,rand(0.2,1.4)*speed,rand(-1,1)*speed],i*3) }
    geo.setAttribute('position',new THREE.BufferAttribute(arr,3))
    const p=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity:0.95}))
    this.scene.add(p); this.particles.push({p,v,life}) }
  private tracer(from:THREE.Vector3,to:THREE.Vector3,color=0xffd98a){
    const geo=new THREE.BufferGeometry().setFromPoints([from,to])
    const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:0.85}))
    this.scene.add(line); this.tracers.push({line,life:0.07}) }

  private shoot(){
    const w=WEAPONS[this.weaponIdx]
    if(this.ammo[this.weaponIdx]<=0){ this.audio.dry(); this.fireCd=0.3; this.startReload(); return }
    this.ammo[this.weaponIdx]--; this.fireCd=w.fireInterval; this.audio.shot(this.weaponIdx===0)
    this.recoil=Math.min(1,this.recoil+(this.weaponIdx===0?0.9:0.35)); this.muzzle.intensity=26
    const dir=new THREE.Vector3(); this.camera.getWorldDirection(dir)
    const spread=w.spread*(this.ads?0.35:1)*(this.crouch?0.7:1)
    dir.x+=rand(-spread,spread); dir.y+=rand(-spread,spread); dir.z+=rand(-spread,spread); dir.normalize()
    const origin=this.camera.position.clone()
    const ray=new THREE.Raycaster(origin,dir,0.1,220)
    const targets:THREE.Object3D[]=[...this.solids]
    for(const e of this.enemies) if(e.state!=='dead') targets.push(e.group)
    const hits=ray.intersectObjects(targets,true)
    const envDist=this.physicsReady?this.physics.raycastEnv(origin,dir):null
    const muzzleWorld=new THREE.Vector3(); this.muzzle.getWorldPosition(muzzleWorld)
    if(hits.length){ const h=hits[0]; this.tracer(muzzleWorld,h.point)
      let obj:THREE.Object3D|null=h.object; let enemy:Enemy|undefined
      while(obj){ if(obj.userData.enemy){ enemy=obj.userData.enemy as Enemy; break } obj=obj.parent }
      if(enemy&&enemy.state!=='dead'&&(envDist===null||envDist>=h.distance-0.01)){ const head=h.point.y>1.5
        enemy.hp-=damageFalloff(w.damage,h.distance)*(head?2:1); enemy.state='combat'
        this.burst(h.point,0x8a1f1f,10,1.6,0.5); this.hitmark=0.18; this.audio.hit()
        if(enemy.hp<=0) this.killEnemy(enemy)
      } else this.burst(h.point,0xcbb98a,12,2.0,0.7)
    } else this.tracer(muzzleWorld,origin.clone().add(dir.multiplyScalar(120)))
  }
  private killEnemy(e:Enemy){ e.state='dead'; this.kills++; this.audio.explosion()
    e.group.rotation.x=-Math.PI/2; e.group.position.y=0.25
    this.burst(e.group.position.clone().add(new THREE.Vector3(0,0.6,0)),0x9a8a70,16,2.2,0.8) }

  private collide(p:THREE.Vector3,r=0.45){
    for(const c of this.colliders){
      if(p.x>c.min.x-r&&p.x<c.max.x+r&&p.z>c.min.z-r&&p.z<c.max.z+r&&p.y-1.6<c.max.y&&p.y>c.min.y){
        const dxl=p.x-(c.min.x-r),dxr=(c.max.x+r)-p.x,dzl=p.z-(c.min.z-r),dzr=(c.max.z+r)-p.z
        const m=Math.min(dxl,dxr,dzl,dzr)
        if(m===dxl)p.x=c.min.x-r; else if(m===dxr)p.x=c.max.x+r; else if(m===dzl)p.z=c.min.z-r; else p.z=c.max.z+r } } }
  private losBlocked(from:THREE.Vector3,to:THREE.Vector3){
    const dir=to.clone().sub(from); const dist=dir.length()
    const ray=new THREE.Raycaster(from,dir.normalize(),0.3,dist-0.6)
    return ray.intersectObjects(this.solids,false).length>0 }

  private updatePlayer(dt:number){
    const wantCrouch=this.keys.has('ControlLeft')||this.keys.has('ControlRight')
    this.crouch=this.physics.setCrouch(wantCrouch)
    const sprint=this.keys.has('ShiftLeft')&&!this.crouch&&!this.ads
    const speed=this.crouch?SPEEDS.crouch:sprint?SPEEDS.sprint:this.ads?1.6:SPEEDS.walk
    const fwd=new THREE.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw))
    const right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw))
    const move=new THREE.Vector3()
    if(this.keys.has('KeyW'))move.add(fwd); if(this.keys.has('KeyS'))move.sub(fwd)
    if(this.keys.has('KeyD'))move.add(right); if(this.keys.has('KeyA'))move.sub(right)
    const moving=move.lengthSq()>0
    if(moving) move.normalize().multiplyScalar(speed)
    let jumped=false
    this.physics.advance(dt,()=>{
      this.physics.setMoveVelocity(move.x,move.z)
      if(this.keys.has('Space')&&!jumped){ jumped=this.physics.jump() } })
    const pp=this.physics.pos(); const eyeH=this.crouch?1.45:1.62
    this.pos.set(pp.x,pp.y+(eyeH-(this.crouch?0.8:0.9)),pp.z)
    this.grounded=this.physics.grounded()
    if(moving&&this.grounded){ this.stepT-=dt*(sprint?1.6:1); if(this.stepT<=0){ this.audio.step(sprint); this.stepT=0.42 } }
    this.recoil=Math.max(0,this.recoil-dt*6)
    this.camera.position.copy(this.pos)
    this.camera.rotation.order='YXZ'; this.camera.rotation.y=this.yaw
    this.camera.rotation.x=this.pitch+this.recoil*0.035
    const targetFov=this.ads?WEAPONS[this.weaponIdx].adsFov:75
    if(Math.abs(this.camera.fov-targetFov)>0.1){ this.camera.fov+=(targetFov-this.camera.fov)*Math.min(1,dt*12); this.camera.updateProjectionMatrix() }
    const bob=moving&&this.grounded?Math.sin(performance.now()*0.011)*(sprint?0.035:0.02):0
    this.viewmodel.position.set(this.ads?0:0.2,(this.ads?-0.115:-0.2)+bob,-0.5+this.recoil*0.07)
    this.viewmodel.rotation.x=this.reloadT>0?-0.7*Math.sin(Math.PI*(1-this.reloadT/WEAPONS[this.weaponIdx].reloadTime)):this.recoil*0.12
    this.muzzle.intensity=Math.max(0,this.muzzle.intensity-dt*260)
    this.fireCd-=dt
    if(this.reloadT>0){ this.reloadT-=dt
      if(this.reloadT<=0){ const w=WEAPONS[this.weaponIdx]
        const take=Math.min(w.mag-this.ammo[this.weaponIdx],this.reserve[this.weaponIdx])
        this.ammo[this.weaponIdx]+=take; this.reserve[this.weaponIdx]-=take } }
    else if(this.mouseDown&&this.fireCd<=0&&(WEAPONS[this.weaponIdx].auto||true)){ this.shoot()
      if(!WEAPONS[this.weaponIdx].auto) this.mouseDown=false }
    this.health=Math.min(100,this.health+dt*2.2) // slow regen keeps campaign completable
  }
  private updateEnemies(dt:number){
    const eye=this.pos.clone()
    for(const e of this.enemies){ if(e.state==='dead') continue
      const p=e.group.position; const toPlayer=eye.clone().sub(p.clone().add(new THREE.Vector3(0,1.4,0)))
      const dist=toPlayer.length()
      if(e.state==='patrol'&&dist<42&&!this.losBlocked(p.clone().add(new THREE.Vector3(0,1.5,0)),eye)) e.state='combat'
      e.group.lookAt(eye.x,0,eye.z)
      if(e.state==='patrol'){ e.walkPhase+=dt*2
        p.x=e.home.x+Math.sin(e.walkPhase*0.4)*2.4; p.y=Math.abs(Math.sin(e.walkPhase))*0.05; continue }
      // combat: keep range, strafe between cover-ish positions
      e.strafeT-=dt; if(e.strafeT<=0){ e.strafeT=rand(1.2,2.6); e.strafeDir=Math.random()<0.5?-1:1 }
      const dir=toPlayer.clone().setY(0).normalize()
      const side=new THREE.Vector3(-dir.z,0,dir.x).multiplyScalar(e.strafeDir)
      const advance=dist>20?1:dist<9?-0.7:0
      p.add(dir.multiplyScalar(advance*2.1*dt)).add(side.multiplyScalar(1.5*dt))
      p.x=clamp(p.x,-12,12); p.z=clamp(p.z,-90,13); e.walkPhase+=dt*7
      p.y=Math.abs(Math.sin(e.walkPhase))*0.06
      e.shootCd-=dt
      if(e.shootCd<=0&&dist<55){ e.shootCd=rand(1.1,2.4)
        const from=p.clone().add(new THREE.Vector3(0.18,1.35,0))
        if(!this.losBlocked(from,eye)){ this.audio.enemyShot(dist)
          const hitChance=clamp(0.42-dist*0.006-(this.crouch?0.14:0),0.05,0.42)
          const target=eye.clone(); if(Math.random()>hitChance){ target.x+=rand(-1.6,1.6); target.y+=rand(-0.4,1.1); target.z+=rand(-1.6,1.6) }
          else { this.health-=rand(5,11); this.damageFlash=0.35; this.audio.hurt()
            if(this.health<=0&&!this.finished){ this.finished=true; document.exitPointerLock(); this.cb.onDeath() } }
          this.tracer(from,target,0xff9a5e); this.burst(from,0xffc46b,4,1.2,0.15,0.05) } } }
  }
  private updateObjective(){
    const o=this.mission.objectives[this.objectiveIdx]; if(!o) return
    const alive=this.enemies.filter(e=>e.state!=='dead').length
    const d=Math.hypot(this.pos.x-o.x,this.pos.z-o.z)
    if(alive===0&&d<4.5){ this.objectiveIdx++; this.audio.objective(); this.health=Math.min(100,this.health+30)
      this.reserve[0]+=10; this.reserve[1]+=70
      if(this.objectiveIdx>=this.mission.objectives.length){ if(!this.finished){ this.finished=true; document.exitPointerLock(); this.cb.onComplete(this.kills) } }
      else { this.updateMarker(); this.spawnObjectiveEnemies() } }
  }
  private loop=()=>{ if(this.disposed) return; this.raf=requestAnimationFrame(this.loop)
    const dt=Math.min(0.05,this.clock.getDelta())
    this.frames++; this.fpsT+=dt; if(this.fpsT>=0.5){ this.fps=Math.round(this.frames/this.fpsT); this.frames=0; this.fpsT=0 }
    if(!this.paused&&!this.finished&&this.physicsReady){
      this.updatePlayer(dt); this.updateEnemies(dt); this.updateObjective()
      this.marker.rotation.y+=dt*1.4
      for(let i=this.particles.length-1;i>=0;i--){ const pt=this.particles[i]; pt.life-=dt
        const arr=(pt.p.geometry.getAttribute('position') as THREE.BufferAttribute)
        for(let j=0;j<arr.count;j++){ pt.v[j*3+1]-=5*dt
          arr.setXYZ(j,arr.getX(j)+pt.v[j*3]*dt,Math.max(0.03,arr.getY(j)+pt.v[j*3+1]*dt),arr.getZ(j)+pt.v[j*3+2]*dt) }
        arr.needsUpdate=true; (pt.p.material as THREE.PointsMaterial).opacity=Math.max(0,pt.life*1.6)
        if(pt.life<=0){ this.scene.remove(pt.p); pt.p.geometry.dispose(); this.particles.splice(i,1) } }
      for(let i=this.tracers.length-1;i>=0;i--){ const t=this.tracers[i]; t.life-=dt
        ;(t.line.material as THREE.LineBasicMaterial).opacity=Math.max(0,t.life*10)
        if(t.life<=0){ this.scene.remove(t.line); t.line.geometry.dispose(); this.tracers.splice(i,1) } }
      this.hitmark=Math.max(0,this.hitmark-dt); this.damageFlash=Math.max(0,this.damageFlash-dt)
      const o=this.mission.objectives[this.objectiveIdx]
      this.cb.onHud({ health:Math.ceil(this.health), ammo:this.ammo[this.weaponIdx], reserve:this.reserve[this.weaponIdx],
        weapon:WEAPONS[this.weaponIdx].name, objective:o?o.text:'Mission complete',
        enemiesLeft:this.enemies.filter(e=>e.state!=='dead').length, kills:this.kills, fps:this.fps,
        hitmark:this.hitmark, damageFlash:this.damageFlash, reloading:this.reloadT>0,
        distance:o?Math.round(Math.hypot(this.pos.x-o.x,this.pos.z-o.z)):0 })
    }
    this.renderer.render(this.scene,this.camera) }
}
