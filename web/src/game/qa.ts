// Phase 8 — pure gameplay/QA logic extracted for regression testing.
// Game.ts and App.tsx call these helpers so tests cover real behaviour,
// not a copy of it.

import { benchBudgetVerdict, benchReliability } from './graphics'
import { benchVerdict, RC_VERSION } from './rc'
export type Route =
  | { kind: 'map' }
  | { kind: 'game'; missionId: number | null; bench: boolean }

/** Routing contract: /map-reference (trailing slash tolerated) is the map;
 * ?mission=N (1..7, clamped) deep-links a mission; non-numeric = menu.
 * ?bench=1 enables the performance harness. */
export function parseRoute(pathname: string, search: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/map-reference') return { kind: 'map' }
  const q = new URLSearchParams(search)
  const raw = q.get('mission')
  const n = raw === null ? NaN : Number(raw)
  const missionId = Number.isFinite(n) && raw !== '' ? Math.min(7, Math.max(1, Math.trunc(n))) : null
  return { kind: 'game', missionId, bench: q.get('bench') === '1' }
}

/** Campaign unlock after completing a mission. Pavlov slice (7) and
 * replaying earlier missions never reduce or skip unlocks. */
export function nextUnlock(current: number, completedId: number): number {
  if (completedId >= 7) return current
  return Math.max(current, Math.min(6, completedId + 1))
}

// ---- weapons / ammo ----
export const canStartReload = (reloading: boolean, ammo: number, mag: number, reserve: number) =>
  !reloading && ammo < mag && reserve > 0
export const reloadTake = (ammo: number, mag: number, reserve: number) =>
  Math.max(0, Math.min(mag - ammo, reserve))
export const canSwitchWeapon = (current: number, next: number, reloading: boolean) =>
  next !== current && !reloading
/** A shot damages an enemy only if no environment surface is closer. */
export const shotBlockedByEnv = (envDist: number | null, hitDist: number) =>
  envDist !== null && envDist < hitDist - 0.01

// ---- objectives ----
export const objectiveReady = (alive: number, distance: number, radius = 4.5) =>
  alive === 0 && distance < radius

/** Edge trigger: true only on the frame a held input first goes down.
 * Used for jump so holding Space cannot auto-bhop on landing. */
export class EdgeTrigger {
  private held = false
  update(down: boolean): boolean {
    const fired = down && !this.held
    this.held = down
    return fired
  }
  reset() { this.held = false }
}

export interface BoxXZ { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number; minY?: number }

/** Push a point (enemy feet) out of solid AABBs in XZ. Low cover
 * (maxY <= stepHeight) does not block. Returns corrected [x, z]. */
export function pushOutOfBoxes(x: number, z: number, boxes: BoxXZ[], r = 0.4, stepHeight = 0.35, feetY = 0): [number, number] {
  for (const c of boxes) {
    if (c.maxY <= feetY + stepHeight) continue // below/at feet (floor slab, low cover)
    if ((c.minY ?? 0) >= feetY + 1.7) continue // ceiling/floor above head height
    if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) {
      const dxl = x - (c.minX - r), dxr = (c.maxX + r) - x
      const dzl = z - (c.minZ - r), dzr = (c.maxZ + r) - z
      const m = Math.min(dxl, dxr, dzl, dzr)
      if (m === dxl) x = c.minX - r
      else if (m === dxr) x = c.maxX + r
      else if (m === dzl) z = c.minZ - r
      else z = c.maxZ + r
    }
  }
  return [x, z]
}

/** Frame-time statistics for the ?bench=1 performance harness. */
export class FrameStats {
  private samples: number[] = []
  drawCalls = 0
  triangles = 0
  geometries = 0 // Phase32: renderer.info memory/programs for bench completeness
  textures = 0
  programs = 0
  mergeOk = true // Phase33 static-merge validation in bench JSON
  meshesBefore = 0
  meshesAfter = 0
  // Phase34 acceptance metadata: a bench number is only comparable
  // when mission/quality/night/renderer/load are recorded with it.
  mission = 0
  quality = ''
  night = false
  loadMs = 0
  heapMB = 0
  renderer = ''
  adaptiveLevel = 0 // Phase45 adaptive state at bench end
  adaptiveChanges = 0
  adaptiveReversals = 0 // Phase46 oscillation evidence
  adaptiveManual = false
  adaptiveMode = 'auto' // Phase47 acceptance matrix fields
  grade = ''
  pixelRatio = 0
  shadowMap = 0
  fogLayers = 0
  rainCount = 0
  reflectionMode = ''
  push(dtMs: number) { if (dtMs > 0 && dtMs < 5000) this.samples.push(dtMs) }
  get frames() { return this.samples.length }
  summary() {
    const s = [...this.samples].sort((a, b) => a - b)
    const avg = s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0
    const pct = (q: number) => s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0
    const p50 = pct(0.5), p95 = pct(0.95), p99 = pct(0.99)
    // per-frame FPS percentiles (ascending): p5 = slow tail, p50 = median fps
    const fpsAsc = s.map(ms => 1000 / ms).sort((a, b) => a - b)
    const fpct = (q: number) => fpsAsc.length ? fpsAsc[Math.min(fpsAsc.length - 1, Math.floor(fpsAsc.length * q))] : 0
    return {
      frames: s.length,
      avgMs: +avg.toFixed(2), p50Ms: +p50.toFixed(2), p95Ms: +p95.toFixed(2), p99Ms: +p99.toFixed(2),
      avgFps: avg ? +(1000 / avg).toFixed(1) : 0,
      medianFps: +fpct(0.5).toFixed(1), p5Fps: +fpct(0.05).toFixed(1), p1Fps: +fpct(0.01).toFixed(1),
      onePercentLowFps: p99 ? +(1000 / p99).toFixed(1) : 0, longFrames50: s.filter(ms=>ms>50).length,
      drawCalls: this.drawCalls, triangles: this.triangles,
      geometries: this.geometries, textures: this.textures, programs: this.programs,
      mergeOk: this.mergeOk, meshesBefore: this.meshesBefore, meshesAfter: this.meshesAfter,
      mission: this.mission, quality: this.quality, night: this.night,
      loadMs: Math.round(this.loadMs), heapMB: +this.heapMB.toFixed(1),
      renderer: this.renderer,
      adaptiveLevel: this.adaptiveLevel, adaptiveChanges: this.adaptiveChanges,
      adaptiveReversals: this.adaptiveReversals, adaptiveManual: this.adaptiveManual,
      adaptiveMode: this.adaptiveMode, grade: this.grade, pixelRatio: this.pixelRatio,
      shadowMap: this.shadowMap, fogLayers: this.fogLayers, rainCount: this.rainCount,
      reflectionMode: this.reflectionMode,
      reliability: benchReliability({frames:s.length,avgMs:avg,p95Ms:p95,p99Ms:p99,drawCalls:this.drawCalls}),
      ...benchBudgetVerdict(this.mission,{drawCalls:this.drawCalls,triangles:this.triangles,avgMs:+avg.toFixed(2),p95Ms:+p95.toFixed(2)}),
      // acceptance gate: real frames captured + merge lost no geometry
      acceptanceReady: s.length > 0 && this.mergeOk && this.drawCalls > 0,
      // Phase37 RC: evidence classifies itself (software != hardware)
      rc: RC_VERSION,
      ...benchVerdict({ renderer: this.renderer, frames: s.length, avgFps: avg ? 1000 / avg : 0, p95Ms: p95, acceptanceReady: s.length > 0 && this.mergeOk && this.drawCalls > 0 }),
    }
  }
}
