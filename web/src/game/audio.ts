// Original synthesized audio (Web Audio) — no licensed samples.
export class GameAudio {
  private ctx: AudioContext|null=null; private master: GainNode|null=null; volume=0.8
  init(){ if(this.ctx) { void this.ctx.resume(); return }
    const AC = window.AudioContext || (window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext
    this.ctx=new AC(); this.master=this.ctx.createGain(); this.master.gain.value=this.volume; this.master.connect(this.ctx.destination); this.wind() }
  dispose(){ if(this.ctx){ void this.ctx.close().catch(()=>{}); this.ctx=null; this.master=null } }
  setVolume(v:number){ this.volume=v; if(this.master&&this.ctx) this.master.gain.setValueAtTime(v,this.ctx.currentTime) }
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
  enemyShot(dist:number){ const g=Math.max(0.02,0.35-dist/220); this.noise(0.2,1100,g) }
  reload(){ this.tone(700,0.06,0.15,'square'); setTimeout(()=>this.tone(450,0.06,0.15,'square'),350); setTimeout(()=>this.tone(900,0.07,0.2,'square'),800) }
  dry(){ this.tone(1200,0.04,0.12,'square') }
  hit(){ this.tone(1500,0.05,0.12,'sine') }
  hurt(){ this.tone(160,0.2,0.35,'sawtooth') }
  explosion(){ this.noise(0.9,300,0.9); this.tone(55,0.8,0.8,'sine') }
  step(run:boolean){ this.noise(0.07,500,run?0.10:0.06) }
  objective(){ this.tone(660,0.15,0.2); setTimeout(()=>this.tone(880,0.25,0.2),160) }
  private wind(){ if(!this.ctx||!this.master) return; const c=this.ctx
    const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate); const d=buf.getChannelData(0); let v=0
    for(let i=0;i<d.length;i++){ v=v*0.98+(Math.random()*2-1)*0.02; d[i]=v*3 }
    const src=c.createBufferSource(); src.buffer=buf; src.loop=true
    const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=400
    const g=c.createGain(); g.gain.value=0.16; src.connect(f); f.connect(g); g.connect(this.master); src.start() }
}
