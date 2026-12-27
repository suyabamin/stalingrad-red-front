// Phase36 — final gameplay polish / audio-visual edge-case closure.
import { describe, it, expect } from 'vitest'
import { WEAPON_AUDIO, weaponAudio, canStartVoice, clampVolume, dryFireAction, hitmarkDuration } from './combat'
import { WEAPONS } from './data'

describe('phase36 weapon audio routing', () => {
  it('every playable weapon has explicit fire+reload audio', () => {
    for (const w of WEAPONS) {
      expect(WEAPON_AUDIO[w.id], w.id).toBeTruthy()
      expect(weaponAudio(w.id).fire).toBeTruthy()
      expect(weaponAudio(w.id).reload).toBeTruthy()
      expect(weaponAudio(w.id).gain).toBeGreaterThan(0)
      expect(weaponAudio(w.id).gain).toBeLessThanOrEqual(1)
    }
  })
  it('pistols are pitched up vs rifles (not identical sound)', () => {
    expect(weaponAudio('tt33').rate).toBeGreaterThan(weaponAudio('mosin').rate)
    expect(weaponAudio('c96').rate).toBeGreaterThan(weaponAudio('mp40').rate)
    expect(weaponAudio('unknown').fire).toBe('mosin_fire') // safe fallback
  })
})
describe('phase36 audio voice cap + volume', () => {
  it('caps per-id and total voices', () => {
    expect(canStartVoice(0, 0)).toBe(true)
    expect(canStartVoice(5, 23)).toBe(true)
    expect(canStartVoice(6, 6)).toBe(false)
    expect(canStartVoice(0, 24)).toBe(false)
  })
  it('volume clamped, NaN safe', () => {
    expect(clampVolume(2)).toBe(1); expect(clampVolume(-1)).toBe(0)
    expect(clampVolume(0.5)).toBe(0.5); expect(clampVolume(NaN)).toBe(0.8)
  })
})
describe('phase36 empty magazine + kill feedback', () => {
  it('dry-fire: fire / reload / no-ammo states', () => {
    expect(dryFireAction(3, 0)).toBe('fire')
    expect(dryFireAction(0, 10)).toBe('reload')
    expect(dryFireAction(0, 0)).toBe('no-ammo')
  })
  it('kill hitmarker longer than hit, bounded', () => {
    expect(hitmarkDuration(true)).toBeGreaterThan(hitmarkDuration(false))
    expect(hitmarkDuration(true)).toBeLessThan(0.5)
  })
})
