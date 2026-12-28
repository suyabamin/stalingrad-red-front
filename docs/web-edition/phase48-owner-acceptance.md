# Phase 48 — Owner Acceptance Gate, Hardware Benchmark, RC Readiness

RC readiness is now decided from evidence (`web/src/game/acceptance.ts`),
not claims. No new graphics/gameplay system; no defect was evidenced
this phase, so none was invented or "fixed".

## Acceptance gates (honest statuses)
- G1–G5 AUTOMATED TESTED: campaign structure, weapons/squad/AI/
  checkpoints, visual-stack consistency, adaptive quality, release-safe
  build excluding UNKNOWN-license models.
- G6 HARDWARE: **NOT MEASURED** — Intel UHD 620 bench pending owner.
- G7 MANUAL: **NOT MEASURED** — M1–M6 playthrough pending owner.
- Verdict today: **CONDITIONALLY READY FOR OWNER ACCEPTANCE**.

## Gate machinery (pure, tested)
- `parseBenchJson()` parses pasted BENCH JSON; `REQUIRED_BENCH` =
  M1/M3/M7 Medium + M1 Low.
- `evaluateOwnerEvidence(benches, manual)`: SwiftShader/software
  renderer, short (<60 frames) or unreliable benches are **rejected**,
  never upgraded; missing items listed exactly; hardware worst avg
  <30 fps → NOT READY (optimize); full evidence → READY FOR RELEASE
  REVIEW. B1/B2 blockers clear only on real evidence.
- `triageDefect()`: crash/blocks-progress = critical, <20 fps high,
  <30 fps medium, visual-only low.

## Evidence
- Tests 266/266 (phase48: 7 new). Dev + release builds pass.
- Release audit 0 FAIL/1 WARN (UNKNOWN models in default build),
  release-safe 0 FAIL/0 WARN.
- Owner procedure: `owner-acceptance-bangla.md` in this folder.
  Menu build tag must read `phase48-owner-acceptance`.
