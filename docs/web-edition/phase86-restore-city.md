# Phase 86 — Restore decorated city environment

Owner play-test (Phase 85, Mission 5 snow + Mission 1 paused): 14 FPS,
flat white/pale ground, grey/black discs, daytime light shafts, empty
environment; decorated buildings/tank/jetty city from the old screenshot
was gone. Owner: "give me back".

## Root cause found

The decorated environment was never deleted. Empirically in headless
Chromium (SwiftShader): with the Medium shadow map enabled, buildings,
ground, jetty and road did not render (only sky/fog colour, poles, props);
disabling `sun.castShadow` restored the full dense city immediately.
Phase 79 soft-shadow follow/radius + alternate-frame shadow updates on
Medium are the harmful change. The same empty look was on the owner PC.

## Fix

- Shadows are High-only (PCF, radius 3, follow player). Medium/Low:
  shadow map off — restores environment and removes a major UHD 620 cost.
  Contact grounding discs remain, much fainter.
- Dense spawn city layer all outdoor missions: 12 buildings both sides
  (inner face x=6.3), brick/plaster textures, roofs, windows, doorways,
  banners, rubble feet, colliders; tank wreck right side; crate/barrel
  stacks; sandbag lines. House interior skipped.
- Mission 5 snow: dark village buildings with snow roofs/chimneys,
  textured snow ground (not flat white), cooler/darker fog and ground.
- Daytime volumetric shafts off (night only), daytime fog banks off,
  contact/scorch discs and splash rings sharply reduced, lamp glow
  daytime faint/small, particles halved on Medium.
- CSS color-grade filter High only (Medium off, FPS); DOF/motion-blur
  overlays display:none when inactive.
- Brighter exposure/sun; adaptive downgrade thresholds tightened.
- Safe graphics kept: bevel, normal/roughness/AO maps, procedural HDRI
  env, particles, reflections, night volumetric, ADS DOF, motion blur,
  color grading (High filter / lighting grade Medium).

## Verification

- Tests 368/368. Dev build PASS, release audit 0 FAIL / 1 WARN
  (UNKNOWN-licence owner assets, unchanged).
- Release-safe build PASS, audit 0 FAIL / 0 WARN.
- Screenshots Mission 1 + Mission 5 spawn (SwiftShader canvas capture,
  not UHD 620 evidence): dense buildings both sides, jetty/sandbags/
  tram (M1); snow village, trench/sandbags, tank (M5); no daytime
  shafts/discs.
- Real UHD 620 FPS/look NOT MEASURED — owner play-test required:
  Quality Medium + Adaptive Auto, confirm tag `phase86-restore-city`.
