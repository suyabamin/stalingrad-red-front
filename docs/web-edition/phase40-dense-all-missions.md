# Phase 40 — Dense Environment, All Missions

Owner: "make this type of environment all over the game, for all
mission" (after the Phase 39 big visual pass screenshot).

The Phase 39 dense ruin layer (broken facades with window holes,
sandbag lines, rubble mounds, leaning beams, accent banners,
sagging wires, big gun + hands, blue sky) already ran in every
mission, but with one identical recipe. Phase 40 gives each
mission its own recipe in `bigVisualProfile`:

- M1 river — low wide warehouse facades, teal banners, more beams
- M2 streets — tallest apartment facades, red banners, most wires
- M3 house — house-block facades, green banners
- M4 factory — factory-hall facades, orange banners, ash caps
- M5 encirclement — low snow walls, white snow caps on sandbags
  and mounds, most sandbag lines, fewest wires
- M6 final — ash summit, most/tallest red banners, dark ash caps
- M7 pavlov — square blocks, green banners

Plus a backdrop row in every mission: a taller second rank of
ruined blocks behind the eye-level facades, so no street ends in
empty sky. All built before the static merge (batched), edges
only, route centre and objectives clear. Gun/hands/sky from
Phase 39 are shared by all missions already.

Evidence: tests 218/218, default build + audit 0 FAIL / 1 WARN,
release-safe build + audit 0 FAIL / 0 WARN. Screenshots per
mission in `workspace/your_files/stalingrad-web/phase40/`
(SwiftShader software rendering — real UHD 620 FPS and manual
playthrough NOT MEASURED, owner PC pending).
