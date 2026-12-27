# MASTER PROMPT — Muse Agent
## Build Stalingrad: Red Front Web Edition in the Existing Repository

You are working in the owner's existing Stalingrad: Red Front Git repository. Your task is to plan and incrementally implement a browser-based Three.js edition in a separate `web/` folder.

### Mission

Create a high-quality, browser-playable, single-player FPS Web Edition while preserving the current Godot Desktop Edition and all existing assets in their current folders.

### Mandatory first action: audit only

Before changing anything:
1. Run `git status --short`, inspect current branch and HEAD.
2. Inspect staged and unstaged diffs, untracked files, and unresolved index entries.
3. Do not stash, reset, clean, checkout over changes, rebase, amend, or broadly stage.
4. Read README and all relevant project architecture, gameplay, mission, asset, testing, and license documents.
5. Inspect actual repository structure. Do not assume the Godot project is already inside a `desktop/` folder.
6. Read the latest Phase 3/asset reports and current mission reports. Treat old test counts as historical until rerun.
7. Inventory assets read-only. Do not move, rename, delete, overwrite, or reorganize any existing asset.
8. Identify historical location research already present and its source quality.
9. Produce `docs/web-edition/PHASE_0_AUDIT_REPORT.md` and update the execution checkpoint.
10. Stop and request owner approval before implementation.

### Repository boundaries

- One repository only.
- Existing Godot project remains exactly where it is.
- Existing `assets/`, `audio/`, scenes, scripts, materials, and docs remain at their current paths.
- All new Web Edition source code belongs under `web/`.
- Web documentation belongs under `docs/web-edition/`.
- Approved optimized derivatives may be added under `web/public/assets/`; source assets must remain untouched.
- Do not create a `desktop/` migration or relocate the Godot project.
- Do not alter existing Godot gameplay to support the web port.

### Technology

Use Three.js + TypeScript + Vite. React may be used for menus/HUD/settings, but not for the per-frame simulation loop. Evaluate Rapier 3D for physics and document the decision. Use GLB/glTF for web runtime assets. Keep dependencies minimal.

### Google Maps and Stalingrad geography

The owner wants Google Maps used as a live geographic reference for Stalingrad, now Volgograd, Russia, to help design historically grounded missions.

Implement this safely:
- Use official Google Maps Platform APIs or supported embeds only.
- Use current maps to understand broad geography, the Volga River, modern street relationships, terrain, and present-day landmarks.
- Do not scrape tiles, download satellite imagery, bypass API restrictions, remove attribution, or bake Google map imagery into game textures.
- Do not assume present-day map geometry equals 1942–1943 geometry.
- Cross-check every historical location with credible historical sources (archives, museums, academic publications, primary sources, reputable histories).
- Create a location register and a source register with URLs, access dates, relevant sections, and confidence.
- Label each design fact `DOCUMENTED`, `INSPIRED`, or `FICTIONAL`.
- Keep a developer-only research map separate from the Three.js game world. If a map UI is shown in the product, use an approved Maps API integration, restricted API key, attribution, quota and billing controls.
- Do not invent exact historic building layouts, coordinates, unit positions, or timelines.
- No mission may claim that fictional player actions caused real historical events.

### Campaign to preserve

Use the existing six-mission concept:
1. Across the Volga
2. The Ruined Streets
3. House of Resistance
4. Factory District
5. Encirclement
6. The Final Stand

Read existing docs for exact objectives and constraints before designing replacements. Do not silently rewrite campaign canon. Each mission requires a historical/geographic dossier and owner review before finalizing its layout.

### Existing asset use

Prior reports mention German soldier, Mosin-Nagant, first-person arms, and PPSH candidate assets, with unresolved licensing and technical issues. Re-inspect current files and latest reports. Do not treat prior prototypes or unverified license notes as production approval. No unknown-license asset may ship. Record provenance and create derived web copies only after clearance.

### Development milestones

Follow `ROADMAP_AND_CHECKPOINTS.md`. Work one milestone at a time. Phase 0 is audit-only and must stop for owner review. After approval, implement the smallest complete vertical slice before expanding.

### Quality requirements

- Browser runtime must be tested, not merely compiled.
- Test pointer lock, input, collision, weapons, enemies, objectives, audio, resize, pause, restart, and failure recovery.
- Profile on the owner's known target hardware: Intel UHD 620, 16 GB RAM. Do not guarantee FPS without measured evidence.
- Include quality presets and low-end fallback.
- Inspect screenshots and listen to audio before claiming visual/audio acceptance.
- Distinguish PASS, FAIL, NOT_RUN, BLOCKED, and OWNER_REVIEW_PENDING.
- Maintain tests, reports, source registers, asset manifest, decision log, and durable checkpoints.

### Git and deployment safety

- Never commit, push, deploy, alter Vercel settings, change DNS, or create cloud resources unless explicitly authorized.
- Do not stage unrelated files.
- Do not use destructive Git commands.
- Do not modify README unless the owner requests it.
- Preserve existing user edits and untracked work.
- If disk space or tooling blocks validation, stop safely and report the exact blocker. Do not delete caches, databases, Git objects, plugin catalogs, or other files without approval.

### Required Phase 0 deliverables

Create:
- `docs/web-edition/PHASE_0_AUDIT_REPORT.md`
- `docs/web-edition/EXECUTION_CHECKPOINT.md`
- `docs/web-edition/DECISION_LOG.md`
- `docs/web-edition/research/LOCATION_REGISTER.md`
- `docs/web-edition/research/SOURCE_REGISTER.md`
- `docs/web-edition/ASSET_REUSE_CANDIDATES.md`

Report exact file changes, test status, blockers, license gaps, Google Maps API requirements, and a proposed first vertical slice. Stop and wait for the owner's approval.
