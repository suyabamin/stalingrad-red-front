// Phase 18 audio registry: owner-uploaded recorded sounds (licence
// UNKNOWN, development build only — release-safe build strips
// assets/audio and falls back to the original synthesized sounds).
import { RELEASE_SAFE } from './release'
import { AUDIO_REGISTRY, weaponAudio, canStartVoice, clampVolume } from './combat'
import { AMBIENCE, type AmbienceProfile } from './presentation'
export class GameAudio {
  private ctx: AudioContext|null=null; private master: GainNode|null=null; volume=0.8
  private windGain:GainNode|null=null; private windFilter:BiquadFilterNode|null=null; private ambience:AmbienceProfile='streets'; private artilleryTimer=0;
  private buffers=new Map<string,AudioBuffer>(); private lastPlay=new Map<string,number>(); private voices=new Map<string,number>(); private windSrc:AudioBufferSourceNode|null=null; private timers:number[]=[]; private engine:{osc:OscillatorNode;gain:GainNode;filter:BiquadFilterNode}|null=null
  private later(fn:()=>void,ms:number){ this.timers.push(window.setTimeout(fn,ms)) }
  init(){ if(this.ctx) { void this.ctx.resume(); return }
    const AC = window.AudioContext || (window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext
    this.ctx=new AC(); this.master=this.ctx.createGain(); this.master.gain.value=this.volume; this.master.connect(this.ctx.destination); this.wind(); void this.loadRecorded() }
  private async loadRecorded(){ if(RELEASE_SAFE||!this.ctx) return
    for(const a of [...AUDIO_REGISTRY].sort((x,y)=>Number(y.id.includes('reload'))-Number(x.id.includes('reload')))){ try{ const r=await fetch(`assets/audio/${a.file}`)
      if(r.ok) this.buffers.set(a.id,await this.ctx.decodeAudioData(await r.arrayBuffer())) }catch{ /* synth fallback */ } }
    /* Phase20: distant artillery is scheduled ticks, not a loop */ }
  private loopSample(id:string,gain:number){ if(!this.ctx||!this.master) return
    const buf=this.buffers.get(id); if(!buf) return
    const src=this.ctx.createBufferSource(); src.buffer=buf; src.loop=true
    const g=this.ctx.createGain(); g.gain.value=Math.max(0,Math.min(1.2,gain)); src.connect(g); g.connect(this.master); src.start() }
  /** Play uploaded recording if loaded; returns false -> caller synth fallback. Concurrency-capped. */
  sample(id:string,gain=0.8,rate=1,pan=0){ if(!this.ctx||!this.master) return false
    const buf=this.buffers.get(id); if(!buf) return false
    const now=performance.now(); if(now-(this.lastPlay.get(id)??0)<45) return true
    const total=[...this.voices.values()].reduce((a,b)=>a+b,0)
    if(!canStartVoice(this.voices.get(id)??0,total)) return true // capped: no synth pile-up either
    this.lastPlay.set(id,now); this.voices.set(id,(this.voices.get(id)??0)+1)
    const src=this.ctx.createBufferSource(); src.buffer=buf; src.playbackRate.value=rate*(0.96+Math.random()*0.08)
    const g=this.ctx.createGain(); g.gain.value=Math.max(0,Math.min(1.2,gain)); src.connect(g); if(pan&&this.ctx.createStereoPanner){ const pn=this.ctx.createStereoPanner(); pn.pan.value=pan; g.connect(pn); pn.connect(this.master) } else g.connect(this.master); src.onended=()=>this.voices.set(id,Math.max(0,(this.voices.get(id)??1)-1)); src.start(); return true }
  weaponShot(id:string){ const a=weaponAudio(id); return this.sample(a.fire,a.gain,a.rate) }
  weaponReload(id:string){ return this.sample(weaponAudio(id).reload,0.95) } // Phase42 original recorded reload, full level
  switchWeapon(){ this.tone(640,0.04,0.1,'square'); this.later(()=>this.tone(920,0.05,0.12,'square'),70) }
  killConfirm(){ this.tone(980,0.07,0.16,'sine'); this.later(()=>this.tone(1320,0.09,0.14,'sine'),60) }
  dispose(){ window.clearTimeout(this.artilleryTimer); this.timers.forEach(t=>clearTimeout(t)); this.timers=[]; this.stopEngine(); try{this.windSrc?.stop()}catch{} this.windSrc=null; this.buffers.clear(); this.lastPlay.clear(); this.voices.clear(); if(this.ctx){ void this.ctx.close().catch(()=>{}); this.ctx=null; this.master=null } }
  setVolume(v:number){ this.volume=clampVolume(v); v=this.volume; if(this.master&&this.ctx) this.master.gain.setValueAtTime(v,this.ctx.currentTime) }
  private noise(dur:number,freq:number,gain:number,type:BiquadFilterType='lowpass'){
    if(!this.ctx||!this.master) return; const c=this.ctx
    const buf=c.createBuffer(1,c.sampleRate*dur,c.sampleRate); const d=buf.getChannelData(0)
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(1-i/d.length)
    const src=c.createBufferSource(); src.buffer=buf
    const f=c.createBiquadFilter(); f.type=type; f.frequency.value=freq
    const g=c.createGain(); g.gain.setValueAtTime(gain,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+dur)
    src.connect(f); f.connect(g); g.connect(this.master); src.start() }
  private tone(freq:number,dur:number,gain:number,type:OscillatorType='sine'){
    if(!this.ctx||!this.master) return; const c=this.ctx
    const o=c.createOscillator(); o.type=type; o.frequency.setValueAtTime(freq,c.currentTime)
    o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*0.4),c.currentTime+dur)
    const g=c.createGain(); g.gain.setValueAtTime(gain,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+dur)
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime+dur) }
  shot(heavy:boolean){ this.noise(heavy?0.35:0.16,heavy?900:1600,heavy?0.7:0.4); this.tone(heavy?90:140,0.18,0.5,'triangle') }
  enemyShot(dist:number,pan=0){ const g=Math.max(0.02,0.35-dist/220); if(this.sample('german_rifle_fire',g*1.6,1,pan)) return; this.noise(0.2,1100,g) }
  allyShot(dist:number,pan=0){ const g=Math.max(0.04,0.55-dist/160); if(this.sample('mosin_fire',g,1,pan)) return; this.noise(0.22,1000,g) }
  aaShot(){ if(this.sample('german_rifle_fire',0.8,0.82)) return; this.noise(0.14,700,0.55); this.tone(110,0.12,0.5,'triangle') }
  reloadStage(stage:string){ // synced to reload animation stages (Phase19)
    if(stage==='mag-out'){ this.tone(520,0.05,0.16,'square'); this.noise(0.06,1800,0.1,'highpass') }
    else if(stage==='mag-in'){ this.tone(760,0.06,0.2,'square'); this.noise(0.05,1200,0.12) }
    else if(stage==='bolt'){ this.tone(430,0.05,0.18,'square'); this.later(()=>this.tone(940,0.06,0.22,'square'),130) } }
  thud(){ this.noise(0.25,240,0.4); this.tone(70,0.3,0.4,'sine') }
  planeEngine(dist:number){ if(!this.ctx||!this.master) return
    if(!this.engine){ const osc=this.ctx.createOscillator(); osc.type='sawtooth'; osc.frequency.value=82
      const filter=this.ctx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=420
      const gain=this.ctx.createGain(); gain.gain.value=0; osc.connect(filter); filter.connect(gain); gain.connect(this.master); osc.start(); this.engine={osc,gain,filter} }
    const g=Math.max(0,0.34-dist/420); this.engine.gain.gain.setTargetAtTime(g,this.ctx.currentTime,0.25)
    this.engine.osc.frequency.setTargetAtTime(76+Math.max(0,90-dist)*0.35,this.ctx.currentTime,0.3) }
  stopEngine(){ if(this.engine&&this.ctx){ const e=this.engine; e.gain.gain.setTargetAtTime(0,this.ctx.currentTime,0.15); this.later(()=>{ try{e.osc.stop()}catch{} },600); this.engine=null } }
  reload(){ this.reloadStage('mag-out') }
  dry(){ if(this.sample('dry_fire',0.6)) return; this.tone(1200,0.04,0.12,'square') }
  hit(){ this.tone(1500,0.05,0.12,'sine') }
  hurt(){ this.tone(160,0.2,0.35,'sawtooth') }
  explosion(){ this.noise(0.9,300,0.9); this.tone(55,0.8,0.8,'sine') }
  step(run:boolean){ this.noise(0.07,500,run?0.10:0.06) }
  objective(){ this.tone(660,0.15,0.2); this.later(()=>this.tone(880,0.25,0.2),160) }
  private wind(){ if(!this.ctx||!this.master) return; const c=this.ctx
    const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate); const d=buf.getChannelData(0); let v=0
    for(let i=0;i<d.length;i++){ v=v*0.98+(Math.random()*2-1)*0.02; d[i]=v*3 }
    const src=c.createBufferSource(); src.buffer=buf; src.loop=true
    const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=400
    const g=c.createGain(); g.gain.value=0.16; src.connect(f); f.connect(g); g.connect(this.master); src.start()
    this.windSrc=src; this.windGain=g; this.windFilter=f; this.applyAmbience() }
  /** Phase 20: per-mission ambience — wind character + distant artillery. */
  setAmbience(profile:AmbienceProfile){ this.ambience=profile; this.applyAmbience() }
  private applyAmbience(){ if(!this.ctx) return; const a=AMBIENCE[this.ambience]
    if(this.windGain) this.windGain.gain.setTargetAtTime(a.windGain,this.ctx.currentTime,0.8)
    if(this.windFilter) this.windFilter.frequency.setTargetAtTime(a.windFreq,this.ctx.currentTime,0.8)
    window.clearTimeout(this.artilleryTimer)
    const [lo,hi]=a.artilleryEvery
    const tick=()=>{ if(!this.ctx) return
      if(!this.sample('distant_artillery',a.artilleryGain,0.9+Math.random()*0.2,Math.random()*1.4-0.7)){
        this.noise(1.1,160,a.artilleryGain*1.6); this.tone(48,0.9,a.artilleryGain,'sine') }
      this.artilleryTimer=window.setTimeout(tick,(lo+Math.random()*(hi-lo))*1000) }
    this.artilleryTimer=window.setTimeout(tick,(lo+Math.random()*(hi-lo))*1000) }
  interact(){ this.tone(880,0.07,0.14,'square'); this.later(()=>this.tone(1174,0.09,0.14,'square'),90) }
  radioCall(){ this.noise(0.18,2400,0.08,'highpass'); this.later(()=>this.tone(1320,0.06,0.12,'square'),200) }
}
