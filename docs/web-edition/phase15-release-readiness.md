# Phase 15 — Final Release Readiness (2026-12-28, local only)

No commit / push / deploy in this phase. Godot project untouched.

## Gate status: CONDITIONAL — NOT public/commercial ready yet

| Gate | Status | Evidence |
|---|---|---|
| Campaign M1–M6 playable structure | PASS (simulated) | `simulateCampaign()` plays M1→M6 through the real objective gate (`objectiveReady`), unlock chain 2→3→4→5→6, ending set after M6; 24 objectives, 100 enemies total |
| Save persistence | PASS | `campaign.ts` parse/sanitize/serialize, storage round-trip, legacy `srf-web-campaign-done` migration, corrupt-save fallback — unit tested |
| Automated tests | PASS | Vitest 100/100 (15 files) |
| Production build | PASS | `tsc -b && vite build`; dist 19 MB (public payload 12.3 MB) |
| Browser runtime | PASS (headless) | All 7 missions + menu + /map-reference load, RAPIER_READY + ASSETS_READY, HUD objective correct, 0 console errors, screenshots `your_files/stalingrad-web/phase15/` |
| Deployment config | PASS (config) | `vercel.json`: vite, `npm run build`, `dist`, `npm ci`, SPA rewrite (fixes /map-reference deep link 404), asset cache header. Root Directory must be `web/`. Not deployed. |
| Asset licence audit | **WARN / GATE** | `npm run audit:release`: 0 FAIL, 1 WARN — 9 owner-uploaded models licence UNKNOWN (t34, panzer_iv, pillbox, car_wreck, rubble_pile, wall_brick, lamppost, barrel_fire, red_star_sentinel). Verify/replace before commercial/public release. CC-BY (Wehrmacht/ruins/Panzer I/Hs 129) + CC0 (Poly Haven, panzergrenadier) attributed in Credits + ASSET_MANIFEST. |
| Map licence | PASS | OpenFreeMap Liberty style (free, no key), attribution © OpenStreetMap contributors © OpenFreeMap in map + Credits; local OSM AOI dataset ODbL 1.0 documented in manifest (attribution + share-alike). |
| Performance UHD 620 | **NOT MEASURED** | Bench numbers below are sandbox SwiftShader (software rendering, shared CPU) — draw calls/triangles are indicative, FPS is not. Owner PC: `/?mission=1&bench=1` (10 s auto-walk, BENCH JSON in title/console). |
| Manual playthrough | **NOT DONE** | Pointer-lock full M1–M6 playthrough, balance, audio mix still need owner PC test. |

## Bench (headless SwiftShader, 1280×720, medium, benchSec=3 + 2 s warmup)

| Mission | frames | avgMs | drawCalls | triangles |
|---|---|---|---|---|
| 1 Across the Volga | 3 | 1130 | 273 | 10,686 |
| 2 Ruined Streets | 4 | 1026 | 361 | 12,918 |
| 3 House of Resistance | 3 | 1367 | 410 | 12,938 |
| 4 Factory District | 3 | 1097 | 373 | 13,540 |
| 5 Encirclement | 5 | 840 | 313 | 18,902 |
| 6 Final Stand | 4 | 960 | 220 | 17,200 |
| 7 Pavlov slice | 4 | 1047 | 526 | 20,526 |

Frame times are sandbox-CPU-bound (~1 fps software rendering) and must not
be quoted as game FPS. Draw calls 220–526 are the useful signal: Pavlov
slice heaviest, Mission 6 lightest. Triangles are view-dependent
(frustum-culled at bench end).

## Bugs found & fixed in this phase
1. Bench harness recorded `frames: 0` on slow hardware (gate
   `frames>0 || dt<50ms` never opened; capped dt also hid real frame
   time). Now: 2 s warmup, then real frame ms recorded.
2. HUD FPS used capped dt (inflated, showed 22 FPS at ~1 real fps).
   Now computed from raw frame time.
3. Vercel: no SPA rewrite → direct `/map-reference` would 404 in
   production. Rewrite + asset cache header added.
4. Save: unlocked/settings read unsanitized, campaign-done in a separate
   key read during render, stale `unlocked` closure in onComplete,
   New Campaign kept previous mission id. All routed through tested
   `campaign.ts` helpers + save ref; New Campaign starts Mission 1.
5. Credits missing map (OSM/OpenFreeMap) and owner-uploaded asset
   licence lines. Added.
6. Asset manifest listed 6 CC0 props without filenames — audit could
   not verify them. Register now names every shipped `.glb`;
   `scripts/audit-release.mjs` (`npm run audit:release`) enforces it.

## Remaining before public release
1. Resolve 9 UNKNOWN-licence models (verify source or replace).
2. Owner PC: full playthrough + `?bench=1` numbers on UHD 620
   (Low/Medium), report BENCH JSON.
3. Push (owner word) then Vercel import with Root Directory `web/`,
   verify live /map-reference deep link + asset loading.
4. Optional: rigged soldier animation, licensed weapon viewmodels,
   KTX2 textures (physics chunk gzip 1.65 MB is the biggest load cost).
