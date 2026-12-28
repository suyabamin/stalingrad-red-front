import { describe,it,expect } from 'vitest'
import { phase50Profile, facadeTrimFor, anisotropyFor, qualityProfile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase50 anti-blockiness',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase50'))
  it('medium anisotropy doubled, pixel ratio stays native for lag',()=>{
    const p=phase50Profile('medium')
    expect(p.anisotropy).toBe(8); expect(p.pixelRatioCap).toBe(1)
    expect(anisotropyFor('medium',16)).toBe(8); expect(anisotropyFor('high',16)).toBe(16) })
  it('grunge finer, trilinear mipmaps, srgb, msaa',()=>{
    const p=phase50Profile('medium')
    expect(p.grungeSize).toBe(512); expect(p.trilinearMipmaps).toBe(true)
    expect(p.srgbOutput).toBe(true); expect(p.antialias).toBe(true) })
  it('facade trim only big flat walls, off on low',()=>{
    expect(facadeTrimFor(12,10,4,0)).toBe(true)
    expect(facadeTrimFor(2,1,1,0)).toBe(false)
    expect(facadeTrimFor(12,10,4,1)).toBe(false)
    expect(phase50Profile('low').facadeTrim).toBe(false) })
  it('quality order preserved',()=>{
    expect(qualityProfile('low').anisotropy).toBeLessThan(qualityProfile('medium').anisotropy)
    expect(qualityProfile('medium').anisotropy).toBeLessThan(qualityProfile('high').anisotropy) })
})
