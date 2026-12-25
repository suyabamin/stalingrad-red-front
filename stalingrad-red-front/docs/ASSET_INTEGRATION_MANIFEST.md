# Asset Integration Manifest
Derived files in assets/library/derived/integrated/ (originals untouched in incoming_downloads).
Optimization: Draco 1.5M-tri models decimated; UV texture path scrambled after welding, so tank-battle set uses vertex colors sampled from original 4K baseColor (10k-58k tris, 0.26-1.5 MB each). Sentinel/MP40/panzergrenadier: decimated, textures <=1024 JPEG.
Placement (scripts/environment/integrated_assets.gd), beside existing routes with collision, visibility range 72m:
- Mission 1: T-34, rubble, barrel-fire, lamppost, brick wall
- Mission 2: car wreck, brick wall, rubble, lamppost, barrel-fire
- Mission 3: brick wall, barrel-fire, rubble
- Mission 4: Panzer IV, rubble, pillbox, brick wall, barrel-fire
- Mission 5: T-34, Panzer IV, pillbox, rubble, car wreck
- Mission 6: pillbox, T-34, red-star sentinel, rubble, barrel-fire, brick wall
Existing layouts/objectives/spawns/navigation unchanged.
Aircraft fix: vintage fighter model nose is +Z; loader now rotates PI so nose aligns with velocity (-Z forward). Verified nose-velocity dot > 0.9 and side-profile screenshot.
