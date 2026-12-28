import { describe,it,expect } from 'vitest'
import { phase53Profile, weatherProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase53 atmosphere visibility',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase53'))
  it('fog billboards rain streak splash rings medium',()=>{
    const p=phase53Profile('streets','medium')
    expect(p.fogBillboards).toBe(4); expect(p.rainStreakLen).toBeGreaterThan(0.8)
    expect(p.rainOpacity).toBeGreaterThan(0.5); expect(p.splashRings).toBe(60) })
  it('rain count unchanged for lag',()=>{
    expect(weatherProfile('river','medium').rain).toBeLessThan(360) })
  it('house interior none',()=>{
    expect(phase53Profile('house','medium').fogBillboards).toBe(0)
    expect(phase53Profile('house','medium').splashRings).toBe(0) })
})
