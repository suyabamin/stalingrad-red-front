# Phase 49 — Smoothness + Visible Graphics (owner: lagging, blocky)

Owner verdict on Phase 48: lagging/not smooth, graphics not upgraded,
blocky roadblocks. Fixes, Medium (UHD 620 tier) first:

- Pixel ratio 1.15 -> 1.0 native (32% fewer pixels, sharper not blurrier);
  Low 0.85, High 1.25. Wider static merge band 72 -> 128 (fewer draws).
- Shadow map updates every 2nd frame on Medium (sun is static;
  moving shadows still refresh at half rate).
- Light pruning: Medium keeps sun + hemisphere + 2 fire points
  (was sun+bounce+rim+mission bounce+several points taxing every
  standard material). High keeps the full rig.
- Overdraw: height-fog layers 3 -> 2, rain 360 -> 270 max, rain CPU
  update only over the drawn range. optimizeStaticScene() now
  actually runs (it was commented out): small/distant decor no
  longer casts shadows.
- Visible: flat tan sandbag boxes replaced everywhere by stacked
  rounded sandbag walls with plank cap + stakes (same colliders);
  sun +12% / hemisphere -14% for shadow contrast; ground texture
  features larger (repeat 36x44 -> 20x24) with stronger normals;
  road texture denser.

Honest limits: UHD 620 FPS still NOT MEASURED — owner PC decides.
Screenshot evidence: sandbox SwiftShader spawn view (not hardware).
