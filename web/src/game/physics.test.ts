import { describe, it, expect } from 'vitest'
import { Physics, TEST_ARENA, SPEEDS, halfHeightFor } from './physics'

async function make(spawn = { x: 0, y: 1.2, z: 6 }) {
  const p = new Physics(); await p.init(spawn, TEST_ARENA); return p
}
const run = (p: Physics, seconds: number, vx = 0, vz = 0) => {
  const steps = Math.round(seconds * 60)
  for (let i = 0; i < steps; i++) p.advance(1 / 60, () => p.setMoveVelocity(vx, vz))
}

describe('rapier physics', () => {
  it('capsule half-height math', () => { expect(halfHeightFor(1.8)).toBeCloseTo(0.6); expect(halfHeightFor(1.6)).toBeCloseTo(0.5) })
  it('initializes and player rests on ground', async () => {
    const p = await make({ x: 0, y: 3, z: 6 }); run(p, 1.5)
    expect(p.ready).toBe(true); expect(p.pos().y).toBeCloseTo(0.9, 1); expect(p.grounded()).toBe(true); p.dispose()
  })
  it('wall blocks movement', async () => {
    const p = await make({ x: -3, y: 0.95, z: -1 }); run(p, 2, 0, -SPEEDS.walk)
    expect(p.pos().z).toBeGreaterThan(-4 + 0.3); p.dispose() // stopped before internal wall
  })
  it('doorway is traversable', async () => {
    const p = await make({ x: 1.5, y: 0.95, z: -1 }); run(p, 2, 0, -SPEEDS.walk)
    expect(p.pos().z).toBeLessThan(-5); p.dispose()
  })
  it('jump only when grounded, rises and lands', async () => {
    const p = await make(); run(p, 0.5)
    expect(p.jump()).toBe(true); run(p, 0.25); expect(p.pos().y).toBeGreaterThan(1.3)
    expect(p.jump()).toBe(false); run(p, 1.2); expect(p.grounded()).toBe(true); p.dispose()
  })
  it('crouch resizes and ceiling blocks standing', async () => {
    const p = await make({ x: 6, y: 0.95, z: -7 }); run(p, 0.5)
    expect(p.setCrouch(true)).toBe(true); run(p, 0.3)
    expect(p.pos().y).toBeCloseTo(0.8, 1)
    expect(p.setCrouch(false)).toBe(true) // still crouched under 1.5m obstruction
    p.dispose()
  })
  it('frame-rate independent movement 30 vs 60 fps', async () => {
    const a = await make(); const b = await make()
    for (let i = 0; i < 60; i++) a.advance(1 / 30, () => a.setMoveVelocity(0, -SPEEDS.walk))
    for (let i = 0; i < 120; i++) b.advance(1 / 60, () => b.setMoveVelocity(0, -SPEEDS.walk))
    expect(Math.abs(a.pos().z - b.pos().z)).toBeLessThan(0.15); a.dispose(); b.dispose()
  })
  it('weapon obstruction: wall hit before target behind it', async () => {
    const p = await make()
    const blocked = p.raycastEnv({ x: -3, y: 1.5, z: -1 }, { x: 0, y: 0, z: -1 })
    expect(blocked).not.toBeNull(); expect(blocked!).toBeLessThan(3) // wall at z=-4, target would be z=-8
    const clear = p.raycastEnv({ x: 1.5, y: 1.5, z: -1 }, { x: 0, y: 0, z: -1 })
    expect(clear === null || clear > 8).toBe(true) // through doorway, no near obstruction
    p.dispose()
  })
  it('render interpolation: prevPos + alpha between fixed steps', async () => {
    const p = await make(); run(p, 0.5)
    p.advance(1 / 120, () => p.setMoveVelocity(0, -SPEEDS.walk)) // half a step: no step yet
    expect(p.interpAlpha()).toBeCloseTo(0.5, 1)
    const before = p.pos().z
    p.advance(1 / 120, () => p.setMoveVelocity(0, -SPEEDS.walk)) // completes the step
    expect(p.interpAlpha()).toBeCloseTo(0, 1)
    expect(p.prevPos().z).toBeCloseTo(before, 3) // prev = pre-step position
    expect(p.pos().z).toBeLessThan(p.prevPos().z) // moved forward in the step
    p.teleport(2, 0.95, -20)
    expect(p.prevPos()).toEqual({ x: 2, y: 0.95, z: -20 }) // no smear after teleport
    expect(p.interpAlpha()).toBe(0)
    p.dispose()
  })
  it('cleanup is safe and idempotent', async () => {
    const p = await make(); p.dispose(); p.dispose(); expect(p.ready).toBe(false)
  })
})
