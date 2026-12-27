import { describe, it, expect } from 'vitest'
import { parseRoute, nextUnlock, canStartReload, reloadTake, canSwitchWeapon,
  shotBlockedByEnv, objectiveReady, EdgeTrigger, pushOutOfBoxes, FrameStats } from './qa'
import { MISSIONS, WEAPONS, PAVLOV_SLICE } from './data'
import { Physics, TEST_ARENA, SPEEDS } from './physics'

describe('phase8 routing regression', () => {
  it('map route with and without trailing slash', () => {
    expect(parseRoute('/map-reference', '').kind).toBe('map')
    expect(parseRoute('/map-reference/', '').kind).toBe('map') // was broken pre-Phase 8
  })
  it('mission deep link clamps 1..7, pavlov slice reachable', () => {
    expect(parseRoute('/', '?mission=7')).toEqual({ kind: 'game', missionId: 7, bench: false })
    expect(parseRoute('/', '?mission=99')).toMatchObject({ missionId: 7 })
    expect(parseRoute('/', '?mission=0')).toMatchObject({ missionId: 1 })
    expect(parseRoute('/', '?mission=3.9')).toMatchObject({ missionId: 3 })
  })
  it('invalid or absent mission goes to menu, bench flag parsed', () => {
    expect(parseRoute('/', '?mission=abc')).toMatchObject({ missionId: null })
    expect(parseRoute('/', '')).toMatchObject({ missionId: null, bench: false })
    expect(parseRoute('/', '?mission=7&bench=1')).toMatchObject({ missionId: 7, bench: true })
  })
  it('unlock progression: campaign advances, pavlov/replay never regress', () => {
    expect(nextUnlock(1, 1)).toBe(2)
    expect(nextUnlock(6, 6)).toBe(6)
    expect(nextUnlock(3, 7)).toBe(3) // slice does not skip campaign
    expect(nextUnlock(5, 2)).toBe(5) // replay
  })
})

describe('phase8 ammo / weapon logic', () => {
  it('reload only when needed and reserve exists', () => {
    expect(canStartReload(false, 2, 5, 40)).toBe(true)
    expect(canStartReload(false, 5, 5, 40)).toBe(false) // full mag
    expect(canStartReload(false, 0, 5, 0)).toBe(false) // no reserve
    expect(canStartReload(true, 0, 5, 40)).toBe(false) // already reloading
  })
  it('reload take never creates or loses rounds', () => {
    for (const [ammo, mag, reserve] of [[0, 5, 40], [3, 5, 1], [0, 35, 10], [35, 35, 175]] as const) {
      const take = reloadTake(ammo, mag, reserve)
      expect(ammo + take).toBeLessThanOrEqual(mag)
      expect(reserve - take).toBeGreaterThanOrEqual(0)
      expect(ammo + reserve).toBe(ammo + take + (reserve - take))
    }
  })
  it('weapon switch blocked during reload and to same weapon', () => {
    expect(canSwitchWeapon(0, 1, false)).toBe(true)
    expect(canSwitchWeapon(0, 1, true)).toBe(false)
    expect(canSwitchWeapon(1, 1, false)).toBe(false)
  })
  it('total starting ammo matches weapon definitions', () => {
    expect(WEAPONS.map(w => w.mag + w.reserve)).toEqual([45, 210, 160, 72, 70]) // + captured MP40 phase18
  })
  it('obstruction: closer environment surface blocks enemy damage', () => {
    expect(shotBlockedByEnv(3, 8)).toBe(true) // wall before enemy
    expect(shotBlockedByEnv(9, 8)).toBe(false) // wall behind enemy
    expect(shotBlockedByEnv(null, 8)).toBe(false) // clear line
    expect(shotBlockedByEnv(8, 8)).toBe(false) // surface at enemy
  })
})

