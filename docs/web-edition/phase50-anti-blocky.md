# Phase 50 — Visual Quality Restoration / Anti-Blockiness

Owner: lagging, graphics not upgraded, blocky. Root causes found:
Medium anisotropy 4 (grazing-angle blur), 256px grunge stretched
over whole facades, flat box silhouettes, implicit texture
filtering. Fixes (cheap on UHD 620, pixel ratio stays 1.0 Medium):

- Anisotropy Low 4 / Medium 8 / High 16 (hardware-capped).
- Grunge 256 -> 512, finer speckle/stains, repeat 3.
- Explicit trilinear mipmaps + linear mag filter on grunge and
  Poly Haven textures; sRGB output explicit; MSAA Medium/High.
- Facade trim: big flat walls get plinth, cornice and pilasters
  (merged static geometry, colliders unchanged, off on Low).
- Bench JSON adds longFrames50 (frame-pacing evidence; p99 and
  1% low already reported).

Honest limits: UHD 620 FPS/manual NOT MEASURED — owner compares
Phase 49 vs 50 same PC/browser/quality. Bangla checklist: sharper
ground/walls? less blocky buildings? smoother camera? stutter?
