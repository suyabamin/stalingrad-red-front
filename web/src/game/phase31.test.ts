import { describe, expect, it } from 'vitest'
import { foregroundCounts, shardColor, rimLight, smokeOpacity } from './graphics'

describe('phase31 max detail + cinematic lighting', () => {
  it('foreground detail counts scale with quality tier', () => {
    const lo = foregroundCounts('low'), md = foregroundCounts('medium'), hi = foregroundCounts('high')
    expect(hi.shards).toBeGreaterThan(md.shards)
    expect(md.shards).toBeGreaterThan(lo.shards)
    expect(hi.rebar).toBeGreaterThan(lo.rebar)
    expect(hi.smoke).toBeGreaterThan(lo.smoke)
    // bounded: instanced kinds stay cheap even on high
    expect(hi.shards + hi.rebar + hi.slabs).toBeLessThan(400)
  })
  it('shard palette differs per battlefield', () => {
    const colors = ['river','streets','house','factory','encirclement','final','pavlov'].map(shardColor)
    expect(new Set(colors).size).toBe(7)
    expect(shardColor('unknown')).toBe(shardColor('river'))
  })
  it('rim light: off on low, cool at night, warmest at final dusk', () => {
    expect(rimLight('factory', false, 'low').intensity).toBe(0)
    expect(rimLight('factory', true, 'medium').color).toBe(0x9db8dd)
    expect(rimLight('final', false, 'high').intensity)
      .toBeGreaterThan(rimLight('house', false, 'high').intensity)
  })
  it('smoke columns: factory densest, snow faintest, dimmer at night', () => {
    expect(smokeOpacity('factory', false)).toBeGreaterThan(smokeOpacity('streets', false))
    expect(smokeOpacity('encirclement', false)).toBeLessThan(smokeOpacity('streets', false))
    expect(smokeOpacity('factory', true)).toBeLessThan(smokeOpacity('factory', false))
  })
})
