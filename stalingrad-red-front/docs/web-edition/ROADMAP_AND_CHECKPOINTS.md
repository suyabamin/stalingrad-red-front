# Web Edition Roadmap and Durable Checkpoints

## Phase 0 — Read-only repository audit
- Inspect Git status, branch, HEAD, staged and unstaged diffs, untracked files.
- Read project docs, current mission reports, asset reports, and license audit.
- Map current folder structure and identify actual Godot root.
- Inventory assets without moving or modifying them.
- Identify available Godot version and existing test commands.
- Produce audit report and proposed implementation plan.
- Stop for owner review.

Acceptance: no project source/assets changed; all existing work preserved; blockers and license uncertainties listed.

## Phase 1 — Web foundation
- Create `web/` app shell.
- Configure Three.js, TypeScript, Vite, React UI shell, tests.
- Add loading screen, main menu, settings shell.
- Create renderer lifecycle and a simple greybox scene.
- Validate browser input and pointer lock.
- No full campaign implementation yet.

Acceptance: browser runtime works, no Godot modifications, production build succeeds, owner can inspect preview locally.

## Phase 2 — Asset pipeline and visual prototype
- Validate approved existing assets.
- Convert only required assets to GLB/glTF and web texture formats.
- Add manifest and reproducible conversion scripts.
- Build one isolated visual prototype scene.
- Profile loading, memory, draw calls, and frame time.

Acceptance: asset provenance clear, visuals reviewed, source assets unchanged.

## Phase 3 — FPS foundation
- Player controller, camera, collision, input.
- Health and damage.
- One test weapon with firing, reload, ammo, recoil and hit detection.
- Test range and diagnostics.

Acceptance: playable browser test range with repeatable tests.

## Phase 4 — Mission 01 vertical slice
- Research dossier and location approval.
- Volga-inspired level blockout using source-backed geography.
- Mission objectives and encounter integration.
- Enemy AI foundation.
- Audio/visual atmosphere.
- Browser performance profiling.

Acceptance: complete Mission 01 playable from briefing to completion and restart; owner review required.

## Phase 5 — Campaign systems and remaining missions
- Data-driven mission framework.
- Implement Missions 02–06 one by one.
- Each mission gets research dossier, test plan, performance report, owner review.

Acceptance: all six missions independently playable and regression-tested.

## Phase 6 — Optimization and deployment readiness
- Low/medium/high graphics presets.
- Asset compression and streaming.
- Browser compatibility.
- Vercel preview deployment.
- Final security and API-key review.

Acceptance: owner-approved preview, no unresolved critical blockers.

## Phase 7 — Production deployment
Only after explicit owner authorization:
- configure production project;
- deploy;
- verify live URL;
- record deployment ID, commit SHA, environment, and smoke-test evidence.

## Checkpoint requirements

At the end of each work session update:
- `docs/web-edition/EXECUTION_CHECKPOINT.md`
- `docs/web-edition/DECISION_LOG.md`
- relevant phase report.

Checkpoint must state:
- date/time and agent/model;
- branch and HEAD;
- modified/created files;
- tests actually run and results;
- tests not run and why;
- current blockers;
- license/API risks;
- exact next safe action;
- whether owner approval is required.

Do not restart from assumptions after context loss. Read the latest checkpoint and verify Git state first.
