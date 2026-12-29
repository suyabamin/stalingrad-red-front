import { describe, it, expect } from 'vitest'
import { bigVisualProfile, viewmodelScale, lookFor, gradeFor } from './graphics'

describe('phase39 big visual pass', () => {
  it('dense ruin layer counts scale with quality, never empty', () => {
    const lo = bigVisualProfile('factory', 'low')
    const med = bigVisualProfile('factory', 'medium')
    const hi = bigVisualProfile('factory', 'high')
    expect(hi.facades).toBeGreaterThan(med.facades)
    expect(med.facades).toBeGreaterThan(lo.facades)
    expect(lo.sandbagLines).toBeGreaterThanOrEqual(2)
    expect(hi.mounds + hi.beams + hi.wires).toBeGreaterThan(30)
  })
  it('accent colour differs per mission', () => {
    const accents = ['river', 'streets', 'factory', 'encirclement', 'final']
      .map(t => bigVisualProfile(t, 'medium').accent)
    expect(new Set(accents).size).toBe(accents.length)
  })
  it('day sky is blue, fog light and far (not brown flat)', () => {
    for (const t of ['river', 'streets', 'house', 'factory', 'final', 'pavlov']) {
      const look = lookFor(t)
      const blue = look.skyTop & 0xff, red = (look.skyTop >> 16) & 0xff
      expect(blue).toBeGreaterThan(red) // blue-dominant sky
      expect(look.fogFar).toBeGreaterThanOrEqual(290)
      expect(look.sunIntensity).toBeGreaterThanOrEqual(1.8)
    }
  })
  it('viewmodel reads big and grade has colour', () => {
    expect(viewmodelScale()).toBeGreaterThan(0.85)
    expect(gradeFor('factory', false, 'medium').saturation).toBeGreaterThan(1.2)
  })
})
