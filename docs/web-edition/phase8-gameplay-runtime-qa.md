# Phase 8 — Gameplay Runtime QA (Pavlov slice)

Local only. No commit/push/deploy. Phases 2–7 preserved (map-reference,
OSM, historical validation, Pavlov slice, Rapier physics, licensed assets).

## What was added

- `web/src/game/qa.ts` — pure logic now shared by `App.tsx`/`Game.ts`:
  route parsing, campaign unlock, reload/switch/ammo rules, weapon
  obstruction decision, objective readiness, jump edge-trigger,
  enemy AABB push-out, frame-time statistics.
- `web/src/game/qa.test.ts` — 19 regression tests (routing, ammo,
  obstruction, objectives, movement speeds, corner slide, lifecycle,
  frame-spike clamp, benchmark math).
- Performance harness: open `/?mission=7&bench=1` (optional
  `&benchSec=N`, default 10). Player auto-walks with a yaw sweep for N
  seconds of game time, then logs `BENCH {...}` to the console, sets
  `window.__bench`, and puts the JSON in the page title. Reports frames,
  avg/p95/p99 frame ms, avg FPS, 1% low FPS, draw calls, triangles.
  Pointer lock is not requested in bench mode.

## Bugs found by QA and fixed

1. **Pause did not pause** — Esc showed the pause panel but the game loop
   kept running (enemies could shoot the player). `App` now calls
   `setPaused(true)` and `Game` sets `paused` on pointer-lock loss.
2. **Enemies walked through walls** — enemy movement/spawn had no
   collision. Spawn, patrol and combat movement now push out of solid
   AABBs (low cover ≤0.35 m does not block).
3. **Physics leak on early dispose** — disposing before Rapier finished
   initializing left a live world. The init promise now disposes itself
   if the game was disposed meanwhile. `dispose()` is idempotent,
   exits pointer lock, clears keys, and closes the audio context
   (`GameAudio.dispose()`).
4. **`/map-reference/` trailing slash** fell through to the game.
   Route parsing normalizes trailing slashes; `?mission=abc` now goes
   to the menu instead of silently starting Mission 1.
5. **Pavlov completion claimed "Campaign complete"** — slice now shows
   its own completion text; completing the slice no longer changes
   campaign unlocks.
6. **Holding Space auto-bhopped** on landing — jump is edge-triggered.
7. **Benchmark finished in 1 frame** — first-frame clock delta (asset/
   physics load time) counted as bench time. Frame dt is clamped and
   the first sample is discarded.

## Verification (this sandbox)

- Vitest: 60/60 (41 pre-existing + 19 Phase 8). TypeScript + Vite
  production build pass.
- Headless Chromium (SwiftShader, CDP-driven real session):
  `RAPIER_READY`, `ASSETS_READY` (10/10 models), HUD objective/enemies/
  ammo live, bench completed: 28 frames over 3 s game time,
  draw calls 740, triangles 269,182. Frame ms are clamped at 100 ms in
  the harness and SwiftShader is software rendering — **these are not
  UHD 620 numbers**.
- Screenshot: `web_phase8_pavlov.png` (your_files/stalingrad-web).

## Known limits / not verified

- Real UHD 620 FPS: **NOT MEASURED — target hardware unavailable**.
- Draw calls ~740 in the Pavlov slice is high for UHD 620; instancing
  windows/props is the next optimization candidate (not done in QA).
- Pointer-lock feel, manual full-slice playthrough: manual check below.
- Enemy AI still has no pathfinding; push-out prevents wall clipping
  but enemies can get stuck behind cover.

## Manual UHD 620 checklist (owner PC)

Run: `cd "D:\Stalingrad Red Front"; git pull; cd web; npm install; npm run dev`
(after this phase is pushed — it is local only for now).

1. Open `http://localhost:5173/?mission=7&bench=1` at Quality Medium,
   wait for the tab title to change to `BENCH {...}` (~10 s), copy the
   JSON. Repeat at Low and High. Target: avg FPS ≥ 30 at Medium.
2. Play the slice: WASD/Shift/Ctrl/Space, 1/2 weapons, R reload,
   right-mouse aim. Check: no wall clipping, enemies do not walk
   through the apartment block, ammo pickups collect, objectives
   advance only after clearing enemies and reaching the marker.
3. Press Esc mid-fight: pause panel appears and enemies stop shooting.
   Resume and confirm mouse capture returns.
4. Fire at an enemy behind the fountain/sandbags: no hitmarker until
   line of sight is clear.
5. Open `http://localhost:5173/map-reference/` (trailing slash): map
   loads; Back to Game returns to the menu.
6. Report: bench JSON per quality + any lag/blur/control problem with
   a screenshot.
