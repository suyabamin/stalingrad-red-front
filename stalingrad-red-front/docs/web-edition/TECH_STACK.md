# Web Edition Technology Stack

## Approved baseline

| Area | Technology | Responsibility |
|---|---|---|
| 3D | Three.js | Scene graph, rendering, camera, materials |
| Language | TypeScript | Game and application logic |
| Build | Vite | Development server and production bundle |
| UI | React | Menus, briefing, settings, HUD |
| Physics | Rapier 3D | Character collision and physical interactions |
| Models | glTF / GLB | Runtime model delivery |
| Animation | Three.js AnimationMixer | Skeletal animation playback |
| Audio | Web Audio API / Three.js Audio | Spatial and non-spatial sound |
| Tests | Vitest + Playwright (or justified alternatives) | Unit and browser tests |
| Hosting | Vercel | Static web delivery |

Muse must verify current stable versions and compatibility at implementation time. Do not blindly install the newest major version if it breaks the selected stack.

## Architectural constraints

- Use one Three.js renderer and one controlled game loop per active game session.
- React is for UI, not the high-frequency simulation loop.
- Use typed event contracts between UI and game runtime.
- Avoid adding Redux/Zustand or another state library unless there is a concrete need.
- Avoid adding a backend for an initially single-player campaign.
- Keep dependencies minimal and explain each additional dependency.

## Rendering

Use WebGL through Three.js. This is real-time browser rendering, not offline pre-rendering. Do not promise identical visuals across browsers or GPUs.

Start with conservative settings:
- renderer antialiasing configurable;
- capped pixel ratio;
- shadow quality presets;
- fog and post-processing quality controls;
- texture and geometry LOD;
- fallback for unsupported WebGL or low memory.

## Physics

Rapier is the preferred candidate, but validate:
- browser/WASM loading;
- character controller suitability;
- collision filtering;
- deterministic-enough mission behaviour;
- performance on target hardware.

Use raycasts for hitscan weapon logic where appropriate. Do not implement projectile physics for every weapon unless design requires it.

## Asset formats

Prefer GLB/glTF for browser runtime. Conversion must preserve:
- scale and orientation;
- material appearance;
- UVs and texture references;
- skeleton and animation clips;
- weapon attachment transforms;
- collision proxy information where relevant.

A successful import is not proof that a model is visually correct or licensed for use.

## Browser support

Define and test a support matrix before release. At minimum test current Chromium-based desktop browser and a second supported browser. Mobile support is not assumed for a keyboard/mouse FPS.
