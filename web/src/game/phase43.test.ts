import { describe,it,expect } from 'vitest'
import { pbrProfile,envProfile,reflectionProfile,fogProfile,weatherProfile,cinematicGrade } from './graphics'
import { BUILD_TAG } from './data'
describe('phase43 visual realism overhaul',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase43'))
  it('pbr surfaces distinct, no plastic/chrome extremes',()=>{
    expect(pbrProfile('glass').roughness).toBeLessThan(0.15)
    expect(pbrProfile('rubber').metalness).toBe(0)
    expect(pbrProfile('armor').roughness).toBeGreaterThan(0.5)
    expect(pbrProfile('wet').envMapIntensity).toBeGreaterThan(pbrProfile('concrete').envMapIntensity) })
  it('env/reflection scale with quality, low has no planar cost',()=>{
    expect(envProfile('high',false).resolution).toBeGreaterThan(envProfile('low',false).resolution)
    expect(envProfile('medium',true).intensity).toBeLessThan(envProfile('medium',false).intensity)
    expect(reflectionProfile('low').resolution).toBe(0)
    expect(reflectionProfile('high').puddleEnv).toBeGreaterThan(reflectionProfile('low').puddleEnv) })
  it('fog layers scale, factory denser than house',()=>{
    expect(fogProfile('factory','high',false).layers).toBeGreaterThan(fogProfile('factory','low',false).layers)
    expect(fogProfile('factory','medium',false).opacity).toBeGreaterThan(fogProfile('house','medium',false).opacity) })
  it('weather mission-appropriate',()=>{
    expect(weatherProfile('river','medium').rain).toBeGreaterThan(0)
    expect(weatherProfile('house','high').rain).toBe(0)
    expect(weatherProfile('encirclement','high').rain).toBe(0)
    expect(weatherProfile('final','medium').ash).toBeGreaterThan(0)
    expect(weatherProfile('river','low').rain).toBeLessThan(weatherProfile('river','high').rain) })
  it('grade configurable, neutral is identity',()=>{
    expect(cinematicGrade('neutral',false).tealShadow).toBe(0)
    expect(cinematicGrade('cinematic',false).tealShadow).toBeGreaterThan(0)
    expect(cinematicGrade(undefined,true).warmHighlight).toBeGreaterThan(0) })
})
