import { describe,it,expect } from 'vitest'
import { phase56Profile, pbrKindForName, envProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase56 hdri pbr visibility',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase56'))
  it('medium env stronger, silhouettes on',()=>{
    const p=phase56Profile('medium')
    expect(p.envIntensity).toBeGreaterThanOrEqual(0.85); expect(p.envSilhouettes).toBe(true)
    expect(p.glassEnv).toBeGreaterThan(p.paintEnv)
    expect(envProfile('medium',true).intensity).toBeLessThan(envProfile('medium',false).intensity) })
  it('name classification',()=>{
    expect(pbrKindForName('windshield_glass',0.5,0)).toBe('glass')
    expect(pbrKindForName('tyre_front',0.5,0)).toBe('rubber')
    expect(pbrKindForName('turret_armor',0.5,0)).toBe('armor')
    expect(pbrKindForName('cab_paint',0.5,0)).toBe('paint')
    expect(pbrKindForName('unknown',0.1,0)).toBe('glass') })
})
