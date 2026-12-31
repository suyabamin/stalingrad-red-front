import { describe,it,expect } from 'vitest'
import { reflectionPhase81 } from './graphics'
import { BUILD_TAG } from './data'
describe('phase81 reflections',()=>{
  it('tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('planar high only, medium env fallback',()=>{
    expect(reflectionPhase81('high').planar).toBe(true)
    expect(reflectionPhase81('medium').mode).toBe('env-fallback')
    expect(reflectionPhase81('medium').puddleEnv).toBeGreaterThan(2) })
})
