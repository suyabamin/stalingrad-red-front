# Stalingrad: Red Front — Web Edition

## Purpose

This document set governs the browser-based Three.js edition of **Stalingrad: Red Front**. The Web Edition must be developed inside the existing Git repository, in a dedicated `web/` directory, while preserving the current Godot project and its existing asset folders in their current locations.

## Non-negotiable repository rule

- Keep the existing Godot project at its current repository location.
- Keep all existing assets in their current folders. Do not move, rename, delete, reorganize, or bulk-copy them.
- Create the Web Edition only under `web/`.
- The Web Edition may read/reuse approved existing assets, but must create web-specific optimized derivatives under `web/public/assets/` only when needed and after provenance/license checks.
- Never change existing Godot scenes, scripts, project settings, assets, or gameplay as part of Web Edition work unless the owner separately authorizes a specific change.
- Do not create a second Git repository.

## Product goal

Create a standalone, browser-playable, single-player first-person shooter campaign using Three.js and TypeScript. It should preserve the established Stalingrad: Red Front identity, six-mission campaign concept, weapon designs, enemy roles, mission objectives, atmosphere, and documented design intent while implementing the runtime independently for the browser.

The Web Edition is not a direct execution of Godot scenes or GDScript. Godot gameplay systems must be reimplemented in TypeScript. Compatible models, textures, audio, and design documents may be reused after validation.

## Historical setting

The historical city of Stalingrad is now Volgograd, Russia. Use current geographic information to understand the city's broad geography and use credible historical sources to validate period names, landmarks, industrial areas, river relationships, and the broad historical context. Do not treat present-day map appearance as a reconstruction of 1942–1943.

All campaign events and characters created for the game must be labelled as:
- `DOCUMENTED`: supported by reliable historical sources;
- `INSPIRED`: fictionalized but grounded in documented context;
- `FICTIONAL`: invented gameplay content.

Do not present fictional mission events, dialogue, units, or characters as documented history.

## Current campaign concept

1. Across the Volga
2. The Ruined Streets
3. House of Resistance
4. Factory District
5. Encirclement
6. The Final Stand

These are design anchors, not permission to invent exact historical locations or claim exact historical chronology. Each mission requires a source-backed location/context dossier before production.

## Primary technical direction

- Three.js for browser 3D rendering.
- TypeScript for game logic.
- Vite for development and production builds.
- React for menus, settings, briefing, and HUD only where useful; keep the real-time game loop independent from React rendering.
- Rapier 3D for physics/collision where justified.
- GLB/glTF for web-ready 3D assets.
- Web Audio API / Three.js Audio for spatial audio.
- Vercel for static web deployment.

## Documentation index

- `ARCHITECTURE.md` — repository boundaries and web architecture.
- `TECH_STACK.md` — technology choices and implementation constraints.
- `ASSET_POLICY.md` — asset reuse, conversion, licensing, and storage.
- `GOOGLE_MAPS_AND_HISTORICAL_RESEARCH.md` — map research workflow, API use, historical validation.
- `MISSION_DESIGN.md` — six-mission design and historical-fidelity rules.
- `VERCEL_DEPLOYMENT.md` — monorepo deployment configuration.
- `TESTING_AND_PERFORMANCE.md` — QA gates and performance targets.
- `ROADMAP_AND_CHECKPOINTS.md` — milestones and resumability.
- `MUSE_MASTER_PROMPT.md` — execution prompt for Muse.

## Definition of done

The Web Edition is not complete merely because TypeScript compiles or Vercel builds. A milestone is complete only when its acceptance criteria, browser runtime checks, evidence, known limitations, and owner review status are documented.
