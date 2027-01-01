import { describe, it, expect } from 'vitest'
import { PHASE88_TAG, SOVIET_MODEL_YAW, SOVIET_PROP_Z, DOGFIGHT, dogfightWaveTotal, targetCue, mission8Stage } from './phase87'
import { BUILD_TAG, MISSIONS } from './data'
describe('phase88 soviet airfield dogfight',()=>{
 it('tag + mission is Soviet dogfight not captured normal mission',()=>{
  expect(BUILD_TAG).toBe(PHASE88_TAG)
  expect(MISSIONS[7].title).toContain('Dogfight')
  expect(MISSIONS[7].briefing).toContain('Soviet Yak')
  expect(MISSIONS[7].objectives[0].text).toContain('Soviet Yak')
  expect(MISSIONS[7].objectives[1].text).toContain('Wave 1')
  expect(MISSIONS[7].objectives[2].text).toContain('Wave 2')})
 it('soviet model nose +Z mapped forward, prop at nose',()=>{
  expect(Math.cos(SOVIET_MODEL_YAW)).toBeCloseTo(-1); expect(SOVIET_PROP_Z).toBeLessThan(-4)})
 it('two waves, wingmen, radio, target cue arrows',()=>{
  expect(DOGFIGHT.waves).toEqual([2,2]); expect(dogfightWaveTotal()).toBe(4)
  expect(DOGFIGHT.wingmen).toBe(2); expect(DOGFIGHT.radio.length).toBeGreaterThanOrEqual(4)
  expect(targetCue(0,-50,0).arrow).toBe('▲'); expect(targetCue(50,0,0).dist).toBe(50)})
 it('stage needs all 4 bandits before landing',()=>{
  const p={tookOff:true,enemyPlaneDown:false,tankDown:true,landed:false}
  expect(mission8Stage({...p,kills:3})).toBe(2)
  expect(mission8Stage({...p,kills:4,enemyPlaneDown:true})).toBe(3)})
})
