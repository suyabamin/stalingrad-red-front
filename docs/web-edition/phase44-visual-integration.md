# Phase 44 — Visual Integration Validation + UHD Optimization

Audit of all seven Phase43 systems together (PBR, soft shadows,
procedural PMREM env, env-fallback puddle reflections, height fog,
mission weather, cinematic grade). Findings fixed:

- Medium (owner UHD 620 tier, 32 FPS measured Phase41) was paying
  high-tier costs: shadow map 1536->1024, pixel-ratio cap
  1.25->1.15, height-fog layers 5->3 (transparent overdraw),
  rain scale 0.55->0.4. Low fog 3->2, rain 0.22->0.15. High
  unchanged. Same look, less fill cost. `visualBudget()` pins the
  whole stack per tier in tests; shadow size now consistent
  between qualityProfile and shadowMapSize.
- Puddle material ignored reflectionProfile (hardcoded env 1.4);
  now wired to the tier profile + PBR wet roughness.
- Weather profile was re-allocated every frame in updateWeather;
  cached. Fog drift used performance.now() per layer; now one
  accumulated clock. Shadow camera far 220 -> extent*2.4 (tighter
  depth precision, less acne).
- Long-session cleanup re-audited: env render target, fog/rain/
  splash geometry+materials (scene traverse), particles/tracers
  capped + disposed, listeners removed in dispose().

Evidence: tests 240/240 (phase44 5 new), dev + release builds
pass, release audit 0 FAIL/1 WARN, release-safe 0/0. Headless
screenshot not claimed (no Chromium in sandbox PATH; SwiftShader
is not UHD evidence). Owner PC: pull, Medium, build tag
`phase44-visual-integration`; FPS vs the 32 FPS Phase41 baseline
is the real acceptance number. Manual playthrough NOT MEASURED.
