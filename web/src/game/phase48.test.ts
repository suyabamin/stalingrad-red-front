import { describe, it, expect } from 'vitest'
import { BUILD_TAG } from './data'
import { evaluateOwnerEvidence, parseBenchJson, triageDefect, REQUIRED_BENCH, type BenchRun } from './acceptance'
const run = (mission:number,quality:string,avgFps=42,renderer='Intel UHD 620'):BenchRun =>
  ({mission,quality,renderer,frames:600,avgFps,p95Ms:28,acceptanceReady:true,reliability:{reliable:true}})
const full = REQUIRED_BENCH.map(r=>run(r.mission,r.quality))
const manual = {missionsCompleted:[1,2,3,4,5,6],endingSeen:true,lag:'some' as const,blur:false,controlOk:true,soundOk:true}
describe('phase48 owner acceptance gate',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase48'))
  it('no owner evidence: conditional, hardware+manual NOT MEASURED',()=>{
    const r=evaluateOwnerEvidence([],null)
    expect(r.verdict).toContain('CONDITIONALLY READY')
    expect(r.gates.filter(g=>g.status==='NOT MEASURED').length).toBe(2)
    expect(r.missing.length).toBe(5)
  })
  it('swiftshader bench rejected, never hardware evidence',()=>{
    const r=evaluateOwnerEvidence(REQUIRED_BENCH.map(x=>run(x.mission,x.quality,60,'SwiftShader')),manual)
    expect(r.rejected.length).toBe(4); expect(r.verdict).toContain('CONDITIONALLY')
  })
  it('full hardware + manual evidence: ready for release review',()=>{
    const r=evaluateOwnerEvidence(full,manual)
    expect(r.missing).toEqual([]); expect(r.verdict).toBe('READY FOR RELEASE REVIEW')
    expect(r.gates.some(g=>g.status==='HARDWARE TESTED')).toBe(true)
    expect(r.gates.some(g=>g.status==='MANUAL GAMEPLAY TESTED')).toBe(true)
  })
  it('hardware below 30fps blocks release',()=>{
    const slow=full.map(b=>({...b,avgFps:24}))
    expect(evaluateOwnerEvidence(slow,manual).verdict).toContain('below 30fps')
  })
  it('unreliable/short bench rejected; parse pasted JSON',()=>{
    const bad={...run(1,'medium'),frames:12}
    expect(evaluateOwnerEvidence([bad],null).rejected.length).toBe(1)
    const p=parseBenchJson('BENCH {"mission":3,"quality":"medium","renderer":"Intel UHD 620","frames":600,"avgFps":40,"p95Ms":30,"acceptanceReady":true} done')
    expect(p?.mission).toBe(3); expect(parseBenchJson('no json')).toBeNull()
  })
  it('defect triage by evidence',()=>{
    expect(triageDefect({crash:true})).toBe('critical')
    expect(triageDefect({fps:15})).toBe('high')
    expect(triageDefect({visualOnly:true})).toBe('low')
  })
})
