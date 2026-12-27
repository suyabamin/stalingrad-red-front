# Phase 24 — Visual quality refinement

Before/after screenshots (bench view, SwiftShader): 
`~/workspace/your_files/stalingrad-web/phase24/before|after/mission1..6.png`

- Lighting/sky: per-mission looks brightened (sky top/horizon, hemisphere,
  exposure 1.12–1.19), fog pushed farther and per-mission fog overrides
  now follow the mission look instead of darker hard-coded values.
- Materials: shared original procedural grunge texture multiplied into
  plain materials (cached, one 256px canvas, no download), stronger
  normal scale + env intensity on Poly Haven CC0 textures, blue-grey
  reflective window glass instead of pure black, darker ground/road
  tints with larger texture features.
- Clouds emissive-white instead of dark grey blobs; barrage balloons
  smaller/farther/higher.
- Battlefield detail: instanced scorch/contact-shadow discs
  (22/46/70 by quality, one draw call) grounding props.
- Weapon presentation: stronger warm fill + cool rim point light on the
  viewmodel, subtle idle breathing (off in ADS).
- Performance-aware: medium shadow frustum tightened to 72% so the same
  shadow map is sharper near the player; material cache reduces
  duplicate materials; all additions instanced/shared. No new assets,
  no licence change.
- Tests 147/147 (4 new phase24); default build audit 0 FAIL/1 WARN;
  release-safe build audit 0 FAIL/0 WARN.
- Manual PC playthrough + UHD 620 FPS still NOT MEASURED. Bench-view
  screenshots are SwiftShader software rendering, not UHD 620.
