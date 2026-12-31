import { describe,it,expect } from 'vitest'
import { phase86Profile, volumetricProfile, phase65Profile, bigVisualProfile, groundProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase86 restore decorated city',()=>{
  it('tag',()=>expect(BUILD_TAG).toBe('phase87-airplane-tank')) // Phase87 on top of Phase86 city
  it('dense spawn buildings all outdoor missions, interior none',()=>{
    for(const t of ['river','streets','factory','encirclement','final','pavlov']){
      const p=phase86Profile(t,'medium',false)
      expect(p.spawnBuildings).toBe(12); expect(p.buildingInnerFace).toBeLessThan(7)
      expect(p.tank).toBe(true) }
    expect(phase86Profile('house','medium',false).spawnBuildings).toBe(0) })
  it('snow mission is dark village, not white empty',()=>{
    const p=phase86Profile('encirclement','medium',false)
    expect(p.village).toBe(true)
    const bv=bigVisualProfile('encirclement','medium')
    expect(bv.style).toBe('snowvillage'); expect(bv.heightMul).toBeGreaterThanOrEqual(1)
    expect(bv.wallTint).not.toBe(0xd4dcd8)
    expect(groundProfile('encirclement').baseTint).not.toBe(0xaebebe) })
  it('daytime shafts/fog discs off, night shafts kept',()=>{
    expect(volumetricProfile('factory','medium',false).shafts).toBe(0)
    expect(volumetricProfile('factory','medium',true).shafts).toBe(4)
    expect(phase65Profile('factory','medium',false).fogBanks).toBe(0)
    expect(phase86Profile('river','medium',false).daytimeShafts).toBe(0) })
  it('discs faint, medium css filter off',()=>{
    const p=phase86Profile('streets','medium',false)
    expect(p.contactOpacity).toBeLessThanOrEqual(0.1)
    expect(p.scorchOpacity).toBeLessThanOrEqual(0.15)
    expect(p.cssFilterMedium).toBe(false) })
})
