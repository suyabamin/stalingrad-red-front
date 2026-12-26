# Detail Pass Report — 2026-12-26

User request (Bangla): add more game/graphics detail, removing nothing
existing, taking time until ~14:00 Dhaka. Additive only.

## What was added (Missions 1–6, shared `destroyed_city.gd` dressing)

- **Street furniture:** curb stones (some knocked out of line), manhole
  covers with rims, drain grates, tilted pavement slabs, vehicle track
  marks, duckboard plank paths, field-telephone ground cables,
  snow/ash drifts, frozen puddle patches.
- **Facade life:** drainpipes with shoe elbows, cornices, window sills,
  half-open/fallen shutters, broken balconies with bent rails and a
  fallen rail, doorways with stone steps and broken doors, house
  number plates, torn shop awnings, chimney stacks and roof antennas.
- **Battlefield clutter:** spent shell-casing piles, ammunition crate
  stacks with olive lids and red bands, dropped helmets/packs/greatcoat
  rolls, barbed-wire coils on leaning posts, anti-tank hedgehogs,
  mine warning signs, field stretcher, cable spools, coal piles,
  firewood stacks, leaning cart wheels.
- **Distant war:** grain-elevator landmark with silos behind the final
  objective, far factory chimneys, tethered barrage balloons, frozen
  flak bursts high over the city.
- No new materials/downloads: small props reuse the existing material
  library (a first cut with six new materials pushed static batches
  past the Phase 10 budget of 170, so it was reworked to reuse).

## Performance

All new dressing is render-only primitive geometry merged by the
existing static batcher (per material / 40 m cell, 72 m visibility
range), so it adds batches, not per-prop draw calls. Static batches after the pass: Mission 1 149,
Mission 2 139, Mission 4 169, Mission 6 147 (Phase 10 budget 170). Whole-scene visible primitives in the
sandbox profile rose ~369k → ~421k (not a per-frame or UHD 620
number; batches are distance-culled and the adaptive quality governor
still drops resolution/MSAA/glow/shadow if fps falls). Sphere/torus
segment counts were kept low for the same reason. Real 60 fps on the
user's UHD 620 remains to be confirmed on the PC — the new F3 FPS
counter (separate pass) now makes that measurable.

## Tests

- `detail_pass_check` 48/48 (Godot 4.8 headless): new dressing present
  in Missions 1/2/4/6, existing props/integrated assets intact,
  static batches bounded.
- Regressions (Godot 4.8 headless): overnight polish 14/14,
  Phase 4 missions 63/63, Phase 10 city 65/65. The direction/unlock
  check timed out headless in this sandbox (it saves viewport
  screenshots; HUD/save code is untouched by this pass), so it is not
  counted here.
- Screenshots: Mission 1/2 spawn views captured under Xvfb software
  rendering (not UHD 620).

## Not changed

No existing content removed; gameplay, objectives, collision,
navigation, weapons, AI, VFX, wreck fire, overnight lighting/shadows
and the quality governor are untouched. Mission 7 airbase dressing was
left alone in this pass to avoid conflicting with the parallel FPS
counter work in `mission7_wings.gd`.

## Mission 7 airbase follow-up

Additive airbase dressing only (nothing removed): runway edge
markers/lamps, threshold bars and tyre marks, taxiway centreline,
snow drifts and frozen puddles, hangar door ribs/lit windows/roof
ribs/red-star signs, sandbag revetments and camouflage nets for the
parked fighters, ground equipment around the player's Yak (ladder,
tool cart, chocks, oil stains), AA shield/twin barrels/ammo,
control-tower mullions/railing/stairs/antenna/red flag,
barracks/command lit windows/chimneys/woodpile/notice board, fuel
pump/hose/warning sign/drum rims, telephone line with sagging wires,
perimeter fence wire/gate, barrage balloons and distant flak.
385 detail pieces are merged into MultiMesh batches by material so
they add only a handful of draw calls; all dressing is render-only
and outside the runway/taxi path.

Tests: mission7_check 16/16 on Godot 4.8 and 4.7.2 (includes the
new airbase-detail count check; takeoff, dogfight, landing and
unlock behaviour unchanged). Screenshots captured under Xvfb
software rendering (not UHD 620).
