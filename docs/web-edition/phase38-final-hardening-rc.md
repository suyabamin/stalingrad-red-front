# Phase 38 — Final Release Hardening, Campaign Regression Closure & RC Validation

Baseline `0041616` (Phase 37). RC version `phase38-rc2`.
Verdict: **CONDITIONALLY READY FOR OWNER ACCEPTANCE** — no critical/high
engineering blockers open; UHD 620 hardware measurement and the full
manual M1–M6 playthrough remain owner-dependent and NOT MEASURED.
Automated tests passing is not owner acceptance.

## Hardening fixes (real defects found in audit)

- **Stuck input on alt-tab (B4, fixed):** window `blur` now clears held
  keys, mouse fire and ADS (`inputResetOnBlur` in `rc.ts`, wired in
  `Game.ts`). Previously a key/button released outside the window stuck.
- **WebGL context loss (B5, fixed):** `webglcontextlost` pauses the game
  with a HUD notice instead of running blind; `webglcontextrestored`
  resets the clock (no huge dt jump) and prompts click-to-continue.
- **Silent physics failure (B6, fixed):** Rapier init failure now shows
  a HUD notice ("Physics failed to load… please reload") instead of only
  a console error.
- **Listener cleanup:** `mousedown` listener now removed in `dispose()`
  alongside blur/context handlers (repeated mission transitions).

## Blocker inventory (`RELEASE_BLOCKERS` in `web/src/game/rc.ts`)

| ID | Severity | Status | Item |
|----|----------|--------|------|
| B1 | owner | pending-owner | Intel UHD 620 FPS/frame-time not measured (SwiftShader ≠ evidence) |
| B2 | owner | pending-owner | Full manual M1–M6 campaign playthrough not done |
| B3 | medium | open | UNKNOWN-license uploaded models excluded from release-safe build, not cleared for distribution |
| B4–B6 | low | fixed | Blur input reset, context-loss pause, physics-failure notice |

`rcVerdict()` derives the verdict from this list; it can never report
release approval while owner items are pending.

## Verification

- Tests **210/210** (5 new phase38), TypeScript clean via builds.
- Default build + audit **0 FAIL / 1 WARN** (UNKNOWN-license models in
  owner build, by owner instruction).
- Release-safe build (`npm run build:release`) + audit **0 FAIL / 0 WARN**;
  UNKNOWN-license assets (incl. Mosin viewmodel, AA gun, recorded audio)
  excluded with procedural/synth replacements.
- Screenshots (SwiftShader, spawn view): `phase38/factory_day.png`,
  `phase38/factory_night.png`. HUD FPS in sandbox is not real.
- Bench JSON now reports `rc: "phase38-rc2"` with renderer class and
  hardware-evidence verdict from Phase 37.

## Owner acceptance (morning checklist)

```powershell
cd "D:\Stalingrad Red Front"; git pull; cd web; npm install; npm run dev
```

Then `http://localhost:5173` — play M1–M6, check ending/replay, night
toggle readability, weapons 1–5, E interact/AA, F squad, G regroup.
Bench at Medium: `?mission=1&bench=1`, `?mission=3&bench=1`,
`?mission=7&bench=1`, plus Mission 1 Low — paste the BENCH JSON
(renderer must name UHD 620 for hardware evidence).

Controls: WASD/mouse, left fire, right aim, 1 Mosin 2 PPSh 3 MP40
4 TT-33 5 C96, R reload, Shift sprint, Ctrl crouch, Space jump,
E interact/AA, F squad hold/follow, G regroup, Esc pause.

## Status labels

IMPLEMENTED / AUTOMATED TESTED / BROWSER TESTED (SwiftShader) /
MANUAL GAMEPLAY TESTED: NOT MEASURED / HARDWARE TESTED: NOT MEASURED.
No Vercel deploy (not authorized); public deploy must use release-safe
build only. Godot project untouched.
