# Phase 41 — Player-view fixes (owner screenshot)

Owner screenshot (Mission 1, 32 FPS) showed a plain street, plank gun,
no hands, yellow objective cylinder, flat brown ground, black square
windows and an A-pose enemy. Investigation: that screenshot's HUD
objective ("Reach the landing point"), ammo 4/35 and missing squad
HUD do not exist in current code — the owner was running an OLD
localhost build, not main d33da7c. Current spawn is the jetty view
(phase40/mission1.png). To make this recognisable, the menu and HUD
now show a build tag: `phase41-player-view`.

Fixes in current build:
- Objective marker: yellow cylinder removed everywhere; subtle gold
  ground ring + faint disc + thin beam + bobbing diamond.
- Hands: root cause of "rock hands" was the shared grunge texture on
  skin material. Hands now use plain skin/sleeve materials, fingers
  curl over the stock, hip viewmodel raised so gun+hands are in frame.
- Ground: base tints lightened (texture detail was multiplied to flat
  brown), ground/road texture repeat doubled for finer detail.
- Windows: frame boxes behind glass, 5 glass variants, never pure black.
- Enemy: Wehrmacht/Panzergrenadier GLBs are unrigged (0 skins, 0
  animations) so arms cannot be posed. Rifleman now uses the improved
  procedural soldier (separate legs/boots, helmet brim, pouches, arms
  angled holding the rifle, skin hands) instead of the A-pose model.
  Assault variant keeps its model.

Evidence: 223+ tests, both builds, release audit 0/0,
screenshot workspace/your_files/stalingrad-web/phase41/mission1_spawn.png
(SwiftShader; UHD 620/manual still NOT MEASURED).
