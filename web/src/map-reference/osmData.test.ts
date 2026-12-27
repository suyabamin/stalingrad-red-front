// @ts-expect-error node types not installed; vitest runs in node
import { readFileSync } from 'node:fs'
// @ts-expect-error node types not installed
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = join((globalThis as any).process.cwd(), 'public', 'assets', 'osm')
const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8'))

describe('Phase 3 OSM AOI data', () => {
  it('manifest documents ODbL source and AOI', () => {
    expect(manifest.licence).toContain('ODbL')
    expect(manifest.aoi.centre).toEqual([48.708, 44.513])
  })
  for (const cat of ['buildings', 'roads', 'railways', 'waterways', 'landuse']) {
    it(`${cat}.geojson matches manifest and has features`, () => {
      const fc = JSON.parse(readFileSync(join(DIR, `${cat}.geojson`), 'utf8'))
      expect(fc.type).toBe('FeatureCollection')
      expect(fc.features.length).toBe(manifest.files[cat].features)
      expect(fc.features.length).toBeGreaterThan(0)
      expect(fc.features.every((f: any) => f.geometry && f.properties.category === cat)).toBe(true)
    })
  }
})
