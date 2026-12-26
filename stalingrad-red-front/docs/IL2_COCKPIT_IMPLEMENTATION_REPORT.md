# Il-2 Cockpit Implementation Report

## Built (original geometry, `scripts/air/il2_cockpit.gd`)

Armoured tub + sills, coaming, seat/armoured back/headrest/harness,
instrument panel, side consoles + placards, canopy frame + windscreen +
mirror, PBP-1-style reflector gunsight (ring + dot, aligned with the
forward fire direction), compass with rotating card, 3 warning lamps.

## Functional (real flight values, no fake gauges)

- Gauges with tick marks + labels: **KM/H** airspeed, **HORIZON**
  (bank needle + horizon ball pitch/bank), **ALT M** altimeter (per
  1000 m), **RPM**, **TEMP C** engine temperature, **FUEL**,
  **VARIO** variometer, **AMMO**.
- New flight state: fuel burns with throttle (engine dies at empty,
  radio warning), engine temperature rises/cools with throttle.
- Control stick moves with pitch/roll input, rudder pedals with yaw,
  throttle lever with throttle. Compass card rotates with heading.
- Pilot camera raised to see panel + nose + gunsight; **hold right
  mouse** to look around the cockpit (limited yaw/pitch), release to
  fly with mouse again. HUD now shows FUEL %.
- Model interior mesh hidden in cockpit view only; exterior unchanged.

## Reference textures

None reused. The Yak/LaGG/La-5 archive is DDS textures with no reuse
license; it was listing-inspected only (see audit doc).

## Tests (actual)

- `il2_cockpit_check` **17/17** Godot 4.8 and 4.7.2 headless: cockpit
  built, 8 named gauges, stick/pedals/throttle, fuel burn, temp rise,
  needle/stick/pedal/lever response, cockpit camera current.
- Mission 7 regression **15/15** Godot 4.8.
- Screenshot: `il2_cockpit.png` (sandbox software rendering; FPS number
  is not the PC's UHD 620).

## Limitations

- Airframe is ~10 m-span Soviet fighter, not a true-scale Il-2 (14.6 m);
  cockpit is Il-2-inspired and fitted to it. No rear gunner position.
- Gauges are stylised dials with English labels, not exact Il-2 panel
  layout (unverifiable from the reference archive listing).
- Manual play / real UHD 620 FPS: PC only, not measured here.
- Aircraft model license UNKNOWN; reference mod not redistributed.
