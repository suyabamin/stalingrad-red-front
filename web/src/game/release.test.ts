import { describe, it, expect } from 'vitest'
import { UNKNOWN_ASSET_KEYS, UNKNOWN_ASSET_FILES, filterAssetDefs } from './release'
import { MISSION04 } from './data'

// Phase 16: release-safe config must exclude exactly the UNKNOWN-licence
// owner uploads recorded in the Phase 12 asset register, nothing else.
describe('release-safe asset config', () => {
  const unknownInRegister = MISSION04.uploadedAssets
    .filter(a => a.licence.startsWith('UNKNOWN'))

  it('UNKNOWN key/file lists match the asset register', () => {
    expect([...UNKNOWN_ASSET_KEYS].sort())
      .toEqual(unknownInRegister.map(a => a.key).sort())
    expect([...UNKNOWN_ASSET_FILES].sort())
      .toEqual(unknownInRegister.map(a => a.file).sort())
    expect(UNKNOWN_ASSET_KEYS).toHaveLength(13) // 9 phase12 + 4 phase18
  })

  it('panzergrenadier (CC0) is NOT excluded', () => {
    expect(UNKNOWN_ASSET_KEYS).not.toContain('panzergrenadier')
    expect(UNKNOWN_ASSET_FILES).not.toContain('panzergrenadier.glb')
  })

  it('filterAssetDefs removes only UNKNOWN keys in release-safe mode', () => {
    const defs: [string, string][] = [
      ['soldier', 'wehrmacht_soldier'], ['t34', 't34'],
      ['panzergrenadier', 'panzergrenadier'], ['sentinel', 'red_star_sentinel'],
      ['barrier', 'concrete_road_barrier'],
    ]
    expect(filterAssetDefs(defs, true).map(d => d[0]))
      .toEqual(['soldier', 'panzergrenadier', 'barrier'])
    expect(filterAssetDefs(defs, false)).toHaveLength(5)
  })
})
