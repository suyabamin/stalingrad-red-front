import { describe,it,expect } from 'vitest'
import { gradeFor, gradeFilter, dressingProfile, starCount, glowOpacity, COLOR_GRADES } from './graphics'
const THEMES=['river','streets','house','factory','encirclement','final','pavlov']
describe('phase29 reference detail + colour grade + night',()=>{
  it('every mission has a rich bounded grade, factory/final warmest',()=>{
    for(const t of THEMES){ const g=gradeFor(t,false,'medium')
      expect(g.saturation).toBeGreaterThan(1.05); expect(g.saturation).toBeLessThan(1.3)
      expect(g.contrast).toBeGreaterThan(1.03); expect(g.contrast).toBeLessThan(1.2) }
    expect(COLOR_GRADES.factory.warmth).toBeGreaterThan(COLOR_GRADES.encirclement.warmth)
    expect(gradeFilter('factory',false,'medium')).toContain('saturate(')
  })
  it('low quality disables grade filter for UHD 620 cost, night cools warmth',()=>{
    expect(gradeFilter('factory',false,'low')).toBe('none')
    expect(gradeFor('factory',true,'medium').warmth).toBeLessThan(gradeFor('factory',false,'medium').warmth)
    expect(gradeFor('factory',true,'medium').contrast).toBeGreaterThan(gradeFor('factory',false,'medium').contrast)
  })
  it('dressing is per-mission distinct and quality-scaled',()=>{
    const kinds=(t:string)=>dressingProfile(t,'high').map(d=>d.kind)
    expect(kinds('factory')).toContain('sleeper'); expect(kinds('factory')).toContain('pipestack')
    expect(kinds('river')).toContain('bollard'); expect(kinds('encirclement')).toContain('haystack')
    expect(kinds('final')).toContain('bannerpole'); expect(kinds('streets')).toContain('signboard')
    const total=(t:string,q:'low'|'medium'|'high')=>dressingProfile(t,q).reduce((a,d)=>a+d.count,0)
    for(const t of THEMES){ expect(total(t,'high')).toBeGreaterThan(total(t,'medium'))
      expect(total(t,'medium')).toBeGreaterThan(total(t,'low'))
      expect(dressingProfile(t,'high').length).toBeLessThanOrEqual(7) } // bounded draw calls
  })
  it('night glow and stars scale sensibly',()=>{
    expect(glowOpacity(true)).toBeGreaterThan(glowOpacity(false))
    expect(starCount('high')).toBeGreaterThan(starCount('low'))
  })
})
