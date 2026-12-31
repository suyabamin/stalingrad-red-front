import { describe,it,expect } from 'vitest'
import { MISSIONS, WEAPONS, damageFalloff } from './data'
describe('campaign data',()=>{
  it('has six missions with objectives',()=>{ expect(MISSIONS).toHaveLength(8) // 6 campaign + Pavlov slice + Mission 8 airfield
    for(const m of MISSIONS){ expect(m.objectives.length).toBeGreaterThanOrEqual(3)
      for(const o of m.objectives) expect(o.enemies).toBeGreaterThan(0) } })
  it('mosin is bolt-action slow, ppsh is auto',()=>{ expect(WEAPONS[0].auto).toBe(false)
    expect(WEAPONS[0].fireInterval).toBeGreaterThan(1); expect(WEAPONS[1].auto).toBe(true); expect(WEAPONS[1].mag).toBe(35) })
  it('damage falls off with distance',()=>{ expect(damageFalloff(80,10)).toBe(80); expect(damageFalloff(80,90)).toBeLessThan(80) })
})
