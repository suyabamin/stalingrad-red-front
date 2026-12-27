# Web Edition Checkpoint — 2026-12-27
Base: remote main 124ecdd (docs/web-edition read: README, ARCHITECTURE, TECH_STACK,
ASSET_POLICY, MISSION_DESIGN, VERCEL_DEPLOYMENT, TESTING_AND_PERFORMANCE, ROADMAP).
Local worktree base was an older clone; web/ is new and additive, Godot untouched.
No commit, no push, no deploy (per owner instruction).

Implemented (IMPLEMENTED): menu/mission-select/briefing/settings/pause/complete/death/credits,
pointer-lock FPS controller (WASD/sprint/crouch/jump/gravity/AABB collision),
Mosin (bolt cadence) + PPSh (full-auto) with reload/ammo/recoil/ADS/muzzle light/tracers/impacts,
enemy AI (patrol/alert/combat strafe/shooting with LOS + cover respect/death),
6 missions x 3 objectives with markers, HUD (health/ammo/objective/enemies/FPS/hitmark/damage),
localStorage save/unlocks/settings, synthesized audio, quality presets (pixel ratio/shadows).
Tested (TESTED): vitest 3/3, `npm run build` pass (dist JS 798 kB, gzip 216 kB),
headless Chromium screenshots menu + Mission 1 + Mission 4, HUD FPS readout 60 (SwiftShader, not UHD 620).
Not verified: owner PC playthrough, real UHD 620 frame rate, pointer-lock/audio feel, full campaign completion.
Remaining: licensed GLB assets after provenance check, skeletal animation, Rapier if physics props needed,
per-mission authored layouts (current: themed procedural streets), owner review, then commit/push/deploy decision.

## Phase 2A-B Rapier Physics (2026-12-27, local only — no commit/push/deploy)
- Audit: this clone had no docs/web-edition/ (remote newer), no Rapier, custom AABB collision, speeds walk4.8/sprint7.4/crouch2.2, gravity14, jump5.2.
- Rapier: @dimforge/rapier3d-compat 0.21.0, lazy dynamic import chunk (gzip 1.65MB; main chunk gzip 216kB), RAPIER.init() awaited, gameplay updates gated on physicsReady.
- World: gravity 9.81, fixed 1/60 timestep, accumulator, 0.25s spike clamp, max 5 substeps.
- Player: dynamic rigid body, rotations locked, CCD, capsule radius0.3, stand1.8m (halfHeight0.6), crouch1.6m (halfHeight0.5), collider recreated on crouch toggle with headroom raycast refusing stand under obstruction.
- Speeds: walk3.2 sprint5.2 crouch1.8 jump4.5. Ground: downward Rapier raycast excluding player + |vy| check.
- Static colliders built from existing mission AABB colliders + ground; enemy/missions/weapons preserved (reserve kept as existing 40/175, not prompt's 20/210 — existing stats preserved).
- Weapon obstruction: Rapier castRay environment distance compared with Three.js enemy hit; wall closer = no damage.
- Test arena: TEST_ARENA in src/game/physics.ts (boundary/internal walls, doorway, low obstacle, platform, overhead obstruction).
- Tests: vitest 12/12 (9 physics: init/ground, wall, doorway, jump, crouch+ceiling, 30vs60fps, obstruction, cleanup, capsule math). tsc+vite build pass.
- Browser: headless Chromium SwiftShader, ?mission=1, console RAPIER_READY, screenshot render OK. Pointer-lock needs user gesture (expected headless error).
- Performance: NOT MEASURED — TARGET HARDWARE UNAVAILABLE (UHD 620). Physics chunk gzip 1.65MB is a load cost to optimize later (non-compat WASM needs vite-plugin-wasm; tried, breaks vitest node loading).
- Acceptance: 1 VERIFIED, 2 VERIFIED, 3 VERIFIED, 4 VERIFIED, 5 VERIFIED, 6 VERIFIED, 7 VERIFIED, 8 IMPLEMENTED — NOT RUNTIME VERIFIED (speed constant + movement tests), 9 VERIFIED, 10 VERIFIED (automated arena), 11 VERIFIED (automated), 12 VERIFIED, 13 VERIFIED, 14 VERIFIED, 15 TESTED — PARTIAL (headless, no pointer lock/manual), 16 VERIFIED.

## Visual production — real asset integration (2026-12-27, local only)
- Audit: repo license audit (docs/ASSET_LICENSE_AUDIT.md) verified CC-BY-4.0
  Sketchfab models with license.txt + Poly Haven CC0 textures/props.
  Unknown-provenance assets (Mosin, arms, recorded audio, tank/aircraft
  downloads, Vefects/Pyrolux) remain HOLD, not used.
- Integrated via GLTFLoader (async, placeholder fallback until loaded):
  Wehrmacht soldier enemy (all missions), city ruins facades, Panzer I wreck,
  crashed Hs 129, Poly Haven CC0 props (barrier/cannon/crate/barrel/ammo/
  jerrycan). Poly Haven CC0 textures (512px derivatives) on buildings,
  ground, street, rubble. Attribution added to Credits screen.
- Asset payload: models 5.7 MB + textures 836 KB in public/assets.
- Register: public/assets/ASSET_MANIFEST.md. Rapier/gameplay/Godot preserved.
- Limits: soldier static/unrigged (no skeletal animation), viewmodels still
  procedural (Mosin license unknown; PPSh CC-BY but source buffer absent in
  sparse clone), UHD 620 FPS NOT MEASURED.
