import { describe,it,expect } from 'vitest'
import { phase52Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase52 dense street dressing',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase52'))
  it('medium trucks stacks wires signs posters',()=>{
    const p=phase52Profile('river','medium')
    expect(p.trucks).toBe(2); expect(p.stacks).toBeGreaterThanOrEqual(10)
    expect(p.crossWires).toBeGreaterThanOrEqual(5); expect(p.posters).toBeGreaterThanOrEqual(6) })
  it('pbr paint glass rubber distinct',()=>{
    const p=phase52Profile('factory','medium')
    expect(p.glassRoughness).toBeLessThan(p.paintRoughness)
    expect(p.paintRoughness).toBeLessThan(p.rubberRoughness)
    expect(p.glassEnv).toBeGreaterThan(p.paintEnv)
    expect(p.paintEnv).toBeGreaterThan(p.rubberEnv) })
  it('house interior no trucks/wires',()=>{
    expect(phase52Profile('house','medium').trucks).toBe(0)
    expect(phase52Profile('house','medium').crossWires).toBe(0) })
})
