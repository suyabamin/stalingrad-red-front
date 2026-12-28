import { describe,it,expect } from 'vitest'
import { phase51Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase51 wet street visible reflection',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase51'))
  it('medium many glossy puddles+streaks, few draw calls',()=>{
    const p=phase51Profile('streets','medium')
    expect(p.puddles).toBeGreaterThanOrEqual(24); expect(p.streaks).toBeGreaterThanOrEqual(24)
    expect(p.puddleRoughness).toBeLessThan(0.1); expect(p.puddleEnv).toBeGreaterThan(2)
    expect(p.drawCalls).toBeLessThanOrEqual(5); expect(p.planarCamera).toBe(false) })
  it('snow ice fewer, house interior none',()=>{
    expect(phase51Profile('encirclement','medium').ice).toBe(true)
    expect(phase51Profile('encirclement','medium').puddles).toBeLessThan(phase51Profile('streets','medium').puddles)
    expect(phase51Profile('house','medium').puddles).toBe(0) })
  it('quality scaling',()=>{
    expect(phase51Profile('factory','low').puddles).toBeLessThan(phase51Profile('factory','medium').puddles)
    expect(phase51Profile('factory','high').puddles).toBeGreaterThan(phase51Profile('factory','medium').puddles) })
})
