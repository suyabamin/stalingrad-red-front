import { describe,it,expect } from 'vitest'
import { markerProfile,handProfile,windowVariant,WINDOW_VARIANTS,groundProfile } from './graphics'
import { WEAPON_FEEL } from './combat'
describe('phase41 player-view fixes',()=>{
  it('objective marker is a subtle ground ring, not a tall cylinder',()=>{
    const m=markerProfile(); expect(m.ringOuter).toBeLessThan(2); expect(m.diamondY).toBeLessThan(3); expect(m.beamOpacity).toBeLessThan(0.25) })
  it('hands are big enough to see gripping the gun',()=>{
    expect(handProfile().scale).toBeGreaterThan(1.05); expect(handProfile().foreRadius).toBeGreaterThanOrEqual(0.05) })
  it('window glass varies and is never pure black',()=>{
    const seen=new Set([0,1,2,3,4].map(windowVariant)); expect(seen.size).toBe(WINDOW_VARIANTS.length)
    for(const v of WINDOW_VARIANTS) expect(v).toBeGreaterThan(0x222222) })
  it('ground tints are light enough for texture detail to read',()=>{
    for(const t of ['river','streets','house','factory','final']){ const c=groundProfile(t).baseTint
      expect(((c>>16)&255)+((c>>8)&255)+(c&255)).toBeGreaterThan(330) } })
  it('hip viewmodel sits high enough that gun+hands are in frame',()=>{
    for(const f of Object.values(WEAPON_FEEL)) expect(f.hip[1]).toBeGreaterThan(-0.16) })
})
import { BUILD_TAG, MISSIONS } from './data'
describe('phase41 build identity',()=>{
  it('build tag is visible so an old localhost version is recognisable',()=>{
    expect(BUILD_TAG).toContain('phase41')
    expect(MISSIONS[0].objectives[0].text).toBe('Land and secure the jetty') })
})
