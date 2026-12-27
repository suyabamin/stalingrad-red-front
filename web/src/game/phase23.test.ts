import { describe,it,expect } from 'vitest'
import { WEAPONS } from './data'
import { WEAPON_REGISTRY, WEAPON_FEEL, weaponAudit } from './combat'
import { themeDetail } from './graphics'
describe('phase23 weapons + detail',()=>{
  it('registry matches playable weapons incl C96',()=>{
    const a=weaponAudit(WEAPONS.map(w=>w.id))
    expect(a.missing).toEqual([]); expect(a.extra).toEqual([])
    expect(a.incomplete).toEqual([]); expect(a.pistolAuto).toEqual([])
    expect(a.ids).toContain('c96') })
  it('every weapon has feel + sane stats',()=>{
    for(const w of WEAPONS){ expect(WEAPON_FEEL[w.id]).toBeTruthy()
      expect(w.mag).toBeGreaterThan(0); expect(w.damage).toBeGreaterThan(0)
      expect(w.reloadTime).toBeGreaterThan(0) } })
  it('pistols single-fire, smgs auto, mosin hardest hit',()=>{
    const by=(id:string)=>WEAPONS.find(w=>w.id===id)!
    expect(by('tt33').auto).toBe(false); expect(by('c96').auto).toBe(false)
    expect(by('ppsh').auto).toBe(true); expect(by('mp40').auto).toBe(true)
    expect(by('mosin').damage).toBeGreaterThan(by('c96').damage) })
  it('theme detail differs per mission and scales with quality',()=>{
    const river=themeDetail('river','high'), fac=themeDetail('factory','high')
    expect(river[0].kind).toBe('reed'); expect(fac[0].kind).toBe('barrel')
    const hi=themeDetail('streets','high').reduce((s,d)=>s+d.count,0)
    const lo=themeDetail('streets','low').reduce((s,d)=>s+d.count,0)
    expect(hi).toBeGreaterThan(lo); expect(lo).toBeGreaterThan(0)
    for(const t of ['river','streets','house','factory','encirclement','final','pavlov'])
      expect(themeDetail(t,'medium').length).toBeGreaterThan(1) })
})
