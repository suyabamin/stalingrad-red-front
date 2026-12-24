# Task Ledger — Stalingrad: Red Front

Status words are used strictly: **VERIFIED** = run and observed in Godot,
**DONE** = implemented, **IN_PROGRESS**, **TODO**, **BLOCKED**.
A claim in a report is not verification.

## Phase 1 — Error audit, repair and foundation (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Godot 4.7.2 project import, all scripts load | VERIFIED | Headless import clean; `validate_all_scripts` scene: 70 scripts, 0 failed |
| Main scene runs | VERIFIED | Headless 180 frames, no script errors; screenshot captured under Xvfb |
| Crouch (Ctrl) with headroom check | DONE | `player_controller.gd`; manual play check pending |
| Sprint stamina + exhaustion lockout | VERIFIED | `phase1_foundation_check`: drain/exhaust/recover pass |
| Head bob, footstep + landing signals | DONE | Hooks emitted; footstep audio assets not yet assigned |
| Interaction system (raycast, prompt, timed, cancel, cooldown) | VERIFIED | Lifecycle checks pass; no parser error |
| Ammo pickup crates on Mission 01 route | DONE | 3 crates placed; prompt visible in screenshot |
| Mosin bolt cycling, 5+1 chamber accounting | VERIFIED | Fire/bolt/empty checks pass |
| Mosin stripper-clip reload | VERIFIED | Tops magazine to 5, chamber kept, reserve deducted exactly |
| PPSh overheating + lockout + barrel smoke | VERIFIED | Overheat/cool/unlock checks pass |
| Per-weapon recoil patterns | VERIFIED | Pattern advance/reset checks pass |
| HUD stamina bar, barrel heat, interaction prompt | DONE | Visible in screenshot |
| Remove committed `.crdownload` partial downloads | DONE | 8 files untracked; `*.crdownload` ignored |

Test command:

```
godot --headless --path . res://scenes/testing/phase1_foundation_check.tscn
# PHASE1 FOUNDATION CHECK: 25 passed, 0 failed
```

Note: validation ran against the GitHub repository state. Work that existed
only on the owner's PC (uncommitted P1/W2 changes) was reimplemented here
from the design record, not copied.

## Next phases

- Phase 2: main menu, pause, settings persistence, save/campaign progress.
- Phase 3: weapon viewmodels and enemy animation/audio from licensed assets;
  resolve UNKNOWN-license assets before production use.
- Phase 4: Missions 2-6 on the existing data-driven mission system.
- Phase 5: polish, UHD 620 benchmark, license audit, Windows build.

## Phase 2 — Menu, pause, settings, campaign save (2026-12-25)

| Item | Status | Evidence |
|---|---|---|
| Main menu (continue/new/mission select/briefing/settings/credits/campaign-complete) | VERIFIED | Screens switch in `phase2_menu_save_check`; screenshots captured under Xvfb |
| Pause menu (Esc: resume/settings/restart/main menu) | DONE | `prototype_hud.gd`; manual play check pending |
| Settings persistence (sensitivity, master/music/SFX volume, resolution, fullscreen, vsync, quality) | VERIFIED | Round-trip + clamping checks pass; Music/SFX buses created |
| Corrupt settings/save fallback | VERIFIED | Garbage JSON rejected, defaults/fresh campaign used |
| Campaign progress (unlock/completion, atomic save) | VERIFIED | Mission 1 completion unlocks Mission 2; persists across reload |
| Checkpoint save/restore (objective, position, health) | VERIFIED | Save/load + `restore_checkpoint` index checks pass |
| Death screen checkpoint/main-menu buttons | DONE | Wired in HUD |
| Mission-complete screen main-menu + progress save | DONE | Wired in HUD |
| Missions 2-6 in select | TODO | Shown locked/not-yet-available honestly; built in Phase 4 |

Test command:

```
godot --headless --path . res://scenes/testing/phase2_menu_save_check.tscn
# PHASE2 MENU SAVE CHECK: 32 passed, 0 failed
# SCRIPT VALIDATION: 76 scripts, 0 failed
# PHASE1 FOUNDATION CHECK: 25 passed, 0 failed (regression)
```
