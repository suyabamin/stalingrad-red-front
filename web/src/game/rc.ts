// Phase37 release-candidate engineering: acceptance evidence must
// classify itself. A SwiftShader bench can never masquerade as
// UHD 620 hardware evidence, and resource counts across repeated
// mission transitions must not grow without bound.
export type RendererClass = 'hardware' | 'software' | 'unknown'
export function classifyRenderer(renderer: string): RendererClass {
  const r = renderer.toLowerCase()
  if (!r) return 'unknown'
  if (/swiftshader|llvmpipe|softpipe|software|angle \(google/.test(r)) return 'software'
  if (/uhd|iris|intel|nvidia|geforce|radeon|amd|apple|mali|adreno/.test(r)) return 'hardware'
  return 'unknown'
}
export interface BenchEvidence { renderer: string; frames: number; avgFps: number; p95Ms: number; acceptanceReady: boolean }
export function benchVerdict(b: BenchEvidence): { rendererClass: RendererClass; hardwareEvidence: boolean; verdict: string } {
  const rendererClass = classifyRenderer(b.renderer)
  const hardwareEvidence = rendererClass === 'hardware' && b.acceptanceReady && b.frames >= 60
  return { rendererClass, hardwareEvidence,
    verdict: hardwareEvidence ? (b.avgFps >= 30 ? 'HARDWARE PASS (>=30fps avg)' : 'HARDWARE MEASURED - below 30fps, lower quality')
      : rendererClass === 'software' ? 'SOFTWARE RENDERING - not hardware evidence'
      : 'NOT MEASURED on hardware' }
}
/** Resource counts sampled after each mission transition; growth
 * beyond tolerance across repeats indicates a leak. */
export class ResourceStability {
  private samples: { geometries: number; textures: number; programs: number; heapMB: number }[] = []
  sample(s: { geometries: number; textures: number; programs: number; heapMB: number }) { this.samples.push({ ...s }) }
  get count() { return this.samples.length }
  stable(tolerance = 0.25): boolean {
    if (this.samples.length < 2) return true
    const first = this.samples[0], last = this.samples[this.samples.length - 1]
    const grew = (a: number, b: number) => a > 0 && b > a * (1 + tolerance) + 4
    return !grew(first.geometries, last.geometries) && !grew(first.textures, last.textures) && !grew(first.programs, last.programs)
  }
}
/** Owner acceptance checklist generated from campaign structure so
 * it can never drift from the actual missions. */
export function ownerChecklist(missions: { id: number; name: string; objectives: number }[]): string[] {
  const lines = ['New campaign starts, Mission 1 briefing readable']
  for (const m of missions) lines.push(`Mission ${m.id} ${m.name}: complete ${m.objectives} objectives, checkpoint respawn works, no stuck enemy/squad`)
  lines.push('Mission 6 ending shows, campaign complete saved, replay works')
  lines.push('Bench ?mission=1&bench=1 / 3 / 7 at Medium + Mission 1 Low: paste BENCH JSON (renderer must name UHD 620)')
  lines.push('Night toggle readable, weapons 1-5 fire/reload, E interact, F squad, G regroup')
  return lines
}
export const RC_VERSION = 'phase38-rc2'

// Phase38 final release hardening: blocker inventory + RC verdict.
// Automated success is not owner acceptance: owner-dependent items
// keep the verdict at CONDITIONALLY READY until measured/played.
export type BlockerSeverity = 'critical' | 'high' | 'medium' | 'low' | 'owner'
export interface Blocker { id: string; severity: BlockerSeverity; title: string; status: 'open' | 'fixed' | 'pending-owner' }
export const RELEASE_BLOCKERS: Blocker[] = [
  { id: 'B1', severity: 'owner', title: 'Intel UHD 620 FPS/frame-time not measured (SwiftShader is not evidence)', status: 'pending-owner' },
  { id: 'B2', severity: 'owner', title: 'Full manual M1-M6 campaign playthrough not done', status: 'pending-owner' },
  { id: 'B3', severity: 'medium', title: 'UNKNOWN-license uploaded models excluded from release-safe build, not cleared for distribution', status: 'open' },
  { id: 'B4', severity: 'low', title: 'Stuck keys / held fire after window blur (input state not reset)', status: 'fixed' },
  { id: 'B5', severity: 'low', title: 'WebGL context loss left game running blind (no pause/notice)', status: 'fixed' },
  { id: 'B6', severity: 'low', title: 'Rapier init failure silent in HUD (physics absent, no notice)', status: 'fixed' },
]
export function rcVerdict(blockers: Blocker[] = RELEASE_BLOCKERS): string {
  if (blockers.some(b => b.status === 'open' && (b.severity === 'critical' || b.severity === 'high')))
    return 'NOT READY'
  if (blockers.some(b => b.status === 'pending-owner'))
    return 'CONDITIONALLY READY FOR OWNER ACCEPTANCE'
  return 'READY FOR RELEASE REVIEW'
}
/** Input state that must clear when the window loses focus, so a
 * released key/mouse button outside the window cannot stick. */
export function inputResetOnBlur() {
  return { clearKeys: true, mouseDown: false, ads: false }
}
