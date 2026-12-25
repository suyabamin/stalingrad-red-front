# FPS Movement and Scoped Combat Report

Controls (all missions, shared player/weapon systems):
- Space: jump (grounded only, gravity, landing sound/feedback, ~1.07 m peak — clears low rubble/barriers, not tall walls)
- Ctrl (hold): crouch — camera/capsule lower, slower, move while crouched, headroom check blocks standing under ceilings
- Right mouse: aim. Mosin-Nagant = PU telescopic sight; PPSh-41 / Fliegerfaust = iron-sight ADS only (historically appropriate)

Scope implementation: main-camera FOV zoom to 24° (3.5x PU sight) + circular ScopeOverlay reticle (crosshair, thick posts, mil dots, darkened outside, breathing sway, recoil kick). No second viewport — zero extra render cost for UHD 620. Viewmodel hidden while scoped. Shots use the camera centre ray, so reticle centre = hit point; recoil pattern unchanged.

Cover: enemy LOS/fire target height now follows player posture (standing 1.25 m, crouched 0.72 m via PlayerController.get_target_height), so crouching behind ~1.1 m cover physically blocks enemy sight/shots; standing over the same cover is visible. No artificial immunity.

State rules: no sprint while aiming/crouched, aim movement capped 2.2 m/s, no jump while crouched/airborne, scope exits on reload/switch/death.

Tests (headless, Godot 4.8 + 4.7.2): fps_scope_movement_check 14/14 both versions (jump peak/land, crouch/head, scope state/FOV/viewmodel, PPSh no scope, cover LOS standing vs crouched). Regressions: Phase 1 foundation 25/25, direction/unlock 12/12, script validation 128/128. Scoped screenshot captured under Xvfb.

Limitations: scope is FOV-zoom + overlay (not a separate scope camera, so no picture-in-picture peripheral view); manual play + real UHD 620 FPS not measured here.
