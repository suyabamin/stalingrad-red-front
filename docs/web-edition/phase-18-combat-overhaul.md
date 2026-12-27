# Phase 18 combat overhaul
Weapons: registry (combat.ts) Mosin (uploaded viewmodel), PPSh (procedural viewmodel, recorded audio), captured MP40 key 3 (uploaded model); sway/bob/recoil/ADS/reload/muzzle sprite.
Enemy: Wehrmacht rifle + panzergrenadier uploaded MP40, muzzle burst, recorded german fire.
Squad: Pvt. Volkov (male, CC0 teammate model) + Zorynka (female sentinel) follow/hold (F), LOS fire, friendly-fire protection, HUD HP, green markers; enemies can hit allies.
Aircraft: Bf 109 encounter M1/5/6/7 banking circuit + strafing; AA gun emplacement E enter/exit, mouse aim, hold fire, HP/smoke/crash explosion+fire; optional (campaign completable without it).
VFX: threefx CC0 animated fire sprites on barrels/furnace, explosion + smoke on crash, hit-spark muzzle flash. No Vefects/Pyrolux.
HUD: squad HP, AA prompt, aircraft HP, controls hint.
Tests: combat.test.ts (registry/squad/friendly-fire/aircraft/AA cone). Both builds verified; release-safe excludes UNKNOWN models+audio.
Limits: models static/unrigged (procedural bob), PPSh viewmodel procedural, manual PC play/UHD FPS not measured.
