# 🎖️ Stalingrad: Red Front
### A Historical World War II First-Person Shooter

<p align="center">
  <strong>Fight for survival. Defend your position. Experience the Battle of Stalingrad.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Engine-Godot%204-blue?logo=godotengine" alt="Godot 4">
  <img src="https://img.shields.io/badge/Language-GDScript-purple" alt="GDScript">
  <img src="https://img.shields.io/badge/Genre-FPS-red" alt="FPS">
  <img src="https://img.shields.io/badge/Mode-Single--Player-orange" alt="Single Player">
  <img src="https://img.shields.io/badge/Platform-Windows-lightgrey" alt="Windows">
  <img src="https://img.shields.io/badge/Status-In%20Development-yellow" alt="In Development">
</p>

---

## 📖 Table of Contents

1. [Project Overview](#-project-overview)
2. [Game Concept](#-game-concept)
3. [Historical Background](#-historical-background)
4. [Project Objectives](#-project-objectives)
5. [Key Features](#-key-features)
6. [Game Design](#-game-design)
7. [Campaign and Mission Structure](#-campaign-and-mission-structure)
8. [Software Requirements Specification](#-software-requirements-specification-srs)
9. [System Architecture](#-system-architecture)
10. [Gameplay Flow](#-gameplay-flow)
11. [Use Case Diagram](#-use-case-diagram)
12. [Player State Diagram](#-player-state-diagram)
13. [Combat Sequence Diagram](#-combat-sequence-diagram)
14. [Mission Progression Diagram](#-mission-progression-diagram)
15. [Technology Stack](#-technology-stack)
16. [Project Structure](#-project-structure)
17. [Installation and Setup](#-installation-and-setup)
18. [Controls](#-controls)
19. [Performance and Optimization](#-performance-and-optimization)
20. [Development Roadmap](#-development-roadmap)
21. [Testing and Quality Assurance](#-testing-and-quality-assurance)
22. [Asset and Licensing Policy](#-asset-and-licensing-policy)
23. [Future Improvements](#-future-improvements)
24. [Contributing](#-contributing)
25. [License](#-license)
26. [Acknowledgements](#-acknowledgements)

---

## 🎮 Project Overview

**Stalingrad: Red Front** is a single-player, first-person shooter (FPS) game inspired by the Battle of Stalingrad (1942–1943), one of the most significant and devastating battles of World War II.

The game is being developed using **Godot Engine 4.x and GDScript**.

Players experience the battlefield through the perspective of a fictional Soviet Red Army infantry soldier. The campaign focuses on survival, infantry combat, battlefield navigation, mission objectives, and the destruction of urban warfare.

The project aims to combine historical inspiration, immersive environments, tactical gameplay, and accessible performance on modest hardware.

### Project Information

| Attribute | Description |
|---|---|
| Project Name | Stalingrad: Red Front |
| Genre | Historical FPS |
| Engine | Godot Engine 4.x |
| Programming Language | GDScript |
| Game Mode | Single-player |
| Camera | First-person |
| Campaign | Mission-based |
| Primary Platform | Windows PC |
| Renderer | Godot Compatibility Renderer |
| Development Status | Prototype / Active Development |
| Primary Repository | GitHub |

> **Development Note:** The current playable prototype is the foundation for Mission 01. Advanced combat, enemy AI, campaign progression, and other planned systems will be implemented progressively.

---

## 🎯 Game Concept

The player takes the role of a fictional Soviet infantry soldier during the Battle of Stalingrad.

The campaign follows the soldier's journey through different stages of the battle, from the dangerous Volga crossing to the devastated industrial districts and the final resistance.

The experience emphasizes:

- First-person battlefield immersion.
- Infantry movement and weapon handling.
- Environmental storytelling.
- Tactical positioning and cover.
- Mission-based progression.
- Historically inspired environments.
- Atmospheric sound and visual effects.

The main objective is to create a grounded historical FPS experience rather than an arcade-style shooter.

---

## 🏛️ Historical Background

The Battle of Stalingrad took place between August 1942 and February 1943.

It involved intense urban warfare between Soviet and German forces and became a turning point on the Eastern Front.

The game takes inspiration from:

- The crossing of the Volga River.
- The destruction of Stalingrad's residential districts.
- Close-quarters urban combat.
- Soviet defensive operations.
- The industrial battlefield.
- Operation Uranus and the encirclement of German forces.
- The final phase of the battle.

**Historical Accuracy Policy**

The game uses real historical events, locations, military context, and battlefield inspiration.

However, the playable protagonist, squad members, dialogue, and specific mission events are fictional unless explicitly identified as historical.

The game is a historical interpretation, not a documentary or a simulation of every historical event.

---

## 🎯 Project Objectives

1. Develop a playable FPS campaign using Godot 4.
2. Create historically inspired Stalingrad environments.
3. Implement responsive first-person movement and combat.
4. Develop intelligent enemy behavior.
5. Introduce mission-based campaign progression.
6. Build an immersive sound and visual environment.
7. Maintain compatibility with lower-end Windows PCs.
8. Maintain clean, modular, and maintainable code.
9. Implement testing and documentation throughout development.

---

## ⭐ Key Features

### Current Prototype

| Feature | Status |
|---|---|
| Godot 4 project configuration | Implemented |
| Main game scene | Implemented |
| Basic FPS player foundation | Implemented |
| Procedural battlefield environment | Implemented |
| Basic environment collision | Implemented |
| Basic HUD | Implemented |
| Game manager foundation | Implemented |
| Mission manager foundation | Implemented |
| Settings manager foundation | Implemented |
| Runtime validation on target PC | Manually confirmed to launch and play |

### Planned Gameplay Features

| Feature | Status |
|---|---|
| Advanced FPS movement | Planned |
| Weapon handling | Planned |
| Shooting and reloading | Planned |
| Weapon aiming | Planned |
| Enemy AI | Planned |
| Squad AI | Planned |
| Mission objectives | Planned |
| Campaign progression | Planned |
| Save and load system | Planned |
| Audio and battlefield ambience | Planned |
| Advanced UI | Planned |
| Multiple missions | Planned |

*Status should be updated as development progresses.*

---

# 🪖 Game Design

## Game Perspective

- Camera: First-person.
- Gameplay: Single-player.
- World: Mission-based maps.
- Genre: Historical military FPS.
- Combat: Infantry-focused.
- Setting: Eastern Front, World War II.

## Player Character

The player controls a fictional Soviet Red Army infantry soldier.

Expected player abilities:

- Walking.
- Running and sprinting.
- Jumping.
- Crouching.
- Looking around.
- Aiming.
- Shooting.
- Reloading.
- Interacting with mission objects.

## Enemy Forces

The primary enemy faction is the historical Wehrmacht.

Planned enemy behaviors include:

- Patrol.
- Detection.
- Investigation.
- Taking cover.
- Attacking.
- Reloading.
- Searching for the player.
- Returning to patrol.

---

# 🗺️ Campaign and Mission Structure

The planned campaign contains six missions.

| No. | Mission | Description | Status |
|---|---|---|---|
| 01 | Across the Volga | Reach the battlefield and survive the initial assault. | Prototype foundation |
| 02 | The Ruined Streets | Navigate destroyed urban districts. | Planned |
| 03 | House of Resistance | Defend and secure a strategic building. | Planned |
| 04 | Factory District | Fight through the industrial zone. | Planned |
| 05 | Encirclement | Experience the battlefield inspired by Operation Uranus. | Planned |
| 06 | The Final Stand | Complete the final campaign objectives. | Planned |

### Campaign Progression

```mermaid
flowchart TD
    A["Start Game"] --> B["Main Menu"]
    B --> C["Start Campaign"]
    C --> D["Mission 01: Across the Volga"]
    D --> E["Mission 02: The Ruined Streets"]
    E --> F["Mission 03: House of Resistance"]
    F --> G["Mission 04: Factory District"]
    G --> H["Mission 05: Encirclement"]
    H --> I["Mission 06: The Final Stand"]
    I --> J["Campaign Completed"]
```

---

# 📋 Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Purpose

This SRS defines the functional and non-functional requirements of Stalingrad: Red Front.

It provides a technical reference for development, testing, maintenance, and future expansion.

### 1.2 Scope

The software is a standalone single-player FPS game developed with Godot 4.

The system will manage:

- Player movement.
- Camera control.
- Weapons and combat.
- Enemy behavior.
- Mission objectives.
- Environment interaction.
- User interface.
- Audio.
- Settings.
- Save and load functionality.

### 1.3 Intended Users

| User | Responsibility |
|---|---|
| Player | Plays the campaign |
| Developer | Implements and maintains the game |
| Tester | Validates functionality and performance |
| Contributor | Improves assets, code, or documentation |

## 2. Functional Requirements

Functional requirements describe what the system must do.

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | The game shall launch into its main entry scene. | Critical |
| FR-02 | The player shall be able to move in a 3D environment. | Critical |
| FR-03 | The player shall control the camera using mouse input. | Critical |
| FR-04 | The player shall be able to jump. | High |
| FR-05 | The player shall interact with weapons. | High |
| FR-06 | The weapon system shall support shooting and reloading. | High |
| FR-07 | Enemies shall detect and respond to the player. | High |
| FR-08 | Enemies shall be able to attack the player. | High |
| FR-09 | The game shall support mission objectives. | High |
| FR-10 | The mission manager shall track mission progression. | High |
| FR-11 | The HUD shall display relevant gameplay information. | Medium |
| FR-12 | The settings system shall manage configurable options. | Medium |
| FR-13 | The game shall support saving and loading campaign progress. | Medium |
| FR-14 | The game shall provide audio feedback for gameplay events. | Medium |
| FR-15 | The game shall allow the player to pause and resume. | Medium |

## 3. Non-Functional Requirements

| ID | Requirement | Description |
|---|---|---|
| NFR-01 | Performance | Target approximately 30 FPS on the initial minimum-spec configuration. |
| NFR-02 | Compatibility | Primary development target is Windows PC. |
| NFR-03 | Maintainability | Use modular scripts and reusable scenes. |
| NFR-04 | Usability | Provide clear controls and readable UI. |
| NFR-05 | Reliability | Prevent crashes caused by invalid scene references and missing resources. |
| NFR-06 | Scalability | Support additional missions and reusable gameplay systems. |
| NFR-07 | Responsiveness | Player controls should respond consistently. |
| NFR-08 | Resource Efficiency | Optimize lighting, textures, particles, and geometry. |
| NFR-09 | Documentation | Keep setup and technical documentation updated. |

> Performance targets are development goals, not yet benchmarked guarantees.

## 4. Hardware Requirements

### Development and Initial Target Configuration

| Component | Target |
|---|---|
| Operating System | Windows 10/11 |
| Processor | Modern dual-core or better |
| RAM | 8 GB minimum target |
| GPU | Integrated graphics compatible with Godot Compatibility Renderer |
| Storage | SSD recommended |
| Display | 1280 × 720 or higher |

The project is initially being optimized for an Intel UHD 620 integrated GPU with 16 GB RAM.

Final minimum requirements will be determined through testing.

## 5. Software Requirements

| Software | Purpose |
|---|---|
| Godot Engine 4.x | Game development |
| GDScript | Game programming |
| Git | Version control |
| GitHub | Source code hosting |
| Visual Studio Code / compatible editor | Optional code editing |
| Windows PowerShell | Development commands |

## 6. Constraints

- The game must remain compatible with Godot 4.x.
- The initial target is Windows PC.
- High-end graphical effects must not be required for basic gameplay.
- Third-party assets must follow their respective licenses.
- The game must not depend on a paid backend or online service to run its single-player campaign.
- Historical and fictional content must be clearly distinguished.

## 7. Assumptions and Dependencies

- Godot 4.x is installed on the development system.
- The required project assets are available locally.
- The target machine supports the selected renderer.
- Git is installed for version control.
- External asset dependencies remain accessible under their licenses.

---

# 🏗️ System Architecture

The project follows a modular, scene-based architecture.

Each major gameplay system should have a clear responsibility and communicate through defined interfaces, signals, or manager nodes.

## High-Level Architecture Diagram

```mermaid
flowchart TD
    A["Game Entry Point"] --> B["Game Manager"]

    B --> C["Mission Manager"]
    B --> D["Settings Manager"]
    B --> E["Save Manager"]
    B --> F["Audio Manager"]

    C --> G["Mission Scene"]
    G --> H["Player System"]
    G --> I["Enemy AI System"]
    G --> J["Environment System"]

    H --> K["Player Controller"]
    H --> L["Camera System"]
    H --> M["Weapon System"]
    H --> N["Health System"]

    I --> O["Enemy Controller"]
    I --> P["Navigation Agent"]

    G --> Q["HUD and UI"]

    B --> R["Event Bus"]
    C --> R
    H --> R
    I --> R
    Q --> R
```

## Core System Responsibilities

| System | Responsibility |
|---|---|
| Game Manager | Controls global game state |
| Mission Manager | Loads missions and tracks objectives |
| Player Controller | Handles player movement and input |
| Camera System | Handles first-person camera movement |
| Weapon System | Handles weapons, shooting, and reloading |
| Enemy AI | Controls enemy decisions and combat |
| Environment System | Manages battlefield objects and interactions |
| HUD | Displays gameplay information |
| Settings Manager | Controls configurable game settings |
| Save Manager | Stores and restores campaign progress |
| Audio Manager | Controls sound and music |
| Event Bus | Provides communication between independent systems |

*The architecture diagram describes the intended overall design. Individual modules may be introduced progressively.*

---

# 🔄 Gameplay Flow

```mermaid
flowchart TD
    A["Launch Game"] --> B["Initialize Systems"]
    B --> C["Load Main Menu"]
    C --> D{"Player Choice"}

    D -->|New Game| E["Load Mission"]
    D -->|Continue| F["Load Saved Progress"]
    D -->|Settings| G["Settings Menu"]
    D -->|Exit| H["Quit Game"]

    G --> C
    F --> E

    E --> I["Initialize Player"]
    I --> J["Initialize Battlefield"]
    J --> K["Start Mission"]

    K --> L["Gameplay"]
    L --> M{"Mission Objective Complete?"}

    M -->|No| L
    M -->|Yes| N["Mission Complete"]
    N --> O["Save Progress"]
    O --> P["Next Mission"]
```

---

# 👤 Use Case Diagram

```mermaid
flowchart LR
    Player["Player"]

    subgraph Game["Stalingrad: Red Front"]
        UC1(["Start New Campaign"])
        UC2(["Continue Campaign"])
        UC3(["Move and Look Around"])
        UC4(["Use Weapons"])
        UC5(["Fight Enemies"])
        UC6(["Complete Objectives"])
        UC7(["Pause Game"])
        UC8(["Change Settings"])
        UC9(["Save Progress"])
        UC10(["Load Progress"])
        UC11(["Exit Game"])
    end

    Player --> UC1
    Player --> UC2
    Player --> UC3
    Player --> UC4
    Player --> UC5
    Player --> UC6
    Player --> UC7
    Player --> UC8
    Player --> UC9
    Player --> UC10
    Player --> UC11
```

---

# 🧍 Player State Diagram

The following diagram represents the planned player movement states.

```mermaid
stateDiagram-v2
    [*] --> Idle

    Idle --> Walking: Movement Input
    Walking --> Idle: No Movement

    Walking --> Sprinting: Sprint Input
    Sprinting --> Walking: Sprint Released

    Idle --> Jumping: Jump Input
    Walking --> Jumping: Jump Input
    Sprinting --> Jumping: Jump Input

    Jumping --> Falling: Upward Motion Ends
    Falling --> Idle: Ground Contact
    Falling --> Walking: Ground Contact + Input

    Idle --> Crouching: Crouch Input
    Walking --> Crouching: Crouch Input
    Crouching --> Idle: Stand Up

    Idle --> Dead: Health <= 0
    Walking --> Dead: Health <= 0
    Sprinting --> Dead: Health <= 0
    Jumping --> Dead: Health <= 0
    Falling --> Dead: Health <= 0

    Dead --> [*]
```

---

# 🔫 Combat Sequence Diagram

This diagram represents the intended shooting process.

```mermaid
sequenceDiagram
    actor Player
    participant Input
    participant Weapon
    participant Raycast
    participant Target
    participant HUD

    Player->>Input: Press Fire
    Input->>Weapon: Request Shot
    Weapon->>Weapon: Check Ammo

    alt Ammo Available
        Weapon->>Raycast: Perform Hit Detection
        Raycast->>Target: Check Collision

        alt Target Hit
            Target->>Target: Apply Damage
            Target-->>HUD: Update Combat Feedback
        else No Target Hit
            Raycast-->>Weapon: No Hit
        end

        Weapon->>Weapon: Reduce Ammo
        Weapon-->>HUD: Update Ammo Display

    else No Ammo
        Weapon-->>Player: Reload Required
    end
```

---

# 🎯 Mission Progression Diagram

```mermaid
flowchart TD
    A["Mission Loaded"] --> B["Initialize Objectives"]
    B --> C["Spawn Player and Enemies"]
    C --> D["Start Mission"]

    D --> E["Track Player Progress"]
    E --> F{"Objective Completed?"}

    F -->|No| G{"Player Failed or Dead?"}
    G -->|No| E
    G -->|Yes| H["Mission Failed"]

    F -->|Yes| I{"More Objectives?"}
    I -->|Yes| E
    I -->|No| J["Mission Completed"]

    H --> K["Restart or Return to Menu"]
    J --> L["Save Campaign Progress"]
    L --> M["Unlock Next Mission"]
```

---

# 🛠️ Technology Stack

| Technology | Usage |
|---|---|
| Godot Engine 4.x | 3D game engine |
| GDScript | Gameplay and system programming |
| Godot Physics | Collision and physics |
| CharacterBody3D | Player movement |
| Camera3D | FPS camera |
| NavigationAgent3D | Planned enemy navigation |
| AnimationTree | Planned character animation |
| Godot Resources | Reusable game data |
| Git | Version control |
| GitHub | Repository hosting |
| Mermaid | Technical diagrams |

---

# 📁 Project Structure

The following is the intended logical project structure. Update it when new systems and folders are introduced.

```text
stalingrad-red-front/
│
├── assets/
│   ├── audio/
│   │   ├── music/
│   │   ├── weapons/
│   │   ├── environment/
│   │   └── effects/
│   │
│   ├── materials/
│   ├── models/
│   ├── textures/
│   ├── animations/
│   └── fonts/
│
├── data/
│   ├── missions/
│   ├── weapons/
│   ├── enemies/
│   └── settings/
│
├── docs/
│   ├── BUILD_AND_RUN.md
│   ├── CONTROLS.md
│   ├── DEVELOPMENT_ROADMAP.md
│   ├── PROJECT_ARCHITECTURE.md
│   ├── SRS.md
│   └── TESTING.md
│
├── scenes/
│   ├── main/
│   ├── player/
│   ├── enemies/
│   ├── weapons/
│   ├── environment/
│   ├── missions/
│   └── ui/
│
├── scripts/
│   ├── core/
│   ├── player/
│   ├── enemies/
│   ├── weapons/
│   ├── environment/
│   ├── missions/
│   ├── ui/
│   └── utilities/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── manual/
│
├── project.godot
├── .gitignore
└── README.md
```

---

# 🚀 Installation and Setup

## Prerequisites

Install the following:

- [Godot Engine](https://godotengine.org/download/)
- [Git](https://git-scm.com/downloads)
- Windows 10 or Windows 11

## 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/stalingrad-red-front.git
```

## 2. Navigate to the Project

```bash
cd stalingrad-red-front
```

## 3. Open with Godot

The Godot project lives in the nested `stalingrad-red-front/` folder inside
the repository root.

1. Launch Godot Engine.
2. Select **Import**.
3. Browse to `stalingrad-red-front/project.godot` inside the cloned
   repository.
4. Click Import and wait for the editor to finish importing.
5. Open the project.

> **Black screen when running directly?** Running
> `godot --path stalingrad-red-front` on a fresh clone needs the committed
> `.godot/global_script_class_cache.cfg`; without it, scripts using
> `class_name` types fail to parse and only a black window appears. If you
> deleted the `.godot/` folder, open the project in the editor once (or run
> `godot --headless --editor --import --path stalingrad-red-front`) to
> regenerate it, then run again.

## 4. Run the Game

Press:

```text
F6 = Run Current Scene
F5 = Run Project / Main Scene
```

The main project scene should be configured in `project.godot`.

---

# 🎮 Controls

Implemented default controls (installed by `scripts/core/input_setup.gd`).

| Action | Key |
|---|---|
| Move Forward | W |
| Move Backward | S |
| Move Left | A |
| Move Right | D |
| Look Around | Mouse |
| Jump | Space |
| Sprint | Shift |
| Crouch | Ctrl |
| Fire | Left Mouse Button |
| Aim | Right Mouse Button |
| Reload | R |
| Pause | Esc |
| Interact | E (hold for timed actions) |
| Switch Weapon | 1 / 2 |

---

# ⚙️ Performance and Optimization

The game is being developed with consideration for lower-end PCs and integrated graphics.

### Optimization Strategy

- Use the Compatibility renderer where appropriate.
- Avoid unnecessary real-time shadows.
- Limit expensive particle effects.
- Use optimized textures and models.
- Apply distance-based visibility where appropriate.
- Reuse materials and resources.
- Keep physics collision shapes efficient.
- Avoid unnecessary processing in `_process()` and `_physics_process()`.
- Profile before applying performance optimizations.

### Initial Performance Goal

| Metric | Target |
|---|---|
| Resolution | 1280 × 720 |
| Frame Rate | Approximately 30 FPS |
| Graphics | Low / Medium |
| Renderer | Compatibility |
| Target GPU | Intel UHD 620 class |

Actual results must be measured on target hardware.

---

# 🗓️ Development Roadmap

```mermaid
flowchart TD
    A["Phase 01: Project Foundation"] --> B["Phase 02: FPS Controller"]
    B --> C["Phase 03: Battlefield Environment"]
    C --> D["Phase 04: Weapon and Combat"]
    D --> E["Phase 05: Enemy AI"]
    E --> F["Phase 06: Mission System"]
    F --> G["Phase 07: UI and Audio"]
    G --> H["Phase 08: Save and Load"]
    H --> I["Phase 09: Mission 01 Polish"]
    I --> J["Phase 10: Remaining Campaign"]
    J --> K["Phase 11: Optimization and QA"]
    K --> L["Release Build"]
```

### Development Phases

| Phase | Work | Status |
|---|---|---|
| 01 | Project foundation | In progress / prototype running |
| 02 | FPS controller | In progress |
| 03 | Battlefield environment | Prototype foundation |
| 04 | Weapon and combat | Planned |
| 05 | Enemy AI | Planned |
| 06 | Mission system | Foundation implemented |
| 07 | UI and audio | Basic HUD foundation |
| 08 | Save and load | Planned |
| 09 | Mission 01 polish | Planned |
| 10 | Remaining campaign | Planned |
| 11 | Optimization and QA | Planned |
| 12 | Release preparation | Planned |

---

# 🧪 Testing and Quality Assurance

Testing is essential to ensure that each gameplay system works correctly.

## Testing Levels

| Test Type | Purpose |
|---|---|
| Unit Testing | Test individual scripts and functions |
| Integration Testing | Verify communication between systems |
| Scene Testing | Validate scene loading and references |
| Gameplay Testing | Test actual player interactions |
| Performance Testing | Measure FPS, memory, and loading |
| Regression Testing | Ensure previous features still work |

## Initial Manual Test Checklist

- [ ] Project opens in Godot.
- [ ] Main scene loads correctly.
- [ ] Player appears in the battlefield.
- [ ] Player can move.
- [ ] Mouse look works.
- [ ] Jumping works.
- [ ] Collision prevents walking through obstacles.
- [ ] No critical runtime errors.
- [ ] HUD appears correctly.
- [ ] Game can close normally.

## Godot Headless Validation

If Godot is available through the command line:

```powershell
godot --headless --path . --editor --quit
```

For Windows installations where the executable is not in PATH, use the full path to `Godot.exe`.

> Headless editor validation does not replace actual gameplay testing. Always test the main scene inside the Godot editor or a game build.

---

# 📦 Asset and Licensing Policy

The project may use:

- 3D character models.
- Weapons.
- Battlefield environment models.
- Textures and materials.
- Animation assets.
- Sound effects.
- Music.
- UI resources.

### Asset Rules

1. Use original, public-domain, or properly licensed assets.
2. Check redistribution and commercial-use permissions.
3. Credit creators when required.
4. Do not commit assets with incompatible licenses.
5. Keep an asset attribution file.

Suggested documentation:

```text
docs/
└── ASSET_LICENSES.md
```

Suggested asset attribution format:

| Asset | Creator | Source | License | Usage |
|---|---|---|---|---|
| Example Model | Creator Name | Asset URL | License Name | Environment |
| Example Sound | Creator Name | Asset URL | License Name | Audio |

---

# 🔮 Future Improvements

Potential future additions include:

- More historically inspired weapons.
- Improved soldier animations.
- Advanced enemy tactics.
- Squad-based combat.
- More detailed battlefield environments.
- Dynamic weather and atmospheric effects.
- Destructible environmental elements.
- Improved sound design.
- Cinematic mission introductions.
- Difficulty settings.
- Achievements and campaign statistics.
- Additional accessibility options.

These features are subject to performance, development time, and project scope.

---

# 🤝 Contributing

Contributions and suggestions are welcome.

### Development Guidelines

1. Keep scripts modular and readable.
2. Use meaningful names for nodes, scenes, and variables.
3. Avoid unnecessary dependencies.
4. Document major architecture changes.
5. Test changes before committing.
6. Preserve existing gameplay features.
7. Follow asset licensing requirements.

### Suggested Commit Convention

```text
feat: add FPS movement
feat: implement weapon system
feat: add enemy detection
fix: resolve player collision issue
fix: correct mission initialization
docs: update architecture documentation
perf: optimize battlefield environment
refactor: improve mission manager
```

### Development Workflow

```mermaid
flowchart TD
    A["Create Feature Branch"] --> B["Implement Changes"]
    B --> C["Run Tests"]
    C --> D{"Tests Passed?"}
    D -->|No| E["Fix Issues"]
    E --> C
    D -->|Yes| F["Commit Changes"]
    F --> G["Push to GitHub"]
    G --> H["Review Changes"]
    H --> I["Merge into Main"]
```

---

# ▶️ Play / Build (Phase 5, 2026-12-25)

The campaign is playable end to end: main menu → briefing → Missions 1-6
(Across the Volga, The Ruined Streets, House of Resistance, Factory
District, Encirclement, The Final Stand) with checkpoints, settings and
campaign save. All production visuals/audio are original procedural /
synthesized work; unknown-provenance downloaded assets are gated off and
excluded from export (see `stalingrad-red-front/docs/ASSET_LICENSE_AUDIT.md`).

**Play from source:** open `stalingrad-red-front/project.godot` in
Godot 4.7.2 and press F5. Controls: WASD move, mouse look, Shift sprint,
Ctrl crouch, Space jump, E interact, R reload, 1/2 weapons, RMB aim,
Esc pause.

**Windows build:** install the Godot 4.7.2 export templates, then
Project → Export → "Windows Desktop" (preset in
`stalingrad-red-front/export_presets.cfg`), or headless:

```text
godot --headless --path stalingrad-red-front --export-release "Windows Desktop" ../build/windows/StalingradRedFront.exe
```

**Tests (headless):**

```text
godot --headless --path stalingrad-red-front res://scenes/testing/phase5_final_check.tscn
# PHASE5 FINAL CHECK: 48 passed, 0 failed
```

Full results: `stalingrad-red-front/docs/FINAL_QA_REPORT.md`.

---

# 📜 License

The project license has not yet been finalized.

Until a license is added to the repository, all rights remain reserved by the copyright holder to the extent permitted by applicable law.

A suitable open-source license should be selected before publicly accepting code contributions or granting reuse permissions.

Third-party assets remain subject to their own licenses.

---

# 🙏 Acknowledgements

- [Godot Engine](https://godotengine.org/) — Open-source game engine.
- [GitHub](https://github.com/) — Version control and project hosting.
- Asset creators and contributors whose properly licensed work supports the project.
- Historical references and educational resources documenting the Battle of Stalingrad.

---

<p align="center">
  <strong>STALINGRAD: RED FRONT</strong>
  <br>
  <em>Inspired by history. Built for the battlefield.</em>
  <br><br>
  Made with Godot Engine 4
</p>
