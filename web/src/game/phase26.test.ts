import { describe,it,expect } from 'vitest'
import { ENV_IDENTITY, identityFor, MISSION_LOOKS, groundProfile } from './graphics'
const THEMES=['river','streets','house','factory','encirclement','final','pavlov']
describe('phase26 mission identity',()=>{
  it('every mission has a unique signature prop and palette',()=>{
    const sigs=THEMES.map(t=>identityFor(t).signature)
    expect(new Set(sigs).size).toBe(THEMES.length)
    const accents=THEMES.map(t=>identityFor(t).accent)
    expect(new Set(accents).size).toBe(THEMES.length)
  })
  it('sky/fog/ground differ strongly between missions',()=>{
    expect(new Set(THEMES.map(t=>MISSION_LOOKS[t].fog)).size).toBe(THEMES.length)
    expect(new Set(THEMES.map(t=>MISSION_LOOKS[t].skyTop)).size).toBe(THEMES.length)
    expect(new Set(THEMES.map(t=>groundProfile(t).baseTint)).size).toBeGreaterThanOrEqual(6)
  })
  it('identity matches battlefield: snow ice, factory coal, final banners',()=>{
    expect(identityFor('encirclement').signature).toBe('iceshard')
    expect(identityFor('factory').signature).toBe('coalpile')
    expect(identityFor('final').signature).toBe('banner')
    expect(identityFor('river').weather).toContain('mist')
    for(const t of THEMES) expect(ENV_IDENTITY[t]).toBeDefined()
  })
})
