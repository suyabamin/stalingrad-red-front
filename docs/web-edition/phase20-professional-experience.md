# Phase 20 — Professional Experience (local, not pushed)

- Menu identity: campaign progress + Continue button, squad line.
- Mission Select cards: date/location/tagline/objectives/hostiles, accent colour per mission.
- Briefing dossier: date, location, unit, squad, interactable note; evidence text unchanged.
- Skippable intro: 3 lines per mission, click/Enter/Space/Esc skip, auto-start, "Skip intro" in briefing.
- Enemy roles (deterministic): Rifleman / Assault MP40 / Marksman (long range, scope) / Officer (tanky, binoculars, accuracy aura). Distinct cap/armband, HUD hostile list.
- Environmental interactables (E, gold ring): field dressing (+55 HP), ammo crate (reserve refill), field radio (artillery strike on current objective, 45s cooldown), field phone (squad regroup + ally heal, 30s). AA gun E takes priority near gun.
- Squad presentation: Volkov/Zorynka named in menu/briefing/HUD, phone regroup.
- HUD/settings: FOV 60–100, invert Y, FPS toggle, HUD scale; loading indicator (assets n/total), notice banner, hostile roles.
- Ambience per mission: wind gain/filter + scheduled distant artillery (recorded in dev build, synth fallback release-safe); interact/radio sounds.
- Save/loading audit: settings extended with sanitize + legacy migration + round-trip tests; asset loading counter in HUD.
- Tests 128/128 (6 new phase20), default build + audit 0 FAIL/1 WARN, release-safe build + audit 0 FAIL/0 WARN.
- Screenshots: your_files/stalingrad-web/phase20/ (menu + Mission 1 bench, SwiftShader FPS not UHD 620).
- Manual playthrough + UHD 620 FPS still owner-PC pending. No commit/push/deploy.
