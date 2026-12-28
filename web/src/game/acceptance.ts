// Phase48 owner acceptance gate: RC readiness is decided from
// evidence, not claims. Automated gates can pass here; hardware
// and manual gates stay NOT MEASURED until the owner supplies
// real UHD 620 bench JSON + a manual campaign report. Software
// rendering evidence is rejected, never upgraded.
import { classifyRenderer, RELEASE_BLOCKERS, rcVerdict } from './rc'

export type GateStatus = 'IMPLEMENTED' | 'AUTOMATED TESTED' | 'BROWSER VERIFIED'
  | 'MANUAL GAMEPLAY TESTED' | 'HARDWARE TESTED' | 'NOT MEASURED' | 'BLOCKED'
export interface AcceptanceGate { id: string; title: string; status: GateStatus; detail: string }

/** Gates provable without the owner's PC. */
export const AUTOMATED_GATES: AcceptanceGate[] = [
  { id: 'G1', title: 'Campaign M1-M6 + Pavlov M7 structure/objectives/ending', status: 'AUTOMATED TESTED', detail: 'campaign audit tests' },
  { id: 'G2', title: 'Weapons 1-5, reload, squad, enemy AI, checkpoints', status: 'AUTOMATED TESTED', detail: 'combat/gameplay tests' },
  { id: 'G3', title: 'Visual stack PBR/env/fog/weather/grade consistency', status: 'AUTOMATED TESTED', detail: 'phase43-47 audits' },
  { id: 'G4', title: 'Adaptive quality hysteresis/manual lock/visual floor', status: 'AUTOMATED TESTED', detail: 'phase45-47 tests' },
  { id: 'G5', title: 'Release-safe build excludes UNKNOWN-license models', status: 'AUTOMATED TESTED', detail: 'audit:release-safe 0 FAIL/0 WARN' },
]

export interface BenchRun {
  mission: number; quality: string; renderer: string; frames: number
  avgFps: number; p95Ms: number; acceptanceReady: boolean
  reliability?: { reliable?: boolean } | string
}
/** Parse one pasted BENCH JSON (tolerant of surrounding text). */
export function parseBenchJson(text: string): BenchRun | null {
  const m = text.match(/\{[\s\S]*\}/); if (!m) return null
  try {
    const j = JSON.parse(m[0])
    if (typeof j.mission !== 'number' || typeof j.avgFps !== 'number') return null
    return { mission: j.mission, quality: String(j.quality ?? ''), renderer: String(j.renderer ?? ''),
      frames: Number(j.frames ?? 0), avgFps: j.avgFps, p95Ms: Number(j.p95Ms ?? 0),
      acceptanceReady: !!j.acceptanceReady, reliability: j.reliability }
  } catch { return null }
}
const reliable = (b: BenchRun) =>
  b.reliability === undefined || (typeof b.reliability === 'object' && b.reliability.reliable !== false)

/** Required owner bench set: M1/M3/M7 Medium + M1 Low. */
export const REQUIRED_BENCH = [
  { mission: 1, quality: 'medium' }, { mission: 3, quality: 'medium' },
  { mission: 7, quality: 'medium' }, { mission: 1, quality: 'low' },
]
export interface ManualReport {
  missionsCompleted: number[]; endingSeen: boolean
  lag: 'none' | 'some' | 'heavy'; blur: boolean; controlOk: boolean; soundOk: boolean
}
export interface AcceptanceResult {
  gates: AcceptanceGate[]; missing: string[]; rejected: string[]; verdict: string
}
export function evaluateOwnerEvidence(benches: BenchRun[], manual: ManualReport | null): AcceptanceResult {
  const gates = [...AUTOMATED_GATES], missing: string[] = [], rejected: string[] = []
  const hardware = benches.filter(b => {
    const cls = classifyRenderer(b.renderer)
    if (cls !== 'hardware') { rejected.push(`M${b.mission} ${b.quality}: renderer "${b.renderer || 'unknown'}" is ${cls}, not hardware evidence`); return false }
    if (!b.acceptanceReady || b.frames < 60 || !reliable(b)) { rejected.push(`M${b.mission} ${b.quality}: unreliable/short bench (${b.frames} frames)`); return false }
    return true
  })
  for (const req of REQUIRED_BENCH)
    if (!hardware.some(b => b.mission === req.mission && b.quality.toLowerCase() === req.quality))
      missing.push(`bench M${req.mission} ${req.quality} on UHD 620`)
  const hwDone = missing.length === 0
  const worst = hardware.length ? Math.min(...hardware.map(b => b.avgFps)) : 0
  gates.push({ id: 'G6', title: 'Intel UHD 620 hardware FPS (M1/M3/M7 Medium + M1 Low)',
    status: hwDone ? 'HARDWARE TESTED' : 'NOT MEASURED',
    detail: hwDone ? `worst avg ${worst} fps` : 'owner bench JSON pending; SwiftShader rejected' })
  const manualDone = !!manual && [1,2,3,4,5,6].every(m => manual.missionsCompleted.includes(m)) && manual.endingSeen
  if (!manualDone) missing.push('manual M1-M6 playthrough + ending')
  gates.push({ id: 'G7', title: 'Manual campaign playthrough M1-M6 + ending',
    status: manualDone ? 'MANUAL GAMEPLAY TESTED' : 'NOT MEASURED',
    detail: manualDone ? `lag=${manual!.lag} blur=${manual!.blur} controlOk=${manual!.controlOk} soundOk=${manual!.soundOk}` : 'owner report pending' })
  const blockers = RELEASE_BLOCKERS.map(b =>
    b.id === 'B1' && hwDone ? { ...b, status: 'fixed' as const }
    : b.id === 'B2' && manualDone ? { ...b, status: 'fixed' as const } : b)
  const perfBlock = hwDone && worst < 30
  return { gates, missing, rejected,
    verdict: perfBlock ? 'NOT READY - hardware measured below 30fps, optimize before release'
      : rcVerdict(blockers) }
}

/** Defect triage from an owner report: evidence fields only. */
export function triageDefect(r: { blocksProgress?: boolean; crash?: boolean; fps?: number; visualOnly?: boolean }): 'critical' | 'high' | 'medium' | 'low' {
  if (r.crash || r.blocksProgress) return 'critical'
  if (r.fps !== undefined && r.fps < 20) return 'high'
  if (r.fps !== undefined && r.fps < 30) return 'medium'
  return r.visualOnly ? 'low' : 'medium'
}
export const RC48_VERSION = 'phase48-owner-acceptance-gate'
