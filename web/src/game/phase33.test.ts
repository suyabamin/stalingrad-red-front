import { describe, it, expect } from 'vitest'
import { craterProfile, mergeValidation, lowHealthVignette } from './graphics'
import { FrameStats } from './qa'

describe('phase33 final detail, static validation, gameplay polish', () => {
  it('crater profile is per-theme and quality-scaled', () => {
    expect(craterProfile('factory','high').count).toBeGreaterThan(craterProfile('house','high').count)
    expect(craterProfile('factory','low').count).toBeLessThan(craterProfile('factory','high').count)
    expect(craterProfile('encirclement','high').rim).not.toBe(craterProfile('factory','high').rim)
    for (const t of ['river','streets','house','factory','encirclement','final','pavlov'])
      expect(craterProfile(t,'low').count).toBeGreaterThanOrEqual(4)
  })
  it('merge validation passes only when triangles are preserved', () => {
    const ok = mergeValidation({meshes:900,triangles:500000},{meshes:300,triangles:500000})
    expect(ok.ok).toBe(true); expect(ok.meshReduction).toBe(600); expect(ok.triangleDelta).toBe(0)
    expect(mergeValidation({meshes:900,triangles:500000},{meshes:300,triangles:499000}).ok).toBe(false)
    expect(mergeValidation({meshes:900,triangles:500000},{meshes:950,triangles:500000}).ok).toBe(false)
  })
  it('low-health vignette is off when healthy and deepens near death', () => {
    expect(lowHealthVignette(100)).toBe(0)
    expect(lowHealthVignette(35)).toBe(0)
    expect(lowHealthVignette(20)).toBeGreaterThan(0)
    expect(lowHealthVignette(1)).toBeGreaterThan(lowHealthVignette(20))
    expect(lowHealthVignette(0)).toBeLessThanOrEqual(0.55)
  })
  it('bench summary carries merge validation fields', () => {
    const f = new FrameStats(); f.mergeOk = true; f.meshesBefore = 900; f.meshesAfter = 300
    const s = f.summary()
    expect(s.mergeOk).toBe(true); expect(s.meshesBefore).toBe(900); expect(s.meshesAfter).toBe(300)
  })
})
