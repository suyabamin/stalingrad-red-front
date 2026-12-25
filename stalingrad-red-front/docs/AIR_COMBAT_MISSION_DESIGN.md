# Mission 7: Wings Over Stalingrad — design & implementation

Status labels: IMPLEMENTED = code present. VERIFIED = headless test passed.
PARTIALLY VERIFIED = simulated, not manual GUI play. BLOCKED = external limit.

## Jaysestic investigation (BLOCKED -> native fallback)
Web search (2026-12-25) found no verifiable "Jaysestic" flight framework
for Godot: no documentation, repository, license, or API. Nearby real
options (JSBSim bridges, godot-simplified-flightsim) are different names
and were not assumed. Per prompt fallback, a native lightweight Godot
4.8 GDScript flight controller was implemented instead
(scripts/missions/mission7_wings.gd, step_flight()).

## Aircraft assets (PARTIALLY VERIFIED)
No downloaded Yak-1/Bf 109 model with verified CC0/CC-BY license was
obtained in this pass, so aircraft are original procedural models:
Yak-1-style (green, red-star discs, red spinner) for player + 2 wingmen;
Bf 109-style (grey-green, yellow nose, black crosses) for 3 enemies.
No third-party asset, no license risk. See AIRCRAFT_ASSET_LICENSE_AUDIT.md.

## Mission flow (VERIFIED by mission7_check, 13/13, Godot 4.8 + 4.7.2)
Walk airbase (hangars, tower, barracks, fuel, ammo, sandbag AA,
searchlight, fence, ground crew, parked fighters, windsock) -> E board
Yak-1 -> I engine start (synth engine loop, prop spin) -> W/S throttle,
taxi, takeoff past ~110 km/h -> combat spawns (3 Bf 109 AI + 2 wingmen)
-> projectile tracer guns (SPACE, ammo 600), damage/smoke/crash ->
3 kills -> return south -> G gear, B brake, land and stop on runway ->
mission complete, SaveManager.complete_mission("mission_07").

## Flight model
Throttle/RPM, thrust vs quadratic drag, gravity along flight path,
pitch/roll (mouse + arrows/A/D), rudder Q/E, lift/stall sink below
~86 km/h airborne with HUD warning, gear drag, wheel brakes, rolling
friction, hard-landing damage, hull damage from enemy fire, cockpit
camera with dashboard/gauges/gunsight + external chase camera (C),
HUD IAS/ALT/HDG/THR/RPM/GEAR/AMMO/HULL/KILLS.

## AI
Enemy: steer-to-target with banked turns, periodic evade breaks,
retreat offset when heavily damaged, burst fire when aligned in range,
smoke under 34 hp, falling wreck. Wingmen: engage nearest German,
else form on player. Projectiles pooled (140 tracers).

## Integration
SaveManager.MISSIONS + mission_07 (unlocks after Mission 6),
resources/missions/mission_07.tres briefing, GameManager routes
mission_07 to scenes/missions/mission_07_wings.tscn. Six ground
missions untouched; Phase 2 (32/32) and Phase 13 (23/23) regressions pass.

## Limitations (honest)
Procedural aircraft (not downloaded models), no skeletal pilot,
radio is text callouts (no voice), engine/gun audio synthesized
(existing SynthAudio), no key rebinding UI for flight keys, manual
GUI play + UHD 620 fps NOT tested (headless simulation only).
