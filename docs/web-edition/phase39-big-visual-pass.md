# Phase 39 — Big Visual Pass

Owner played the Web Edition and said "no change,,,as it was".
Phases 25–38 added small detail; this pass makes three big,
eye-level changes instead:

1. **Gun + hands** — viewmodel scale 0.72 → 0.92, hip angle shows
   the gun's side profile, real hands (palm, curled fingers, thumb,
   forearm + sleeve) grip forestock and grip on both real-model and
   procedural guns; procedural fallbacks gained round barrels, bolt,
   magazine, trigger guard, shroud slots; real models gained a sight
   post + bolt knob silhouette.
2. **Dense environment** — `addBigVisualPass`: broken facade walls
   with real window holes close to the street, sandbag lines, big
   rubble mounds, leaning burnt beams, accent-colour banners/posters
   per mission, sagging wires across the street. Built before the
   static merge, so it batches; edges only, route centre clear.
3. **Light + sky** — clear blue day sky per mission (was brown-grey),
   lighter fog pushed farther (fogFar 290–340) so distant buildings
   stay sharp, richer colour grade, smaller/fainter/higher clouds,
   darker ground tints so the street does not wash out.

Evidence: tests 214/214, default build + audit 0 FAIL / 1 WARN,
release-safe build + audit 0 FAIL / 0 WARN. Before/after screenshots
in `workspace/your_files/stalingrad-web/phase39/` (SwiftShader
software rendering; bench spawn view, ground texture still loading
in the sandbox shot — real UHD 620 FPS/manual play NOT MEASURED).
