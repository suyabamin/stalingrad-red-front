import { describe,it,expect } from 'vitest'
import { CAMPAIGN_THEMES,adaptiveModeLevel,adaptiveMatrix,missionVisualProfile,
  visualConsistencyAudit,benchRegression,gradeFor,materialProfile,envProfile,
  fogProfile,reflectionProfile } from './graphics'
import { FrameStats } from './qa'
import { BUILD_TAG } from './data'
describe('phase47 visual consistency + adaptive acceptance',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase47'))
  it('campaign-wide consistency audit is clean (M1-6 + pavlov, all tiers/night)',()=>{
    expect(visualConsistencyAudit()).toEqual([])
    expect(CAMPAIGN_THEMES).toHaveLength(6) })
  it('audit fixes: double-grade cap, plain metalness, interior fog, night env, honest reflection',()=>{
    for(const t of CAMPAIGN_THEMES){
      expect(gradeFor(t,false,'high').saturation).toBeLessThanOrEqual(1.18)
      expect(gradeFor(t,true,'high').contrast).toBeLessThanOrEqual(1.08) }
    expect(materialProfile(0.4).metalness).toBeLessThanOrEqual(0.35)
    expect(fogProfile('house','medium',false).opacity).toBeLessThanOrEqual(0.05)
    expect(envProfile('medium',true).intensity).toBeGreaterThanOrEqual(0.45)
    expect(reflectionProfile('high').mode).toBe('env-fallback-hd') })
  it('adaptive acceptance matrix: auto free, locks fixed, floor respected',()=>{
    expect(adaptiveModeLevel('auto')).toBeNull()
    expect(adaptiveModeLevel(undefined)).toBeNull()
    expect(adaptiveModeLevel('full')).toBe(0)
    expect(adaptiveModeLevel('balanced')).toBe(1)
    expect(adaptiveModeLevel('performance')).toBe(3)
    for(const q of ['low','medium','high'] as const){
      const m=adaptiveMatrix(q)
      expect(m.map(r=>r.mode)).toEqual(['auto','full','balanced','performance'])
      expect(m.every(r=>r.floorRespected)).toBe(true)
      expect(m[0].manual).toBe(false)
      expect(m.slice(1).every(r=>r.manual)).toBe(true) } })
  it('mission profiles retain identity but share exposure/fog envelope',()=>{
    const exps=CAMPAIGN_THEMES.map(t=>missionVisualProfile(t,'medium',false,'cinematic').exposure)
    expect(Math.max(...exps)-Math.min(...exps)).toBeLessThan(0.1)
    expect(missionVisualProfile('house','medium',false,'cinematic').weather.rain).toBe(0)
    expect(missionVisualProfile('river','medium',false,'cinematic').weather.rain).toBeGreaterThan(0)
    expect(missionVisualProfile('final','medium',false,'cinematic').weather.ash).toBeGreaterThan(0) })
  it('bench regression flags >10% frame / >5% draw, reports adaptive level',()=>{
    const base={avgMs:30,p95Ms:45,drawCalls:400,triangles:300000}
    expect(benchRegression(base,{...base,adaptiveLevel:1}).regressed).toBe(false)
    const bad=benchRegression(base,{avgMs:36,p95Ms:45,drawCalls:430,triangles:300000,adaptiveLevel:2})
    expect(bad.regressed).toBe(true); expect(bad.adaptiveLevel).toBe(2)
    expect(bad.flags.length).toBe(2) })
  it('bench JSON carries acceptance fields',()=>{
    const f=new FrameStats(); f.mission=1; f.drawCalls=300
    f.adaptiveMode='balanced'; f.grade='cinematic'; f.pixelRatio=1.04
    f.shadowMap=1024; f.fogLayers=3; f.rainCount=360; f.reflectionMode='env-fallback'
    for(let i=0;i<300;i++) f.push(30)
    const s=f.summary()
    expect(s.adaptiveMode).toBe('balanced'); expect(s.shadowMap).toBe(1024)
    expect(s.reflectionMode).toBe('env-fallback'); expect(s.reliability.reliable).toBe(true) })
})
