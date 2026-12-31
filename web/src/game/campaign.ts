// Phase 15 — campaign progression + save persistence, pure and testable.
// App.tsx uses these helpers so the simulated full playthrough in
// campaign.test.ts exercises the real unlock/save rules, not a copy.
import { MISSIONS } from './data'
import { nextUnlock, objectiveReady } from './qa'
import { difficultyFor, type Difficulty } from './gameplay'

export interface SaveSettings { quality: 'low' | 'medium' | 'high'; sensitivity: number; volume: number;
  fov: number; invertY: boolean; showFps: boolean; hudScale: number; difficulty: Difficulty; night: boolean; grade?: 'neutral'|'cinematic'; adaptive?: 'auto'|'full'|'balanced'|'performance' }
export interface SaveState { unlocked: number; campaignDone: boolean; settings: SaveSettings }
/** Owner request 2026-12-28: every mission playable for testing.
 * Save progression/completion tracking is unchanged underneath. */
export const ALL_MISSIONS_UNLOCKED_FOR_TESTING = true
export const isMissionPlayable = (missionId: number, unlocked: number): boolean =>
  ALL_MISSIONS_UNLOCKED_FOR_TESTING || missionId === 7 || missionId === 8 || missionId <= unlocked

export const SAVE_KEY = 'srf-web-save'
export const LEGACY_DONE_KEY = 'srf-web-campaign-done'
export const DEFAULT_SETTINGS: SaveSettings = { quality: 'medium', sensitivity: 1, volume: 0.8, fov: 75, invertY: false, showFps: true, hudScale: 1, difficulty: 'soldier', night: false, grade: 'cinematic', adaptive: 'auto' }

const clampNum = (v: unknown, a: number, b: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : fallback

/** Parse + sanitize a stored save. Corrupt/out-of-range values fall back
 * safely; the legacy separate campaign-done key is migrated in. */
export function parseSave(raw: string | null, legacyDone: string | null = null): SaveState {
  let parsed: Record<string, unknown> = {}
  try { parsed = JSON.parse(raw || '{}') as Record<string, unknown> } catch { parsed = {} }
  const s = (parsed.settings ?? {}) as Record<string, unknown>
  const campaignDone = parsed.campaignDone === true || legacyDone === '1'
  return {
    // completing the campaign implies every mission is unlocked
    unlocked: campaignDone ? 6 : Math.trunc(clampNum(parsed.unlocked, 1, 6, 1)),
    campaignDone,
    settings: {
      quality: s.quality === 'low' || s.quality === 'high' ? s.quality : 'medium',
      sensitivity: clampNum(s.sensitivity, 0.4, 2, DEFAULT_SETTINGS.sensitivity),
      volume: clampNum(s.volume, 0, 1, DEFAULT_SETTINGS.volume),
      fov: clampNum(s.fov, 60, 100, DEFAULT_SETTINGS.fov),
      invertY: s.invertY === true,
      showFps: s.showFps !== false,
      hudScale: clampNum(s.hudScale, 0.8, 1.3, DEFAULT_SETTINGS.hudScale),
      difficulty: difficultyFor(s.difficulty),
      night: s.night === true,
      grade: s.grade === 'neutral' ? 'neutral' : 'cinematic',
      adaptive: s.adaptive==='full'||s.adaptive==='balanced'||s.adaptive==='performance' ? s.adaptive : 'auto',
    },
  }
}

export const serializeSave = (save: SaveState): string => JSON.stringify(save)

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }
export function loadSaveFrom(storage: StorageLike): SaveState {
  return parseSave(storage.getItem(SAVE_KEY), storage.getItem(LEGACY_DONE_KEY))
}
export function persistSaveTo(storage: StorageLike, save: SaveState): void {
  storage.setItem(SAVE_KEY, serializeSave(save))
  if (save.campaignDone) storage.setItem(LEGACY_DONE_KEY, '1')
}

/** Apply a mission completion to a save (unlock next; M6 sets ending). */
export function completeMission(save: SaveState, missionId: number): SaveState {
  return {
    ...save,
    unlocked: nextUnlock(save.unlocked, missionId),
    campaignDone: save.campaignDone || missionId === 6,
  }
}

export interface PlaythroughStep {
  missionId: number; title: string; objectives: number; enemies: number
  unlockedAfter: number; campaignDoneAfter: boolean
}

/** Simulated full campaign playthrough M1→M6: for every objective the
 * player must clear its enemies and reach the marker (objectiveReady),
 * exactly the gate Game.ts applies. Throws if a mission is locked when
 * reached or an objective can never become ready. */
export function simulateCampaign(start: SaveState = parseSave(null)): { steps: PlaythroughStep[]; save: SaveState; totalEnemies: number } {
  let save = start
  const steps: PlaythroughStep[] = []
  let totalEnemies = 0
  for (const mission of MISSIONS.filter(m => m.id <= 6)) {
    if (mission.id > save.unlocked) throw new Error(`Mission ${mission.id} locked (unlocked=${save.unlocked})`)
    let enemies = 0
    for (const objective of mission.objectives) {
      enemies += objective.enemies
      // gate: not ready while enemies alive or marker far; ready when cleared + at marker
      if (objectiveReady(objective.enemies, 0)) throw new Error(`objective ready with enemies alive: ${objective.text}`)
      if (objectiveReady(0, 99)) throw new Error(`objective ready from far away: ${objective.text}`)
      if (!objectiveReady(0, 0)) throw new Error(`objective never ready: ${objective.text}`)
    }
    totalEnemies += enemies
    save = completeMission(save, mission.id)
    steps.push({ missionId: mission.id, title: mission.title, objectives: mission.objectives.length, enemies, unlockedAfter: save.unlocked, campaignDoneAfter: save.campaignDone })
  }
  if (!save.campaignDone) throw new Error('campaign ending not reached after Mission 6')
  return { steps, save, totalEnemies }
}

/** Phase34 acceptance audit: the whole campaign as one integration
 * contract — mission order, objective/enemy totals, unlock chain and
 * ending — so a data edit that breaks progression fails a test
 * instead of reaching the owner. Pure; derived from simulateCampaign. */
export function campaignAcceptanceAudit() {
  const { steps, save, totalEnemies } = simulateCampaign()
  return {
    missions: steps.map(s => s.missionId),
    objectivesPerMission: steps.map(s => s.objectives),
    totalObjectives: steps.reduce((a, s) => a + s.objectives, 0),
    totalEnemies,
    unlockChain: steps.map(s => s.unlockedAfter),
    campaignDone: save.campaignDone,
    // every mission reachable in order, ending reached, real content
    ok: steps.length === 6 && save.campaignDone &&
      steps.every((s, i) => s.missionId === i + 1 && s.objectives > 0 && s.enemies > 0),
  }
}
