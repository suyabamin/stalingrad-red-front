// Phase 16 release-blocker closure: release-safe build configuration.
//
// Default build (owner instruction, personal project) integrates the
// owner-uploaded models whose licence is UNKNOWN in the repo audit.
// Release-safe build (`npm run build:release`, Vite mode "release",
// .env.release sets VITE_RELEASE_SAFE=1) excludes those 9 models:
// they are not loaded at runtime, procedural original replacements are
// placed at the same positions, and the Vite plugin in vite.config.ts
// deletes the .glb files from dist/ so they are not shipped at all.
// CC-BY (Wehrmacht/ruins/Panzer I/Hs 129) and CC0 (Poly Haven props,
// panzergrenadier) assets stay in both configurations.

/** Asset keys (Game.ts loadAssets) whose licence is UNKNOWN. */
export const UNKNOWN_ASSET_KEYS = [
  't34', 'panzeriv', 'pillbox', 'rubblepile', 'wallbrick',
  'carwreck', 'lamppost', 'barrelfire', 'sentinel',
  // Phase 18 owner uploads, licence UNKNOWN
  'mp40', 'bf109', 'mosinview', 'aagun',
] as const

/** Shipped .glb filenames for the UNKNOWN-licence models. */
export const UNKNOWN_ASSET_FILES = [
  't34.glb', 'panzer_iv.glb', 'pillbox.glb', 'rubble_pile.glb',
  'wall_brick.glb', 'car_wreck.glb', 'lamppost.glb', 'barrel_fire.glb',
  'red_star_sentinel.glb',
  'mp40.glb', 'bf109.glb', 'mosin_viewmodel.glb', 'anti_aircraft_gun.glb',
] as const

export const RELEASE_SAFE: boolean =
  (import.meta.env?.VITE_RELEASE_SAFE ?? '') === '1'

/** Filter [key, file] asset definitions for the active configuration. */
export function filterAssetDefs<T extends readonly [string, string]>(
  defs: readonly T[], releaseSafe: boolean,
): T[] {
  if (!releaseSafe) return [...defs]
  const unknown = new Set<string>(UNKNOWN_ASSET_KEYS)
  return defs.filter(([key]) => !unknown.has(key))
}
