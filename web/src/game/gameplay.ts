// Phase 21 — mission gameplay: encounter variety, difficulty, checkpoints,
// interaction anti-bypass rules and squad regroup. Pure/testable logic;
// Game.ts applies it. Historical framing unchanged (INSPIRED/FICTIONAL).

import type { EnemyRole, InteractKind } from './presentation'

// ---------- Difficulty ----------
export type Difficulty = 'recruit' | 'soldier' | 'veteran'
export interface DifficultyDef {
  id: Difficulty; label: string; enemyHp: number; enemyDamage: number
  enemyHit: number; playerRegen: number; allyDamage: number
  checkpointHeal: number; description: string
}
export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  recruit: { id:'recruit', label:'Recruit', enemyHp:0.8, enemyDamage:0.65, enemyHit:-0.08,
    playerRegen:3.4, allyDamage:1.2, checkpointHeal:55,
    description:'Forgiving fire, faster recovery — learn the city.' },
  soldier: { id:'soldier', label:'Soldier', enemyHp:1, enemyDamage:1, enemyHit:0,
    playerRegen:2.2, allyDamage:1, checkpointHeal:35,
    description:'The intended Stalingrad fight.' },
  veteran: { id:'veteran', label:'Veteran', enemyHp:1.25, enemyDamage:1.35, enemyHit:0.07,
    playerRegen:1.1, allyDamage:0.85, checkpointHeal:20,
    description:'Marksmen punish open ground. Use cover and your squad.' },
}
export const difficultyFor = (v: unknown): Difficulty =>
  v === 'recruit' || v === 'veteran' ? v : 'soldier'
export const scaledEnemyHp = (baseHp: number, d: Difficulty) =>
  Math.max(1, Math.round(baseHp * DIFFICULTIES[d].enemyHp))
export const scaledEnemyDamage = (roll: number, d: Difficulty) =>
  roll * DIFFICULTIES[d].enemyDamage

// ---------- Encounter variety per mission/objective ----------
export type EncounterKind = 'landing' | 'ambush' | 'crossfire' | 'defense' |
  'flank' | 'strongpoint' | 'stairwell' | 'hall' | 'trench' | 'assault' | 'final'
export interface EncounterDef {
  kind: EncounterKind; label: string; alertRange: number
  /** patrol = walk until seen; combat = already alerted (ambush/defense) */
  initialState: 'patrol' | 'combat'
  /** extra lateral spawn spread (m) so flanks/crossfires feel different */
  spread: number; coverBias: number
}
const E = (kind: EncounterKind, label: string, alertRange: number,
  initialState: 'patrol'|'combat', spread: number, coverBias: number): EncounterDef =>
  ({ kind, label, alertRange, initialState, spread, coverBias })

/** One distinct encounter beat per objective, per mission (8 missions). */
export const ENCOUNTERS: Record<number, EncounterDef[]> = {
  1: [E('landing','Jetty landing — exposed crossing',38,'combat',3,0.3),
      E('ambush','Crater ambush — they were waiting',46,'combat',6,0.7),
      E('trench','Trench line — frontal break-in',42,'patrol',2,0.9),
      E('crossfire','City edge crossfire',48,'combat',8,0.6)],
  2: [E('ambush','Street ambush from the ruins',44,'combat',5,0.6),
      E('flank','Alley flank vs tram crossing',40,'patrol',9,0.5),
      E('strongpoint','Courtyard strongpoint',42,'combat',4,1),
      E('defense','Far barricade defense',46,'combat',5,0.9)],
  3: [E('ambush','Ground-floor breach ambush',34,'combat',4,0.6),
      E('stairwell','East stairwell — fight upward',36,'patrol',3,0.8),
      E('stairwell','West stairwell — top-floor hold',36,'combat',3,0.9),
      E('defense','Roof breach last stand',40,'combat',4,1)],
  4: [E('flank','Gate yard flankers',42,'patrol',8,0.5),
      E('hall','Production hall — machinery cover',44,'combat',6,0.8),
      E('crossfire','Railway siding crossfire',48,'combat',9,0.6),
      E('strongpoint','Furnace barricade strongpoint',44,'combat',4,1)],
  5: [E('assault','Steppe assault — open snow',50,'patrol',7,0.4),
      E('trench','Main trench break-in',46,'combat',3,0.9),
      E('strongpoint','Dugout strongpoint',44,'combat',4,1),
      E('flank','Village rally flank attack',46,'patrol',9,0.6)],
  6: [E('defense','Forward sandbag defense',46,'combat',5,0.9),
      E('assault','Slope assault wave',50,'combat',8,0.5),
      E('strongpoint','Command bunker clear-out',42,'combat',4,1),
      E('final','Summit final stand',52,'combat',6,1)],
  7: [E('crossfire','Square fountain crossfire',46,'combat',8,0.6),
      E('defense','Apartment frontage defense',44,'combat',4,0.9),
      E('final','Far barricade hold',48,'combat',5,1)],
  8: [E('assault','Airfield guards — take the fighter',46,'combat',6,0.5),
      E('crossfire','Enemy fighter overhead',52,'combat',7,0.6),
      E('strongpoint','Panzer IV on the strip',48,'combat',6,0.8),
      E('defense','Landing under fire',46,'combat',5,0.7)],
}
export const encounterFor = (missionId: number, objectiveIdx: number): EncounterDef => {
  const list = ENCOUNTERS[missionId] ?? ENCOUNTERS[1]
  return list[Math.min(objectiveIdx, list.length - 1)]
}

