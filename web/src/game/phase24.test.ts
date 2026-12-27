import { describe, it, expect } from 'vitest'
import { MISSION_LOOKS, lookFor, shadowExtentFor, groundTint, roadTint, WINDOW_GLASS, viewmodelLights } from './graphics'
describe('phase24 visual quality', () => {
  it('every mission look is brighter with farther fog', () => {
    for (const look of Object.values(MISSION_LOOKS)) {
      expect(look.exposure).toBeGreaterThanOrEqual(1.12)
      expect(look.fogFar).toBeGreaterThanOrEqual(195)
      expect(look.hemiIntensity).toBeGreaterThanOrEqual(0.9)
    }
  })
  it('medium shadow frustum tighter than high (sharper, same map)', () => {
    const look = lookFor('streets')
    expect(shadowExtentFor('medium', look)).toBeLessThan(shadowExtentFor('high', look))
    expect(shadowExtentFor('high', look)).toBe(look.shadowExtent)
  })
  it('ground/road tints darker than washed phase22 values', () => {
    expect(groundTint('streets')).toBeLessThan(0xdccbb2)
    expect(roadTint()).toBeLessThan(0xd6cec2)
    expect(groundTint('encirclement')).toBeGreaterThan(groundTint('streets'))
  })
  it('window glass is not pure black; viewmodel lights present', () => {
    expect(WINDOW_GLASS).toBeGreaterThan(0x202020)
    const vl = viewmodelLights(); expect(vl.fill).toBeGreaterThan(0); expect(vl.rim).toBeGreaterThan(0)
  })
})
