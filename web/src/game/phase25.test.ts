import { describe, it, expect } from 'vitest'
import { groundProfile, groundDetailCounts, groundedY } from './graphics'
const THEMES=['river','streets','house','factory','encirclement','final','pavlov']
describe('phase25 ground depth',()=>{
  it('every theme has a distinct surface recipe',()=>{
    const recipes=THEMES.map(t=>JSON.stringify(groundProfile(t).patches))
    expect(new Set(recipes).size).toBe(THEMES.length)
    for(const t of THEMES){ const g=groundProfile(t)
      expect(g.patches.length).toBeGreaterThanOrEqual(3)
      expect(g.normalScale).toBeGreaterThan(0.5) }
  })
  it('material distinction: snow only steppe, concrete in built areas, mud at river',()=>{
    const kinds=(t:string)=>groundProfile(t).patches.map(p=>p.kind)
    expect(kinds('encirclement')).toContain('snow')
    for(const t of THEMES.filter(t=>t!=='encirclement')) expect(kinds(t)).not.toContain('snow')
    for(const t of ['streets','factory','pavlov','house']) expect(kinds(t)).toContain('concrete')
    expect(kinds('river')).toContain('mud')
    expect(groundProfile('encirclement').baseTint).toBeGreaterThan(groundProfile('river').baseTint)
  })
  it('relief outside corridor, interior flattest',()=>{
    expect(groundProfile('house').relief).toBeLessThan(groundProfile('final').relief)
    for(const t of THEMES) expect(groundProfile(t).relief).toBeGreaterThan(0)
  })
  it('detail counts scale with quality, bounded draw kinds',()=>{
    const lo=groundDetailCounts('low'), me=groundDetailCounts('medium'), hi=groundDetailCounts('high')
    expect(lo.mounds).toBeLessThan(me.mounds); expect(me.mounds).toBeLessThan(hi.mounds)
    expect(lo.contact).toBeLessThan(hi.contact); expect(hi.patchScale).toBe(1)
  })
  it('groundedY settles props into the surface, never floats',()=>{
    for(const h of [0.09,0.24,0.55,1.1,2.6]){ expect(groundedY(h)).toBeLessThanOrEqual(h/2); expect(groundedY(h)).toBeGreaterThan(0) }
    expect(groundedY(1,0)).toBe(0.5)
  })
})
