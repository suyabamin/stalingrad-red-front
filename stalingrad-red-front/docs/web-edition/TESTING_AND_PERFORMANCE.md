# Web Edition Testing and Performance Requirements

## Test layers

### Static checks
- TypeScript typecheck.
- Lint.
- Unit tests for weapon, ammo, objective, mission-state, and save logic.
- Asset manifest validation.
- Production build.

### Browser runtime
- Launch from a clean browser session.
- Loading progress and failure states.
- Pointer-lock request, denial, exit, and re-entry.
- Keyboard and mouse input.
- Window resize and tab background/foreground.
- Audio autoplay restrictions and user-gesture unlock.
- Mission start, pause, resume, restart, completion.
- WebGL context loss and recovery behaviour where feasible.

### Gameplay
- Player movement and collision.
- Weapon switching, fire cadence, reload, ammo, recoil, ADS.
- Hit detection and damage.
- Enemy perception, investigation, combat, reload, death.
- Objective ordering and encounter-cleared conditions.
- Checkpoints and restart.
- No softlocks or unreachable objectives.

### Visual/audio review
- Inspect actual screenshots/video from the browser.
- Check model scale, materials, textures, normals, lighting, animation, clipping.
- Listen to audio; do not infer audibility from file presence.
- Verify ambience balance and no unintended long reload or silent cues.

## Performance target

Primary known target hardware: Intel UHD 620, 16 GB RAM, Windows desktop. This is a target for measurement, not a guarantee.

Record:
- browser and version;
- OS and GPU;
- resolution and device pixel ratio;
- quality preset;
- scene and enemy count;
- average FPS;
- 1% low FPS where tooling permits;
- frame-time P50/P95/P99/max;
- memory use;
- draw calls and triangles;
- load time and asset transfer size;
- WebGL errors and dropped frames.

Start with a conservative 30 FPS minimum target on low preset, then measure. A 60 FPS target is aspirational until proven on the actual target hardware. Never claim performance based only on editor or build tests.

## Evidence labels

Every report must distinguish:
- `PASS`: directly executed and passed;
- `FAIL`: executed and failed;
- `NOT_RUN`: not executed;
- `BLOCKED`: unable to execute due to a stated blocker;
- `OWNER_REVIEW_PENDING`: requires owner visual/gameplay confirmation.

A screenshot is evidence of one view, not proof of full mission functionality. A successful build is not proof that the game is playable.

## Regression

Run existing Godot tests only if needed to verify no accidental changes; do not alter Godot files to make web tests pass. Web tests must run independently under `web/`.
