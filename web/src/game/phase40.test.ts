import { describe, it, expect } from 'vitest'
import { bigVisualProfile } from './graphics'

const THEMES = ['river','streets','house','factory','encirclement','final','pavlov']

describe('phase40 dense environment all missions', () => {
  it('every mission gets the dense layer, never empty at any quality', () => {
    for (const t of THEMES) for (const q of ['low','medium','high'] as const) {
      const p = bigVisualProfile(t, q)
      expect(p.facades).toBeGreaterThanOrEqual(5)
      expect(p.sandbagLines).toBeGreaterThanOrEqual(4)
      expect(p.mounds).toBeGreaterThanOrEqual(5)
      expect(p.backdrop).toBeGreaterThanOrEqual(3)
      expect(p.banners).toBeGreaterThanOrEqual(2)
      expect(p.wires).toBeGreaterThanOrEqual(2)
    }
  })
  it('each mission style, accent and wall tint are distinct', () => {
    const ps = THEMES.map(t => bigVisualProfile(t, 'medium'))
    expect(new Set(ps.map(p => p.style)).size).toBe(THEMES.length)
    expect(new Set(ps.map(p => p.accent)).size).toBe(THEMES.length)
    expect(new Set(ps.map(p => p.wallTint)).size).toBe(THEMES.length)
  })
  it('silhouettes differ: streets tallest, snow village mid-height (Phase86), final most banners', () => {
    const g = (t: string) => bigVisualProfile(t, 'high')
    expect(g('streets').heightMul).toBeGreaterThan(g('factory').heightMul)
    expect(g('encirclement').heightMul).toBeGreaterThan(g('river').heightMul) // Phase86 dark village, not white snow walls
    expect(g('final').banners).toBeGreaterThan(g('streets').banners)
    expect(g('encirclement').sandbagLines).toBeGreaterThan(g('house').sandbagLines)
  })
  it('snow caps are near-white, final ash caps are dark', () => {
    const lum = (c: number) => ((c >> 16) & 0xff) + ((c >> 8) & 0xff) + (c & 0xff)
    expect(lum(bigVisualProfile('encirclement','medium').capTint)).toBeGreaterThan(650)
    expect(lum(bigVisualProfile('final','medium').capTint)).toBeLessThan(300)
  })
})
