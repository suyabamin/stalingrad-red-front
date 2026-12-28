# Phase 43 — Visual Realism Overhaul

Audit first: PBR MeshStandardMaterial + PCFSoft shadows + ACES +
per-mission grade already existed; missing were scene.environment
(envMapIntensity had no env map), height fog, weather, and a
configurable grade. Implemented incrementally on existing systems:

1. **PBR** — `pbrProfile` (paint/armor/glass/rubber/metal/concrete/
   brick/wood/wet); loaded asset materials classified by
   roughness/metalness, env response set, paint de-plasticised,
   armor de-chromed.
2. **Soft shadows** — existing PCFSoft + radius/normalBias tiers,
   contact-shadow discs retained; selective casters unchanged.
3. **HDRI/env** — procedural equirect gradient (sky/horizon/ground
   + sun) -> PMREM `scene.environment`, resolution/intensity by
   quality + night. No external HDRI, no licence risk. Disposed.
4. **Planar reflections** — documented fallback: env-mapped wet
   puddles (roughness 0.16, env up to 1.7 high). No second render
   pass; a true planar camera is not UHD-620-justified.
5. **Volumetric fog** — height-fog ground-haze layers (3/5/7 by
   quality, theme density, night boost) over linear distance fog.
   Approximation, not ray-marched volumetrics.
6. **Weather** — pooled rain LineSegments + splash Points on
   river/streets/factory/pavlov, none indoors (house) or snow
   (encirclement keeps snow), ash on final. Quality-scaled.
7. **Cinematic grade** — teal-shadow hemisphere + warm sun
   (teal-orange in lighting, zero post cost on medium), CSS grade
   high-only, Settings Cinematic/Neutral, saved + sanitized.

Evidence: tests 235/235, dev + release builds pass, release audit
0 FAIL/1 WARN, release-safe 0/0. Headless screenshot attempt was
CPU-starved/dark in sandbox — NOT claimed. UHD 620 FPS and manual
playthrough NOT MEASURED; owner PC acceptance pending (build tag
`phase43-visual-realism`).
