# Phase 25 — Ground depth & terrain

Goal: the ground stops reading as one flat tinted plane. Each
battlefield now has a distinct surface recipe, terrain relief at the
edges, rubble silhouettes and contact shadows grounding the props.

- Material distinction (`groundProfile` in `graphics.ts`, pure data):
  - River: wet dark mud (low-roughness sheen) + rubble + ash
  - Streets / Pavlov: cracked-concrete pavement slabs + rubble + ash
  - House: concrete + rubble + ash (flattest relief, interior)
  - Factory: most concrete, ash, rubble, mud
  - Encirclement: snow drifts (half-sunk domes) + churned mud + rubble
  - Final: ash + rubble + mud on burned ground
  Base ground texture/normal scale/roughness also per theme
  (stronger normals 1.25–1.45, snow softer 0.7).
- Terrain relief: ground plane is segmented and undulates outside
  the play corridor (|x|>15, amplitude per theme 0.18–0.85 m);
  the corridor stays flat so colliders/props never float.
- Rubble silhouettes: instanced angular mounds (22/42/64 by quality)
  along both edges, cast shadows, settled half into the ground.
- Pavement: instanced concrete slabs with gaps and slight settling
  tilt beside the street + curb strips (streets/pavlov/factory/house).
- Contact shadows: radial-gradient discs (38/72/110 by quality, one
  instanced draw) under the scatter band, on top of Phase 24 scorch.
- No floating props: burnt beams lowered to the surface, instanced
  rubble chunks now sit at `groundedY(height)` (settled, never
  hovering), all new patches/mounds/slabs/drifts use the same helper.
- Performance: every addition is one InstancedMesh per kind
  (≤7 extra draw calls per mission: ≤4 patch kinds + mounds +
  contact + curbs merged into static boxes are not used here);
  counts quality-scaled. Draw calls measured in bench view
  (SwiftShader) — see report; UHD 620 FPS still NOT MEASURED.
- `?pitch=-0.38` URL param added for low-angle screenshot/testing.
- Tests: phase25.test.ts (5 new). Both builds + release audits run.
