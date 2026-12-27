# Phase 34 — Campaign Integration, Polish & Performance Acceptance Prep

Baseline: `c9c313c` (Phase 33). Web Edition only; Godot untouched.

## What changed
- **Bench acceptance metadata**: `?bench=1` JSON now records mission,
  quality, night, loadMs (construct → physics ready), heapMB and the
  WebGL renderer string alongside draw calls / triangles / frame
  percentiles / merge validation, plus an `acceptanceReady` gate
  (real frames captured + merge lost no geometry + draw calls > 0).
  A bench number without its conditions is not comparable — now the
  owner-PC run (`?mission=1&bench=1`, `3`, `7`, night variants)
  self-describes, including whether it really ran on UHD 620.
- **Health-state contract**: `healthState(hp)` —
  healthy ≥35 / low <35 / critical <15 / dead ≤0 — behind the
  Phase 33 vignette; healing or respawn returns to healthy and the
  vignette clears (CSS opacity transition smooths heal/respawn).
- **Campaign acceptance audit**: `campaignAcceptanceAudit()` pins the
  whole campaign as one integration contract — mission order 1–6,
  objectives/enemies per mission, unlock chain, ending reached —
  so a data edit breaking progression fails tests, not the owner.

## Evidence
- Tests 188/188 (4 new phase34), default build + audit 0 FAIL/1 WARN,
  release-safe build + audit 0 FAIL/0 WARN.
- Screenshots: `workspace/your_files/stalingrad-web/phase34/`
  (SwiftShader software rendering).

## Honest limits
- UHD 620 FPS/frame-time: **NOT MEASURED** — bench JSON now captures
  renderer + conditions so the owner-PC run is decisive.
- Manual full-campaign playthrough: NOT MEASURED (owner asleep).
- Next: owner acceptance — pull, play M1–M6 day/night, bench JSON.
