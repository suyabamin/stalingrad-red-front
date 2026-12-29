import { describe,it,expect } from 'vitest'
import { AdaptiveController,adaptiveProfile,benchBudget,benchBudgetVerdict,benchMatrixReadiness } from './graphics'
import { BUILD_TAG } from './data'
const feed=(c:AdaptiveController,ms:number,sec:number)=>{
  let out=null; const steps=Math.round(sec*60)
  for(let i=0;i<steps;i++){ const r=c.update(ms,1/60); if(r!==null) out=r } return out }
describe('phase45 adaptive rendering intelligence',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('sustained slow frames downgrade, hysteresis prevents flap',()=>{
    const c=new AdaptiveController()
    expect(feed(c,40,1.2)).toBe(1) // Phase72 severe lag: one window downgrades
    expect(feed(c,40,1.2)).toBeNull() // cooldown after severe downgrade
    expect(feed(c,40,2)).toBe(2) // cooldown over, severe lag downgrades again
    expect(c.level).toBe(2) })
  it('fast frames upgrade only after longer proof',()=>{
    const c=new AdaptiveController(); feed(c,40,3); expect(c.level).toBeGreaterThan(0)
    const before=c.level; feed(c,12,3); expect(c.level).toBe(before) // cooldown+proof
    feed(c,12,6); expect(c.level).toBe(before) // Phase46 reversal settle
    feed(c,12,20); expect(c.level).toBeLessThan(before) })
  it('mid band holds level (hysteresis)',()=>{
    const c=new AdaptiveController(); feed(c,24,6); expect(c.level).toBe(0); expect(c.changes).toBe(0) })
  it('profile monotonic cheaper per level, floor bounded',()=>{
    const ps=[0,1,2,3].map(l=>adaptiveProfile('medium',l as 0|1|2|3))
    for(let i=1;i<4;i++){ expect(ps[i].pixelRatioCap).toBeLessThan(ps[i-1].pixelRatioCap)
      expect(ps[i].rainScale).toBeLessThan(ps[i-1].rainScale)
      expect(ps[i].fogLayerCap).toBeLessThanOrEqual(ps[i-1].fogLayerCap) }
    expect(ps[3].pixelRatioCap).toBeGreaterThanOrEqual(0.7)
    expect(ps[3].shadowMap).toBe(512); expect(ps[0].shadowMap).toBe(768) })
  it('bench budgets + verdict + matrix readiness',()=>{
    for(let m=1;m<=7;m++) expect(benchBudget(m).maxDrawCalls).toBeGreaterThan(300)
    expect(benchBudgetVerdict(4,{drawCalls:405,triangles:400000,avgMs:31,p95Ms:45}).withinBudget).toBe(true)
    const bad=benchBudgetVerdict(1,{drawCalls:999,triangles:1,avgMs:60,p95Ms:90})
    expect(bad.withinBudget).toBe(false); expect(bad.fails.length).toBe(3)
    expect(benchMatrixReadiness([1,3,7]).missing).toEqual([2,4,5,6])
    expect(benchMatrixReadiness([1,2,3,4,5,6,7]).complete).toBe(true) })
})
