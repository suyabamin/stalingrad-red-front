# Phase 16 — Release Blocker Closure (2026-12-28, local only)

No commit / push / deploy in this phase. Godot project untouched.
Closes the Phase 15 gates that can be closed without the owner's PC:
licence gate (via release-safe build) and draw-call heaviness.
Owner-PC playthrough + UHD 620 bench remain open (checklist below).

## 1. Release-safe build config — licence gate CLOSED for that config

Two build configurations now exist:

| | Default `npm run build` | Release-safe `npm run build:release` |
|---|---|---|
| Owner-uploaded UNKNOWN-licence models (9) | Integrated (owner instruction) | **Excluded** |
| Runtime loading | All 20 models | 11 models (CC-BY + CC0 only) |
| dist/ contents | 20 .glb, ~19 MB | 11 .glb, ~17 MB |
| Landmarks at those spots | Uploaded models | Original procedural replacements, same positions/footprints/colliders |
| Credits text | licence UNKNOWN warning | "Release-safe build" note |
| Audit | `npm run audit:release` → 0 FAIL, 1 WARN (gate) | `npm run audit:release-safe` → **0 FAIL, 0 WARN** |

Mechanism: Vite mode `release` + `.env.release` (`VITE_RELEASE_SAFE=1`)
→ `src/game/release.ts` filters the asset definitions before loading and
`Game.placeProceduralReplacements()` builds original stand-ins (tank
wrecks, pillbox, car wreck, rubble piles, brick wall, lampposts, burning
barrel, Soviet guard) at the exact model positions; the Vite plugin in
`vite.config.ts` deletes the 9 UNKNOWN .glb files from `dist/` after
bundling (they live in `public/`, copied verbatim). Panzergrenadier
(CC0) and all CC-BY/CC0 assets ship in both configs. Unit tests
(`release.test.ts`) pin the excluded list to the Phase 12 asset
register so a future UNKNOWN upload cannot silently slip through.

Verified in headless Chromium (release dist): Mission 1 + Pavlov load,
`ASSETS_READY` lists only the 11 licensed keys, 0 console errors,
screenshots `your_files/stalingrad-web/phase16/phase16_release_*.png`.

For a public/commercial release use the release-safe build
(Vercel Build Command `npm run build:release`, Root Directory `web/`).
The default build remains the owner's personal build with uploaded
assets, licence warning intact.

## 2. Draw-call optimization — M3 and Pavlov

Static `box()` geometry (windows, lintels, sills, partitions, skyline,
sandbags…) is merged after world build by material signature and 32 m
z-band (bands keep frustum culling useful); placed GLB models and
soldier clones are merged per material. Colliders and raycast solids
are preserved (merged mesh replaces the individual boxes). No visual
change intended; screenshots compared.

Bench (same method as Phase 15: headless SwiftShader, 1280×720,
medium, benchSec=3 + 2 s warmup; draw calls are the signal, FPS is not):

| Mission | Draw calls before | after | Triangles before → after |
|---|---|---|---|
| 3 House of Resistance | 416 | **187** (−55%) | 13,010 → 14,042 |
| 7 Pavlov slice | 507 | **189** (−63%) | 19,498 → 20,404 |
| 1 Across the Volga (release-safe) | 273 (Phase 15) | **122** | 10,686 → 12,174 |

Triangles rise slightly because merged z-bands cull less finely than
individual boxes; draw calls — the CPU-side cost that matters on
UHD 620 — drop by more than half. Other missions use the same merge
path and benefit equally (not re-benched this phase).

## 3. SwiftShader ~1 fps investigation

Finding: the sandbox frame time (~1.0–1.9 s/frame) is **software
rasterization bound, not draw-call or triangle bound**, and says
nothing about UHD 620.

- Renderer string: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device
  (Subzero)), SwiftShader driver)` — no GPU in the sandbox; shared
  ~1.5 CPU cores render every pixel.
- Medium quality = pixelRatio 1.25 → 1600×900 = 1.44 Mpx/frame of
  MeshStandardMaterial + ACES tonemapping + 1024² shadow map pass,
  all on CPU.
- Experiment (Pavlov, same bench): Medium 187 calls / ~1262 ms avg vs
  Low (pixelRatio 1.0, shadows off, less detail) 103 calls / ~1144 ms
  avg. Halving draw calls and removing shadows barely moves frame
  time → fill-rate/CPU bound. Draw-call merge (§2) likewise did not
  change SwiftShader frame time, as expected.
- Bench samples are tiny (2–5 frames in 3 s) so avg/p95 are noisy;
  only draw calls/triangles are quoted as evidence.
- Bug found while investigating: HUD FPS was stuck at the initial
  "60" — the Phase 15 fix line had its `if` inside a `//` comment.
  Fixed; HUD now shows real FPS (screenshot shows 1 FPS in sandbox).

Conclusion: keep using draw calls/triangles as the sandbox signal;
real FPS must come from the owner's UHD 620 (`?bench=1`, checklist).

## 4. Manual playtest checklist

`docs/web-edition/manual-playtest-checklist.md` — owner PC steps:
pull/run, controls key-by-key, per-mission checks, bench JSON capture
(Low + Medium), what to report back. Bangla + English.

## 5. Test / build evidence (both configs)

- Vitest **103/103** (16 files; +3 release-config tests)
- `npm run build` PASS; `npm run audit:release` 0 FAIL, 1 WARN (gate,
  default config only)
- `npm run build:release` PASS (9 exclusions logged);
  `npm run audit:release-safe` **0 FAIL, 0 WARN**
- Headless Chromium: default M3/Pavlov + release-safe M1/Pavlov,
  RAPIER_READY + ASSETS_READY, 0 console errors

## Remaining before public release (owner decisions/hardware)

1. Owner PC: manual playthrough + UHD 620 bench JSON (checklist).
2. Push (owner word), then Vercel import Root Directory `web/`,
   Build Command `npm run build:release` for the public build;
   verify live /map-reference deep link + asset loading.
3. Optional later: rigged soldier animation, licensed weapon
   viewmodels, KTX2 textures, physics chunk (gzip 1.65 MB) load cost.
