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
