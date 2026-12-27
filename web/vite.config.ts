import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-expect-error node types are not installed in this project
import { rmSync, existsSync } from 'node:fs'
// @ts-expect-error node types are not installed in this project
import { join } from 'node:path'

// Phase 16 release-safe build (`npm run build:release`, mode "release"):
// UNKNOWN-licence owner-uploaded models must not ship. They live in
// public/ (copied verbatim), so delete them from dist after bundling.
// Runtime side: src/game/release.ts (not loaded, procedural replacements).
const UNKNOWN_GLB = [
  't34.glb', 'panzer_iv.glb', 'pillbox.glb', 'rubble_pile.glb',
  'wall_brick.glb', 'car_wreck.glb', 'lamppost.glb', 'barrel_fire.glb',
  'red_star_sentinel.glb', 'mp40.glb', 'bf109.glb', 'mosin_viewmodel.glb', 'anti_aircraft_gun.glb',
]
function stripUnknownAssets(): Plugin {
  let outDir = 'dist'
  return {
    name: 'strip-unknown-licence-assets',
    apply: 'build',
    configResolved(cfg) { outDir = cfg.build.outDir },
    closeBundle() {
      for (const f of UNKNOWN_GLB) {
        const p = join(outDir, 'assets', 'models', f)
        if (existsSync(p)) { rmSync(p); console.log(`[release-safe] excluded UNKNOWN-licence asset: ${f}`) }
      }
      const audioDir = join(outDir, 'assets', 'audio')
      if (existsSync(audioDir)) { rmSync(audioDir, { recursive: true }); console.log('[release-safe] excluded UNKNOWN-licence recorded audio') }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const releaseSafe = env.VITE_RELEASE_SAFE === '1'
  return {
    plugins: [react(), ...(releaseSafe ? [stripUnknownAssets()] : [])],
    build: { chunkSizeWarningLimit: 6000 },
  }
})