/** Role composition per encounter: specialists stay rare and late.
 * - No officer/marksman in the first objective (learn the basics first).
 * - At most one officer and one marksman per objective.
 * - Assault share grows on flank/assault beats, riflemen hold defenses. */
export function roleForEncounter(missionId: number, objectiveIdx: number,
  spawnIdx: number, spawnCount: number): EnemyRole {
  const enc = encounterFor(missionId, objectiveIdx)
  if (objectiveIdx === 0) return spawnIdx % 3 === 2 ? 'assault' : 'rifleman'
  if (spawnIdx === 0 && (enc.kind === 'strongpoint' || enc.kind === 'defense' ||
      enc.kind === 'final' || enc.kind === 'hall')) return 'officer'
  if (spawnIdx === spawnCount - 1 && spawnCount >= 4 &&
      (enc.kind === 'crossfire' || enc.kind === 'trench' || enc.kind === 'final' ||
       enc.kind === 'assault')) return 'marksman'
  const assaultEvery = enc.kind === 'flank' || enc.kind === 'assault' ? 2 : 3
  if (spawnIdx % assaultEvery === 1) return 'assault'
  return 'rifleman'
}
export function compositionFor(missionId: number, objectiveIdx: number, count: number): EnemyRole[] {
  return Array.from({ length: count }, (_, i) => roleForEncounter(missionId, objectiveIdx, i, count))
}

// ---------- Interaction anti-bypass audit ----------
/** Phase35: five playable weapons (Mosin/PPSh/MP40/TT-33/C96) need five
 * reserve slots — the old 4-tuple silently dropped C96 reserve on every
 * objective completion, pickup, ammo crate and checkpoint. */
export type Reserve5 = [number, number, number, number, number]
export const RESERVE_CAPS: Reserve5 = [80, 350, 256, 128, 120]
export const capReserve = (r: readonly number[]): Reserve5 =>
  RESERVE_CAPS.map((cap, i) => Math.max(0, Math.min(r[i] ?? 0, cap))) as Reserve5

export interface InteractContext {
  health: number; reserve: Reserve5; enemiesAlive: number
  /** player distance to current objective marker (m) */
  objectiveDist: number; allyHurt: boolean; squadHolding: boolean
}
export interface InteractGate { allowed: boolean; reason: string }
/** Interactions help the fight you are in — they cannot skip it:
 * - dressing/ammo are not consumed at full health / full reserve,
 * - radio artillery only while its objective is actually being fought
 *   (enemies alive AND player committed within 38 m of the marker),
 * - phone only when the squad needs regrouping/healing. */
export function canUseInteract(kind: InteractKind, ctx: InteractContext): InteractGate {
  switch (kind) {
    case 'field-dressing':
      return ctx.health >= 99 ? { allowed:false, reason:'Health already full — dressing saved.' }
        : { allowed:true, reason:'' }
    case 'ammo-crate':
      return ctx.reserve.every((v, i) => v >= RESERVE_CAPS[i])
        ? { allowed:false, reason:'Reserve ammunition already full — crate saved.' }
        : { allowed:true, reason:'' }
    case 'field-radio':
      if (ctx.enemiesAlive <= 0) return { allowed:false, reason:'Radio: no target — objective area clear.' }
      if (ctx.objectiveDist > 38) return { allowed:false, reason:'Radio: too far from the objective — get closer to call fire.' }
      return { allowed:true, reason:'' }
    case 'field-phone':
      return (ctx.allyHurt || ctx.squadHolding) ? { allowed:true, reason:'' }
        : { allowed:false, reason:'Squad already with you and unhurt.' }
  }
}
/** Artillery softens an objective, never clears it alone: damage is
 * capped so a full-HP enemy always survives one strike. */
export const artilleryDamage = (dist: number) => dist < 6 ? 70 : dist < 13 ? 35 : 0

// ---------- Checkpoints ----------
export interface Checkpoint {
  objectiveIdx: number; x: number; y: number; z: number; yaw: number
  health: number; ammo: Reserve5; reserve: Reserve5
  kills: number; allyHp: [number, number]
}
/** Checkpoint taken when an objective completes (start = objective 0).
 * Respawn restores exactly this state and re-spawns that objective's
 * enemies — no skipping ahead, no losing the whole mission. */
export function makeCheckpoint(c: Checkpoint): Checkpoint {
  return { ...c, ammo: [...c.ammo] as Checkpoint['ammo'],
    reserve: capReserve([...c.reserve] as Checkpoint['reserve']),
    allyHp: [...c.allyHp] as Checkpoint['allyHp'],
    health: Math.max(35, Math.min(100, c.health)) }
}
export const checkpointLabel = (objectiveIdx: number, total: number) =>
  `Checkpoint ${objectiveIdx + 1}/${total}`

// ---------- Squad regroup ----------
export interface RegroupPlan { teleport: boolean; reason: string }
/** G = regroup: allies far away or stuck rejoin beside the player;
 * nearby allies just form up (no teleport pop in view). */
export function regroupPlan(distToPlayer: number, allyHp: number): RegroupPlan {
  if (allyHp <= 0) return { teleport:false, reason:'down — revive at next checkpoint' }
  if (distToPlayer > 16) return { teleport:true, reason:'rejoining from distance' }
  return { teleport:false, reason:'forming up' }
}
/** Formation slots beside/behind the player for regroup + checkpoint. */
export function formationSlot(px: number, pz: number, yaw: number, side: number) {
  const back = 2.6, lat = side * 2.0
  return { x: px + Math.sin(yaw) * back + Math.cos(yaw) * lat,
           z: pz + Math.cos(yaw) * back - Math.sin(yaw) * lat }
}
