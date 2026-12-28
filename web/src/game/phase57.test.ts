import { describe,it,expect } from 'vitest'
import { phase57Profile, cinematicGrade } from './graphics'
import { BUILD_TAG } from './data'
describe('phase57 grade shadow',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase57'))
  it('strong teal-orange, neutral off',()=>{
    const p=phase57Profile('medium')
    expect(p.tealShadow).toBeGreaterThanOrEqual(0.28)
    expect(p.warmHighlight).toBeGreaterThanOrEqual(0.2)
    expect(cinematicGrade('neutral',false).tealShadow).toBe(0) })
  it('medium soft shadow radius, no css filter cost',()=>{
    expect(phase57Profile('medium').shadowRadius).toBe(4)
    expect(phase57Profile('medium').cssFilter).toBe(false)
    expect(phase57Profile('high').cssFilter).toBe(true) })
})
