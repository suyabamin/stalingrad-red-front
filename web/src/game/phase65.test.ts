import { describe,it,expect } from 'vitest'
import { phase65Profile } from './graphics'
import { BUILD_TAG } from './data'
describe('phase65 living atmosphere',()=>{
  it('build tag',()=>expect(BUILD_TAG).toContain('phase'))
  it('fog banks searchlight embers',()=>{ const p=phase65Profile('factory','medium',true)
    expect(p.fogBanks).toBe(4) // Phase86 night-only, fewer; expect(p.searchlights).toBe(2); expect(p.embers).toBe(70)
    expect(phase65Profile('house','medium',false).fogBanks).toBe(0) })
})
