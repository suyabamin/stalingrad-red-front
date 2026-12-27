# Web Edition Architecture

## 1. Repository layout

The current repository layout must be discovered, not assumed. Preserve every existing path. The target is additive:

```text
stalingrad-red-front/
├── [EXISTING GODOT PROJECT FILES — KEEP IN PLACE]
├── [EXISTING SCENES / SCRIPTS / ASSETS / AUDIO / DOCS — KEEP IN PLACE]
├── web/
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── public/
│   │   └── assets/
│   │       ├── models/
│   │       ├── textures/
│   │       ├── animations/
│   │       ├── audio/
│   │       └── fonts/
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── app/
│       ├── game/
│       │   ├── core/
│       │   ├── renderer/
│       │   ├── input/
│       │   ├── player/
│       │   ├── weapons/
│       │   ├── enemies/
│       │   ├── missions/
│       │   │   ├── shared/
│       │   │   ├── mission-01/
│       │   │   ├── mission-02/
│       │   │   ├── mission-03/
│       │   │   ├── mission-04/
│       │   │   ├── mission-05/
│       │   │   └── mission-06/
│       │   ├── physics/
│       │   ├── animation/
│       │   ├── audio/
│       │   ├── environment/
│       │   ├── interaction/
│       │   ├── save/
│       │   └── performance/
│       ├── ui/
│       │   ├── menus/
│       │   ├── hud/
│       │   ├── briefing/
│       │   ├── pause/
│       │   ├── settings/
│       │   └── results/
│       ├── data/
│       ├── types/
│       ├── utils/
│       └── styles/
├── docs/
│   └── web-edition/
└── [EXISTING ROOT CONFIGURATION AND GIT HISTORY]
```

Do not move the Godot project into `desktop/` as a convenience refactor. The existing root layout is the canonical desktop project until the owner explicitly approves a separately planned migration.

## 2. Runtime boundaries

### Web application shell
Owns:
- Main menu and campaign selection.
- Briefing, pause, settings, HUD, mission results.
- Browser lifecycle, loading states, error boundaries.
- Input focus and pointer-lock permission UX.

### Game runtime
Owns:
- Three.js renderer, scene, camera, render loop.
- Player controller and camera look.
- Weapons, firing, reload, recoil, hit detection.
- Enemy state machines and combat behaviours.
- Mission objectives, encounter state, progression.
- Physics, collision, raycasts, interaction.
- Audio, animation, particles, environment.
- Save data and performance instrumentation.

React must not own per-frame simulation state. Use an explicit game runtime with controlled bridges/events between React UI and the game.

## 3. Suggested module contracts

- `Game`: lifecycle (`initialize`, `start`, `pause`, `resume`, `dispose`).
- `GameLoop`: fixed/update step where appropriate, render step, delta clamping.
- `InputManager`: keyboard, mouse, pointer lock, focus loss, remapping.
- `PlayerController`: movement, gravity, collision, crouch/sprint if approved.
- `WeaponBase`: common weapon contract; weapon-specific cadence, reload, ammo, recoil.
- `EnemyBase`: health, perception, state, animation, damage response.
- `MissionManager`: load mission definition, track objectives, emit progress events.
- `PhysicsWorld`: Rapier lifecycle and collision groups.
- `AudioManager`: buses, spatial audio, pause/mute, asset lifecycle.
- `AssetManager`: loading, progress, caching, disposal and failure handling.

Prefer typed interfaces and data-driven definitions over giant manager classes.

## 4. Asset path strategy

Existing assets remain in their current folders. Do not assume Vercel will package arbitrary repository-root files into the final static output.

For each approved web asset:
1. Record original repository path and provenance.
2. Check license/permission and suitability.
3. Convert/optimize a derived copy if needed.
4. Place only the approved derived web copy in `web/public/assets/`.
5. Record source path, output path, conversion settings, hashes, and license in the asset manifest.
6. Never overwrite the original.

A build-time asset preparation script may read approved source assets outside `web/` only if Vercel's configured Root Directory build setting includes files outside that directory. Verify this setting in the actual Vercel project. If uncertain, prefer explicitly committed derived copies under `web/public/assets/`.

## 5. Coordinate systems

Define one documented world-coordinate convention. Convert geographic coordinates into a local mission coordinate frame through a recorded transformation. Do not mix latitude/longitude directly with Three.js world units.

Store:
- source latitude/longitude;
- local origin;
- projection/conversion method;
- units and scale;
- rotation/orientation;
- source and confidence;
- manual adjustments.

Historical terrain/building layouts may differ from current geography. Maintain separate `modern_reference` and `historical_reconstruction` data layers.

## 6. Performance and lifecycle

- Dispose geometries, materials, textures, audio nodes, event listeners, and physics bodies.
- Avoid per-frame allocations.
- Use instancing for repeated props where appropriate.
- Use LOD, texture compression, mesh compression, and sensible draw-call budgets.
- Stream or load mission assets on demand.
- Support quality presets and a safe low-end preset.
- Handle browser tab backgrounding, resize, context loss, pointer-lock loss, and audio autoplay restrictions.

## 7. Security

- Never commit Google Maps API keys or other secrets.
- Use Vercel environment variables and HTTP referrer restrictions for browser API keys.
- Do not put private credentials in `web/public`.
- Do not introduce a backend unless a feature genuinely requires it.
