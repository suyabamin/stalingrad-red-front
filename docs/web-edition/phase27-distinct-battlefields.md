# Phase 27 — Six distinct battlefields (architecture + landmarks)

Owner feedback (again): all mission environments looked the same.
Phase 26 separated tint/ground/signature props; Phase 27 separates
the built form itself — architecture composition, skyline silhouette
profile, roofline and one readable landmark per battlefield:

| Mission | Composition | Roofline | Landmark |
|---|---|---|---|
| 1 River | low horizontal riverfront sheds | shed | grain silos + harbour crane |
| 2 Streets | tall varied apartment facades | pitched (broken gables) | broken corner tower |
| 3 House | low surrounding ruined blocks | low parapet | church spire + dome |
| 4 Factory | long factory halls | sawtooth | chimney cluster + water tower |
| 5 Encirclement | sparse izba huts, open horizon | hut gable | low steppe hills + dead trees |
| 6 Final | terraced summit walls rising | terrace | summit obelisk + flag mast |
| 7 Pavlov | uniform square blocks | uniform parapet | square clock tower |

Implementation: pure data `ARCHITECTURE` in `web/src/game/graphics.ts`
(unit-tested: unique landmark/composition/profile, steppe low,
streets tall, final terraces rising, setback >= 23 m). `Game.ts`
`addArchitecture()` builds side rows as merged static boxes (window
rhythm only on windowed building types) plus a few landmark
primitives, all outside the play corridor, no colliders, routes and
objectives untouched. No new assets or licences; release-safe build
unchanged in inventory.

Evidence: tests, both builds + audits, headless screenshots
`workspace/your_files/stalingrad-web/phase27/mission1..7.png`
(SwiftShader software rendering — not UHD 620 FPS).
Manual PC playthrough + UHD 620 FPS still NOT MEASURED.
