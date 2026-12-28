import { describe, expect, it } from 'vitest'
import { materialProfile, anisotropyFor, lightRig, shadowProfile, qualityProfile } from './graphics'

describe('phase30 graphics refinement', () => {
  it('smoother materials reflect more and bump less', () => {
    const smooth = materialProfile(0.25), rough = materialProfile(0.95)
    expect(smooth.envMapIntensity).toBeGreaterThan(rough.envMapIntensity)
    expect(smooth.metalness).toBeGreaterThan(rough.metalness)
    expect(rough.bumpScale).toBeGreaterThan(smooth.bumpScale)
    expect(materialProfile(2).envMapIntensity).toBeGreaterThan(0)
  })
  it('anisotropy follows tier and hardware cap', () => {
    expect(anisotropyFor('low', 16)).toBe(2)
    expect(anisotropyFor('medium', 16)).toBe(4)
    expect(anisotropyFor('high', 4)).toBe(4)
    expect(anisotropyFor('high', 0)).toBe(1)
  })
  it('warm themes bounce more; night bounce is reduced', () => {
    expect(lightRig('factory', false).bounce).toBeGreaterThan(lightRig('encirclement', false).bounce)
    expect(lightRig('factory', true).bounce).toBeLessThan(lightRig('factory', false).bounce)
    expect(lightRig('final', false).hemiScale).toBeGreaterThan(1)
  })
  it('shadow profile softens on high; merge bands widened', () => {
    expect(shadowProfile('high').radius).toBeGreaterThan(shadowProfile('medium').radius)
    expect(qualityProfile('medium').mergeBand).toBeGreaterThanOrEqual(72) // Phase49 wider
    expect(qualityProfile('high').mergeBand).toBeGreaterThanOrEqual(64)
  })
})
