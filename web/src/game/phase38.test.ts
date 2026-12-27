import { describe, it, expect } from 'vitest'
import { RELEASE_BLOCKERS, rcVerdict, inputResetOnBlur, RC_VERSION } from './rc'
import { FrameStats } from './qa'
describe('phase38 final release hardening rc validation', () => {
  it('rc version bumped and bench carries it', () => {
    expect(RC_VERSION).toBe('phase38-rc2')
    const f = new FrameStats(); f.drawCalls = 300; f.renderer = 'SwiftShader'
    for (let i = 0; i < 100; i++) f.push(16)
    expect((f.summary() as unknown as Record<string, unknown>).rc).toBe('phase38-rc2')
  })
  it('no critical/high open blockers; owner items pending', () => {
    expect(RELEASE_BLOCKERS.some(b => b.status === 'open' && (b.severity === 'critical' || b.severity === 'high'))).toBe(false)
    expect(RELEASE_BLOCKERS.filter(b => b.status === 'pending-owner').length).toBe(2)
  })
  it('verdict is conditionally ready, never release-approved without owner', () => {
    expect(rcVerdict()).toBe('CONDITIONALLY READY FOR OWNER ACCEPTANCE')
    expect(rcVerdict([{ id: 'X', severity: 'critical', title: 'x', status: 'open' }])).toBe('NOT READY')
    expect(rcVerdict([])).toBe('READY FOR RELEASE REVIEW')
  })
  it('blur resets all held input', () => {
    expect(inputResetOnBlur()).toEqual({ clearKeys: true, mouseDown: false, ads: false })
  })
  it('fixed hardening items recorded', () => {
    const fixed = RELEASE_BLOCKERS.filter(b => b.status === 'fixed').map(b => b.id)
    expect(fixed).toEqual(expect.arrayContaining(['B4', 'B5', 'B6']))
  })
})
