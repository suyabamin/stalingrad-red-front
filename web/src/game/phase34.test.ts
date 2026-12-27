import { describe, it, expect } from 'vitest'
import { FrameStats } from './qa'
import { healthState, lowHealthVignette } from './graphics'
import { campaignAcceptanceAudit } from './campaign'

describe('phase34 campaign integration + acceptance prep', () => {
  it('bench summary carries acceptance metadata and gate', () => {
    const f = new FrameStats()
    f.mission = 4; f.quality = 'medium'; f.night = true
    f.loadMs = 1234.6; f.heapMB = 87.65; f.renderer = 'Test GPU'
    f.drawCalls = 405; f.mergeOk = true
    for (let i = 0; i < 60; i++) f.push(16.7)
    const s = f.summary()
    expect(s.mission).toBe(4); expect(s.quality).toBe('medium')
    expect(s.night).toBe(true); expect(s.loadMs).toBe(1235)
    expect(s.heapMB).toBe(87.7); expect(s.renderer).toBe('Test GPU')
    expect(s.acceptanceReady).toBe(true)
    expect(s.p95Ms).toBeGreaterThan(0)
  })
  it('bench gate fails with no frames or broken merge', () => {
    const empty = new FrameStats(); empty.drawCalls = 100
    expect(empty.summary().acceptanceReady).toBe(false)
    const bad = new FrameStats(); bad.drawCalls = 100; bad.mergeOk = false
    bad.push(16)
    expect(bad.summary().acceptanceReady).toBe(false)
  })
  it('health state contract: heal and respawn reset the vignette', () => {
    expect(healthState(100)).toBe('healthy')
    expect(healthState(35)).toBe('healthy')
    expect(healthState(34)).toBe('low')
    expect(healthState(14)).toBe('critical')
    expect(healthState(0)).toBe('dead')
    // healing back above threshold clears it; respawn at full clears it
    expect(lowHealthVignette(20)).toBeGreaterThan(0)
    expect(lowHealthVignette(90)).toBe(0)
    expect(lowHealthVignette(100)).toBe(0)
  })
  it('campaign acceptance audit: ordered, complete, ending reached', () => {
    const a = campaignAcceptanceAudit()
    expect(a.ok).toBe(true)
    expect(a.missions).toEqual([1, 2, 3, 4, 5, 6])
    expect(a.totalObjectives).toBeGreaterThanOrEqual(24)
    expect(a.totalEnemies).toBeGreaterThan(50)
    expect(a.unlockChain[a.unlockChain.length - 1]).toBe(6)
    expect(a.campaignDone).toBe(true)
  })
})
