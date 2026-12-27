#!/usr/bin/env node
/** Validate public/assets/osm GeoJSON against manifest.json. Exit 1 on mismatch. */
import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'osm')
const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8'))
let fail = 0
for (const [cat, info] of Object.entries(manifest.files)) {
  const path = join(DIR, info.file)
  const fc = JSON.parse(readFileSync(path, 'utf8'))
  const bytes = statSync(path).size
  const bad = fc.features.filter((f) => f.type !== 'Feature' || !f.geometry || f.properties.category !== cat)
  const ok = fc.type === 'FeatureCollection' && fc.features.length === info.features && bytes === info.bytes && bad.length === 0
  console.log(`${ok ? 'OK ' : 'FAIL'} ${cat}: ${fc.features.length} features, ${bytes} bytes`)
  if (!ok) fail++
}
console.log(fail ? `${fail} categories FAILED` : 'All OSM AOI files match manifest.')
process.exit(fail ? 1 : 0)
