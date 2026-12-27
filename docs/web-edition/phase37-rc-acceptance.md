# Phase 37 — Release Candidate & Owner Acceptance

RC version stamp: `phase37-rc1` (in every BENCH JSON as `rc`).

## Evidence rules (enforced in code, `web/src/game/rc.ts`)
- Bench JSON classifies its own renderer: SwiftShader/llvmpipe = `software`,
  Intel UHD/NVIDIA/Radeon = `hardware`. Software benches report
  `hardwareEvidence:false` — they can never be presented as UHD 620 results.
- Hardware verdict needs >=60 frames + acceptance gate; >=30 fps avg = PASS,
  below = measured-but-lower-quality advice.
- `ResourceStability` flags geometry/texture/program growth >25% across
  repeated mission transitions (leak signal).

## Owner acceptance (PC, morning)
```
cd "D:\Stalingrad Red Front"; git pull; cd web; npm install; npm run dev
```
http://localhost:5173 — play Missions 1-6 (all unlocked), check: objectives,
checkpoint respawn, weapons 1-5, E interact/AA, F squad, G regroup, night
toggle (Settings), Mission 6 ending. Bench (paste JSON back):
`?mission=1&bench=1`, `?mission=3&bench=1`, `?mission=7&bench=1` at Medium,
Mission 1 at Low. Renderer field must name UHD Graphics 620.

## Status
IMPLEMENTED / AUTOMATED TESTED / BROWSER TESTED (screenshots).
MANUAL GAMEPLAY + HARDWARE (UHD 620): NOT MEASURED — owner PC pending.
Release-safe build excludes UNKNOWN-licence models; no Vercel deploy yet.
