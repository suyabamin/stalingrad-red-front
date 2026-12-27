import { describe, it, expect } from 'vitest'
import { MISSION_LOOKS, lookFor, detailCounts, shadowMapSize } from './graphics'
import { WEAPONS, MISSIONS } from './data'
import { WEAPON_REGISTRY, WEAPON_FEEL } from './combat'
import { UNKNOWN_ASSET_FILES } from './release'

describe('phase22 graphics looks', () => {
  it('every mission theme has a distinct look', () => {
    const themes = [...new Set(MISSIONS.map(m => m.theme))]
    for (const t of themes) expect(MISSION_LOOKS[t]).toBeDefined()
    const skies = themes.map(t => lookFor(t).skyTop)
    expect(new Set(skies).size).toBeGreaterThanOrEqual(5)
  })
  it('fog/exposure/shadow values are sane', () => {
    for (const look of Object.values(MISSION_LOOKS)) {
      expect(look.fogFar).toBeGreaterThan(look.fogNear)
      expect(look.exposure).toBeGreaterThan(0.9); expect(look.exposure).toBeLessThan(1.3)
      expect(look.sunIntensity).toBeGreaterThan(1.5)
    }
    expect(shadowMapSize('low')).toBe(0)
    expect(shadowMapSize('medium')).toBeGreaterThanOrEqual(1024)
    expect(detailCounts('high').beams).toBeGreaterThan(detailCounts('low').beams)
    expect(detailCounts('low').casings).toBe(0)
  })
})

describe('phase22 3d guns', () => {
  it('four weapons, each with feel + registry entry', () => {
    expect(WEAPONS.map(w => w.id)).toEqual(['mosin', 'ppsh', 'mp40', 'tt33', 'c96'])
    for (const w of WEAPONS) {
      expect(WEAPON_FEEL[w.id]).toBeDefined()
      expect(WEAPON_REGISTRY.find(r => r.id === w.id)).toBeDefined()
    }
  })
  it('PPSh and TT-33 use real CC-BY pack models, kept in release-safe build', () => {
    for (const id of ['ppsh', 'tt33']) {
      const r = WEAPON_REGISTRY.find(x => x.id === id)!
      expect(r.model).toBeTruthy(); expect(r.licence).toContain('CC-BY-4.0')
      expect(UNKNOWN_ASSET_FILES).not.toContain(r.model)
    }
  })
  it('TT-33 is a semi-auto pistol profile', () => {
    const tt = WEAPONS.find(w => w.id === 'tt33')!
    expect(tt.auto).toBe(false); expect(tt.mag).toBe(8); expect(tt.damage).toBeLessThan(40)
  })
})
