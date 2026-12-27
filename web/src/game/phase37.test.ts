import { describe, it, expect } from 'vitest'
import { classifyRenderer, benchVerdict, ResourceStability, ownerChecklist, RC_VERSION } from './rc'
import { FrameStats } from './qa'
import { MISSIONS } from './data'
describe('phase37 rc engineering acceptance evidence', () => {
  it('renderer classification: swiftshader software, uhd hardware', () => {
    expect(classifyRenderer('ANGLE (Google, Vulkan 1.3 SwiftShader)')).toBe('software')
    expect(classifyRenderer('ANGLE (Intel, Intel(R) UHD Graphics 620)')).toBe('hardware')
    expect(classifyRenderer('')).toBe('unknown')
  })
  it('software bench is never hardware evidence', () => {
    const v = benchVerdict({ renderer: 'SwiftShader', frames: 600, avgFps: 60, p95Ms: 16, acceptanceReady: true })
    expect(v.hardwareEvidence).toBe(false); expect(v.verdict).toContain('SOFTWARE')
    const h = benchVerdict({ renderer: 'Intel UHD 620', frames: 600, avgFps: 45, p95Ms: 25, acceptanceReady: true })
    expect(h.hardwareEvidence).toBe(true); expect(h.verdict).toContain('PASS')
    const low = benchVerdict({ renderer: 'Intel UHD 620', frames: 600, avgFps: 20, p95Ms: 60, acceptanceReady: true })
    expect(low.verdict).toContain('below 30')
  })
  it('bench summary carries rc verdict fields', () => {
    const f = new FrameStats(); f.drawCalls = 300; f.renderer = 'SwiftShader'
    for (let i = 0; i < 100; i++) f.push(16)
    const s = f.summary() as unknown as Record<string, unknown>
    expect(s.rc).toBe(RC_VERSION); expect(s.rendererClass).toBe('software'); expect(s.hardwareEvidence).toBe(false)
  })
  it('resource stability detects unbounded growth', () => {
    const r = new ResourceStability()
    r.sample({ geometries: 100, textures: 20, programs: 10, heapMB: 50 })
    r.sample({ geometries: 105, textures: 21, programs: 10, heapMB: 55 })
    expect(r.stable()).toBe(true)
    r.sample({ geometries: 300, textures: 21, programs: 10, heapMB: 90 })
    expect(r.stable()).toBe(false)
  })
  it('owner checklist covers all campaign missions + bench', () => {
    const lines = ownerChecklist(MISSIONS.slice(0, 6).map(m => ({ id: m.id, name: m.title, objectives: m.objectives.length })))
    expect(lines.length).toBe(6 + 4)
    expect(lines.join(' ')).toContain('UHD 620'); expect(lines.join(' ')).toContain('Mission 6')
  })
})
