import { describe, expect, it } from 'vitest'
import { shouldMergeStatic, staticMaterialSig, staticMergeKey, batchCastShadow } from './graphics'
import { FrameStats } from './qa'

const ok = { materialKind: 'MeshStandardMaterial', transparent: false, instanced: false,
  hasPosition: true, hasNormal: true, hasUv: true, morphTargets: 0 }

describe('phase32 generalized static merge eligibility', () => {
  it('merges opaque standard meshes (boxes, pipes, barrels, cones)', () => {
    expect(shouldMergeStatic(ok)).toBe(true)
  })
  it('never merges animated/transparent/instanced/shader/basic meshes', () => {
    expect(shouldMergeStatic({ ...ok, transparent: true })).toBe(false) // smoke/flame/marker
    expect(shouldMergeStatic({ ...ok, instanced: true })).toBe(false)
    expect(shouldMergeStatic({ ...ok, materialKind: 'ShaderMaterial' })).toBe(false) // sky dome
    expect(shouldMergeStatic({ ...ok, materialKind: 'MeshBasicMaterial' })).toBe(false)
    expect(shouldMergeStatic({ ...ok, morphTargets: 1 })).toBe(false)
    expect(shouldMergeStatic({ ...ok, hasUv: false })).toBe(false)
  })
  it('material signature separates colour/rough/emissive/texture', () => {
    const base = { texUuid: null, color: 0x8a5a44, roughness: 0.95, metalness: 0.02,
      emissive: 0, emissiveIntensity: 1, side: 0 }
    expect(staticMaterialSig(base)).toBe(staticMaterialSig({ ...base }))
    expect(staticMaterialSig(base)).not.toBe(staticMaterialSig({ ...base, color: 0x111111 }))
    expect(staticMaterialSig(base)).not.toBe(staticMaterialSig({ ...base, emissive: 0xffca7a }))
    expect(staticMaterialSig({ ...base, texUuid: 'a' })).not.toBe(staticMaterialSig({ ...base, texUuid: 'b' }))
  })
  it('merge key bands by z and height, separates indexed geometry', () => {
    expect(staticMergeKey('s', 1, -10, 72, true)).toBe(staticMergeKey('s', 5, -60, 72, true))
    expect(staticMergeKey('s', 1, -10, 72, true)).not.toBe(staticMergeKey('s', 1, -80, 72, true))
    expect(staticMergeKey('s', 56, -10, 72, true)).not.toBe(staticMergeKey('s', 1, -10, 72, true)) // balloon vs ground
    expect(staticMergeKey('s', 1, -10, 72, true)).not.toBe(staticMergeKey('s', 1, -10, 72, false))
  })
  it('batch shadow casting needs a big-enough member, off on low', () => {
    expect(batchCastShadow([{ castShadow: true, radius: 2 }], 'medium')).toBe(true)
    expect(batchCastShadow([{ castShadow: true, radius: 0.1 }], 'medium')).toBe(false)
    expect(batchCastShadow([{ castShadow: false, radius: 5 }], 'medium')).toBe(false)
    expect(batchCastShadow([{ castShadow: true, radius: 2 }], 'low')).toBe(false)
  })
  it('bench summary carries renderer memory/program counts', () => {
    const f = new FrameStats(); f.drawCalls = 300; f.geometries = 120; f.textures = 24; f.programs = 9
    const s = f.summary()
    expect(s.drawCalls).toBe(300); expect(s.geometries).toBe(120)
    expect(s.textures).toBe(24); expect(s.programs).toBe(9)
  })
})
