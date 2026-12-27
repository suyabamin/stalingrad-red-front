import { describe,it,expect } from 'vitest'
import { ARCHITECTURE, architectureFor } from './graphics'
const THEMES=['river','streets','house','factory','encirclement','final','pavlov']
describe('phase27 distinct battlefields',()=>{
  it('every mission has a unique landmark, composition and roofline profile',()=>{
    expect(new Set(THEMES.map(t=>architectureFor(t).landmark)).size).toBe(THEMES.length)
    expect(new Set(THEMES.map(t=>architectureFor(t).composition)).size).toBe(THEMES.length)
    expect(new Set(THEMES.map(t=>architectureFor(t).heights.join(','))).size).toBe(THEMES.length)
  })
  it('silhouettes match battlefield: steppe low/open, streets tall, final rising',()=>{
    const max=(t:string)=>Math.max(...architectureFor(t).heights)
    expect(max('encirclement')).toBeLessThanOrEqual(5)
    expect(max('streets')).toBeGreaterThan(max('house'))
    expect(max('river')).toBeLessThan(max('factory'))
    const f=architectureFor('final').heights
    expect(f).toEqual([...f].sort((x,y)=>x-y)) // terraces rise to summit
    expect(architectureFor('factory').roofline).toBe('sawtooth')
    expect(architectureFor('encirclement').roofline).toBe('hut')
  })
  it('architecture sits outside the play corridor',()=>{
    for(const t of THEMES){ expect(ARCHITECTURE[t].setback).toBeGreaterThanOrEqual(23)
      expect(ARCHITECTURE[t].heights).toHaveLength(6) }
  })
})
