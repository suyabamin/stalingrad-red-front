# Phase 13 — Mission 05 Encirclement + map status + env quality audit

Local only. No commit/push/deploy. Missions 1–4, Pavlov slice (7),
mission 6 placeholder, /map-reference and Godot project preserved.

## Mission
- Snow steppe (4) → main trench line (4) → dugout strongpoint (5) →
  village rally point (5). Deterministic spawns, 4 pickups, completion
  unlocks Mission 6, Replay/Retry/Restart via existing campaign system.
- Environment (original procedural + CC0 textures + owner-uploaded
  models placed by existing outdoor-mission loader): snow field with
  churned track, three trench parapet lines with assault gaps, barbed
  wire rows, anti-tank ditch with hedgehogs, log dugouts, ruined izba
  village, signal mast, dead trees, haystacks, crater rims, distant
  steppe hills, smoke, burning barrels, quality-scaled instanced
  rubble/grass tufts and falling snow particles (animated, wrap).
- Evidence: DOCUMENTED Operation Uranus context; INSPIRED layout (not
  a documented sector); FICTIONAL objectives/spawns/pickups.
- Uploaded assets: same register as Mission 04 (T-34, Panzer IV,
  pillbox, car wreck, rubble, brick wall, lampposts, barrel fire,
  Red Star Sentinel guard, Panzergrenadier enemy variant).
  LICENCE WARNING unchanged: UNKNOWN except panzergrenadier CC0 —
  verify/replace before commercial release (ASSET_MANIFEST.md).

## Map marker status
`MISSION_MAP_METADATA` now carries `status` (playable/slice) and
`pointKind` (verified-site/reference/approximate) for M1–M5 + slice.
M5 marker added at approximate NW-flank point [44.4200, 48.8000],
explicitly NOT a verified site. /map-reference popup + list show
status/pointKind; Play links unchanged.

## Environment quality audit improvements (all missions)
- ACES filmic tone mapping, exposure 1.08 (less washed sky/fog,
  highlight rolloff on fire/muzzle).
- Texture anisotropy raised 4 → min(8, GPU max) for grazing-angle
  ground/street sharpness.
- Mission 05 audit fixes from screenshot review: snow overlay was
  dark brown (burned-ground texture × tint) → pale snow material;
  generic dark street slab removed on steppe; track narrowed and
  lightened; grass tufts shrunk/darkened.

## Bench FPS percentiles
`FrameStats.summary()` now also reports p50Ms and per-frame FPS
percentiles medianFps / p5Fps / p1Fps (ascending FPS; p5/p1 = slow
tail), alongside avgMs/p95Ms/p99Ms/avgFps/onePercentLowFps.
Unit-tested. Headless bench run this phase did NOT capture numbers
(CDP evaluate timed out under SwiftShader load) — no numbers claimed.
**UHD 620 FPS NOT MEASURED.** Owner: `/?mission=5&bench=1` on PC.

## Tests
- Vitest 90/90 (7 new mission05 tests; mission04 map list updated
  to [1,2,3,4,5,7]). TypeScript + production build pass.
- Headless Chromium screenshot web_mission05_encirclement.png
  (snow steppe, trench, HUD objective/enemies, snowfall).
- Manual pointer-lock playthrough on owner PC still pending.
