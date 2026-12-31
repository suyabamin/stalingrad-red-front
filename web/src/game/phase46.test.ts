import { describe,it,expect } from 'vitest'
import { AdaptiveController,adaptiveProfile,visualFloor,respectsVisualFloor,benchReliability,adaptiveLongSession } from './graphics'
import { parseSave } from './campaign'
import { BUILD_TAG } from './data'
const feed=(c:AdaptiveController,ms:number,sec:number)=>{
  let out=null; const steps=Math.round(sec*60)
  for(let i=0;i<steps;i++){ const r=c.update(ms,1/60); if(r!==null) out=r } return out }
describe('phase46 adaptive reliability',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('manual override priority: auto never overrides owner lock',()=>{
    const c=new AdaptiveController()
    expect(c.setManual(0)).toBeNull() // already 0, locks
    feed(c,50,10); expect(c.level).toBe(0); expect(c.changes).toBe(0)
    expect(c.setManual(3)).toBe(3)
    feed(c,10,30); expect(c.level).toBe(3) // fast frames cannot upgrade
    c.setManual(null); feed(c,10,30); expect(c.level).toBeLessThan(3) })
  it('oscillation prevention: reversal settle + widening band',()=>{
    const c=new AdaptiveController(); feed(c,40,3); expect(c.level).toBe(1)
    feed(c,12,9); expect(c.level).toBe(1) // settle blocks instant reversal
    feed(c,12,20); expect(c.level).toBe(0); expect(c.reversals).toBe(1)
    expect(c.thresholds().slow).toBeGreaterThan(24) // Phase86 reacts sooner
    expect(c.thresholds().fast).toBeLessThan(19) })
  it('visual floor respected at every level and tier',()=>{
    for(const q of ['low','medium','high'] as const)
      for(const l of [0,1,2,3] as const){
        expect(respectsVisualFloor(q,l)).toBe(true)
        const ap=adaptiveProfile(q,l), f=visualFloor(q)
        expect(ap.pixelRatioCap).toBeGreaterThanOrEqual(f.minPixelRatioCap) }
    expect(visualFloor('medium').minShadowMap).toBe(512) })
  it('bench reliability rejects thin/unstable runs, accepts steady',()=>{
    expect(benchReliability({frames:30,avgMs:30,p95Ms:40,p99Ms:45,drawCalls:300}).reliable).toBe(false)
    expect(benchReliability({frames:300,avgMs:30,p95Ms:120,p99Ms:130,drawCalls:300}).reliable).toBe(false)
    expect(benchReliability({frames:300,avgMs:30,p95Ms:40,p99Ms:48,drawCalls:300}))
      .toEqual({reliable:true,reasons:[]}) })
  it('long session bounded + settings sanitize adaptive',()=>{
    const c=new AdaptiveController()
    for(let i=0;i<20;i++){ feed(c,40,15); feed(c,12,25) } // ~13min alternating
    const ls=adaptiveLongSession(c,800)
    expect(ls.bounded).toBe(true); expect(ls.changesPerHour).toBeLessThanOrEqual(120)
    expect(parseSave(JSON.stringify({settings:{adaptive:'performance'}})).settings.adaptive).toBe('performance')
    expect(parseSave(JSON.stringify({settings:{adaptive:'bogus'}})).settings.adaptive).toBe('auto')
    expect(parseSave(null).settings.adaptive).toBe('auto') })
})
