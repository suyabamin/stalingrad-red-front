import { describe,it,expect } from 'vitest'
import { finalGradeProfile, finalGradeFilter, GRAPHICS_LIST_PHASES } from './graphics'
import { BUILD_TAG } from './data'
describe('phase85 color grading',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase85'))
  it('medium grade capped, neutral respected',()=>{
    const p=finalGradeProfile('factory','medium',false,'cinematic')
    expect(p.saturation).toBeLessThanOrEqual(1.24); expect(p.aces).toBe(true)
    expect(finalGradeFilter('factory','medium',false,'neutral')).toBe('none')
    expect(finalGradeFilter('factory','medium',false,'cinematic')).toContain('saturate') })
  it('12-item list complete',()=>expect(GRAPHICS_LIST_PHASES).toHaveLength(12))
})