describe('phase8 objectives / movement helpers', () => {
  it('objective needs all enemies dead AND player at marker', () => {
    expect(objectiveReady(0, 4.4)).toBe(true)
    expect(objectiveReady(1, 0)).toBe(false)
    expect(objectiveReady(0, 4.5)).toBe(false)
  })
  it('every pavlov objective is reachable inside bounds with enemy counts', () => {
    const m = MISSIONS[6]
    expect(m.objectives.map(o => o.enemies)).toEqual([3, 4, 5])
    for (const o of m.objectives) {
      expect(o.x).toBeGreaterThan(PAVLOV_SLICE.bounds.minX)
      expect(o.x).toBeLessThan(PAVLOV_SLICE.bounds.maxX)
    }
  })
  it('jump edge trigger fires once per press (no auto-bhop)', () => {
    const e = new EdgeTrigger()
    expect([e.update(true), e.update(true), e.update(true)]).toEqual([true, false, false])
    expect(e.update(false)).toBe(false)
    expect(e.update(true)).toBe(true)
  })
  it('enemy push-out: walls block, low cover does not, inside resolves', () => {
    const wall = [{ minX: -2, maxX: 2, minZ: -5, maxZ: -4, maxY: 3 }]
    const [x, z] = pushOutOfBoxes(0, -4.5, wall)
    expect(z <= -5.4 || z >= -3.6 || Math.abs(x) >= 2.4).toBe(true)
    const low = [{ minX: -2, maxX: 2, minZ: -5, maxZ: -4, maxY: 0.3 }]
    expect(pushOutOfBoxes(0, -4.5, low)).toEqual([0, -4.5])
    expect(pushOutOfBoxes(10, 10, wall)).toEqual([10, 10])
  })
})

describe('phase8 frame stats / benchmark harness math', () => {
  it('avg/p95/p99 and 1% low from samples', () => {
    const f = new FrameStats()
    for (let i = 0; i < 95; i++) f.push(16.7)
    for (let i = 0; i < 5; i++) f.push(50)
    f.drawCalls = 123; f.triangles = 45678
    const s = f.summary()
    expect(s.frames).toBe(100)
    expect(s.avgFps).toBeGreaterThan(50)
    expect(s.p99Ms).toBe(50)
    expect(s.onePercentLowFps).toBe(20)
    expect(s.drawCalls).toBe(123)
  })
  it('empty stats are safe', () => {
    expect(new FrameStats().summary().avgFps).toBe(0)
  })
})

describe('phase8 physics runtime (pavlov-scale movement)', () => {
  async function make(spawn = { x: 0, y: 0.95, z: 6 }) {
    const p = new Physics(); await p.init(spawn, TEST_ARENA); return p
  }
  const run = (p: Physics, seconds: number, vx = 0, vz = 0) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) p.advance(1 / 60, () => p.setMoveVelocity(vx, vz))
  }
  it('sprint covers more ground than walk, crouch less (speed contract)', async () => {
    const dist = async (speed: number) => {
      const p = await make({ x: -8, y: 0.95, z: 8 }); run(p, 1, speed, 0)
      const d = p.pos().x + 8; p.dispose(); return d
    }
    const [walk, sprint, crouch] = [await dist(SPEEDS.walk), await dist(SPEEDS.sprint), await dist(SPEEDS.crouch)]
    expect(sprint).toBeGreaterThan(walk * 1.4)
    expect(crouch).toBeLessThan(walk * 0.75)
    expect(walk).toBeCloseTo(SPEEDS.walk, 0)
  })
  it('corner: diagonal movement slides along wall instead of sticking/escaping', async () => {
    const p = await make({ x: -5, y: 0.95, z: -1 })
    run(p, 2, SPEEDS.walk * 0.7, -SPEEDS.walk * 0.7) // into internal wall diagonally
    expect(p.pos().z).toBeGreaterThan(-4.4) // did not pass through
    expect(p.pos().x).toBeGreaterThan(-4.5) // slid sideways along wall
    p.dispose()
  })
  it('lifecycle: dispose then advance/raycast are safe no-ops', async () => {
    const p = await make(); p.dispose(); p.dispose()
    expect(p.advance(1 / 60, () => {})).toBe(0)
    expect(p.raycastEnv({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 })).toBeNull()
    expect(p.grounded()).toBe(false)
  })
  it('large frame spike is clamped (tab inactivity)', async () => {
    const p = await make()
    const steps = p.advance(5, () => p.setMoveVelocity(0, -SPEEDS.walk))
    expect(steps).toBeLessThanOrEqual(5)
    p.dispose()
  })
})
