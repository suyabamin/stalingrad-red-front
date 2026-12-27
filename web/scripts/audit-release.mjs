// Phase 15 release audit: every shipped asset must be in the licence
// register, map attribution must be present, deployment config must serve
// the SPA route /map-reference. Exit 1 on any FAIL. UNKNOWN-licence owner
// uploads are reported as a release GATE warning, not hidden.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const web = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(web, p), 'utf8')
let fails = 0, warns = 0
const ok = (cond, label) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) fails++ }
const warn = label => { console.log(`WARN  ${label}`); warns++ }

const manifest = read('public/assets/ASSET_MANIFEST.md')
const models = readdirSync(join(web, 'public/assets/models')).filter(f => f.endsWith('.glb'))
for (const m of models) ok(manifest.includes(m), `model in licence register: ${m}`)
const textures = readdirSync(join(web, 'public/assets/textures'))
ok(textures.length === 14 && manifest.includes('Poly Haven'), `textures registered (CC0 Poly Haven): ${textures.length} files`)

const unknown = manifest.split('\n').filter(l => l.includes('UNKNOWN') && l.includes('.glb')).map(l => (l.match(/([a-z0-9_]+\.glb)/) || [])[1]).filter(Boolean)
// Phase 16: --release-safe audits the release-safe dist/ instead: the
// UNKNOWN models must be absent from the shipped build (gate closed),
// while public/ sources stay untouched for the default owner build.
const releaseSafe = process.argv.includes('--release-safe')
if (releaseSafe) {
  const distModels = existsSync(join(web, 'dist/assets/models'))
    ? readdirSync(join(web, 'dist/assets/models')).filter(f => f.endsWith('.glb')) : []
  ok(distModels.length > 0, `release-safe dist models present: ${distModels.length}`)
  for (const f of unknown) ok(!distModels.includes(f), `UNKNOWN-licence model excluded from dist: ${f}`)
  ok(distModels.includes('panzergrenadier.glb'), 'CC0 panzergrenadier still shipped')
  ok(existsSync(join(web, '.env.release')) && read('.env.release').includes('VITE_RELEASE_SAFE=1'),
    '.env.release sets VITE_RELEASE_SAFE=1')
  ok(read('src/game/release.ts').includes('UNKNOWN_ASSET_KEYS'), 'runtime release-safe switch present (src/game/release.ts)')
} else if (unknown.length) warn(`licence UNKNOWN owner uploads (commercial/public release gate): ${unknown.join(', ')}`)
ok(!/vefects|pyrolux/i.test(models.join(' ')), 'no Vefects/Pyrolux assets shipped')

const app = read('src/App.tsx')
for (const needle of ['Tactical_Gamer', 'falk lochmann', 'PolyDucky', 'Poly Haven', 'OpenStreetMap', 'OpenFreeMap', 'licence UNKNOWN', 'Release-safe build', 'Panzergrenadier'])
  ok(app.includes(needle), `credits attribution present: ${needle}`)

const mapCfg = read('src/map-reference/mapConfig.ts')
ok(mapCfg.includes('© OpenStreetMap contributors © OpenFreeMap'), 'map attribution string present')
ok(mapCfg.includes('tiles.openfreemap.org/styles/liberty'), 'map style = OpenFreeMap Liberty (free, no key)')
const osm = JSON.parse(read('public/assets/osm/manifest.json'))
ok(String(osm.licence).includes('ODbL'), 'OSM AOI dataset licence = ODbL documented')
for (const f of ['buildings', 'roads', 'railways', 'waterways', 'landuse'])
  ok(existsSync(join(web, `public/assets/osm/${f}.geojson`)), `OSM layer shipped: ${f}.geojson`)

const vercel = JSON.parse(read('vercel.json'))
ok(vercel.framework === 'vite' && vercel.outputDirectory === 'dist' && vercel.buildCommand === 'npm run build',
  'vercel.json: vite / npm run build / dist (Root Directory must be web/)')
ok(Array.isArray(vercel.rewrites) && vercel.rewrites.some(r => r.destination === '/index.html'),
  'vercel.json: SPA rewrite so /map-reference deep link works')
const pkg = JSON.parse(read('package.json'))
ok(pkg.scripts.build.includes('tsc') && pkg.scripts.test.includes('vitest'), 'package.json build/test scripts present')
ok(existsSync(join(web, 'package-lock.json')), 'package-lock.json present (npm ci reproducible)')

const publicMb = (dir => { let n = 0; const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); e.isDirectory() ? walk(p) : n += statSync(p).size } }; walk(dir); return n / 1048576 })(join(web, 'public'))
console.log(`INFO  public/ payload ${publicMb.toFixed(1)} MB, models ${models.length}`)
console.log(`\nRelease audit: ${fails} FAIL, ${warns} WARN (gate warnings must be resolved/accepted before public release)`)
process.exit(fails ? 1 : 0)
