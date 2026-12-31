import { describe, it, expect } from 'vitest'
import { parseSave, serializeSave, loadSaveFrom, persistSaveTo, completeMission, simulateCampaign, isMissionPlayable, ALL_MISSIONS_UNLOCKED_FOR_TESTING, SAVE_KEY, LEGACY_DONE_KEY, type StorageLike } from './campaign'
import { MISSIONS, MISSION06 } from './data'

const memStorage = (): StorageLike & { map: Map<string, string> } => {
  const map = new Map<string, string>()
  return { map, getItem: k => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v) } }
}

describe('phase15 full campaign simulated playthrough M1-6', () => {
  it('plays M1→M6 in order, unlocking each next mission, ending set', () => {
    const { steps, save, totalEnemies } = simulateCampaign()
    expect(steps.map(s => s.missionId)).toEqual([1, 2, 3, 4, 5, 6])
    expect(steps.map(s => s.unlockedAfter)).toEqual([2, 3, 4, 5, 6, 6])
    expect(steps.slice(0, 5).every(s => !s.campaignDoneAfter)).toBe(true)
    expect(steps[5].campaignDoneAfter).toBe(true)
    expect(save).toMatchObject({ unlocked: 6, campaignDone: true })
    const expected = MISSIONS.filter(m => m.id <= 6)
      .reduce((n, m) => n + m.objectives.reduce((a, o) => a + o.enemies, 0), 0)
    expect(totalEnemies).toBe(expected)
    expect(totalEnemies).toBeGreaterThan(80)
    expect(MISSION06.campaignEnding.title).toContain('Campaign Complete')
  })
  it('every campaign mission has 4 objectives with enemies (no empty gate)', () => {
    for (const m of MISSIONS.filter(m => m.id <= 6)) {
      expect(m.objectives).toHaveLength(4)
      expect(m.objectives.every(o => o.enemies > 0)).toBe(true)
    }
  })
  it('replaying earlier missions / Pavlov never reduces unlocks or ending', () => {
    const done = simulateCampaign().save
    expect(completeMission(done, 1)).toMatchObject({ unlocked: 6, campaignDone: true })
    expect(completeMission(done, 7)).toMatchObject({ unlocked: 6, campaignDone: true })
    expect(completeMission(parseSave(null), 7).unlocked).toBe(1)
  })
})

describe('phase15 save persistence', () => {
  it('round-trips through storage incl. campaign ending + settings', () => {
    const storage = memStorage()
    const save = { ...simulateCampaign().save, settings: { quality: 'low' as const, sensitivity: 1.4, volume: 0.5, fov: 75, invertY: false, showFps: true, hudScale: 1, difficulty: 'soldier' as const, night: false, grade: 'cinematic' as const, adaptive: 'auto' as const } }
    persistSaveTo(storage, save)
    expect(storage.map.get(LEGACY_DONE_KEY)).toBe('1')
    expect(loadSaveFrom(storage)).toEqual(save)
    expect(parseSave(serializeSave(save))).toEqual(save)
  })
  it('migrates legacy campaign-done key and unlocks all', () => {
    const storage = memStorage()
    storage.setItem(SAVE_KEY, JSON.stringify({ unlocked: 3 }))
    storage.setItem(LEGACY_DONE_KEY, '1')
    expect(loadSaveFrom(storage)).toMatchObject({ unlocked: 6, campaignDone: true })
  })
  it('corrupt / out-of-range saves fall back safely', () => {
    expect(parseSave('not json')).toMatchObject({ unlocked: 1, campaignDone: false })
    expect(parseSave(JSON.stringify({ unlocked: 99, settings: { quality: 'ultra', sensitivity: 99, volume: -1 } })))
      .toEqual({ unlocked: 6, campaignDone: false, settings: { quality: 'medium', sensitivity: 2, volume: 0, fov: 75, invertY: false, showFps: true, hudScale: 1, difficulty: 'soldier' as const, night: false, grade: 'cinematic' as const, adaptive: 'auto' as const } })
    expect(parseSave(JSON.stringify({ unlocked: 'x' })).unlocked).toBe(1)
  })
})

describe('testing unlock', () => {
  it('all missions 1-8 playable regardless of save progress', () => {
    expect(ALL_MISSIONS_UNLOCKED_FOR_TESTING).toBe(true)
    for (const unlocked of [1, 2, 3, 4, 5, 6])
      for (let id = 1; id <= 8; id++) expect(isMissionPlayable(id, unlocked)).toBe(true)
    // progression tracking itself is preserved
    expect(completeMission(parseSave(null), 1).unlocked).toBe(2)
  })
})
