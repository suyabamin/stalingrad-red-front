# Il-2 Cockpit Asset Audit

Date: 2026-12-27. Base: remote main `08b9b231a` ("added cocpit").

## Soviet aircraft model — is it an Il-2?

- Original: `assets/models/aircraft/soviet/wwii_soviet_plane_with_interior.glb`
  (12 MB, 69 nodes, 11 meshes, 7 materials, 14 images, 0 animations,
  ~39,672 triangles). Node names include a pilot rig (`metarig`,
  `AvionConPiloto.fbx` = "plane with pilot") and meshes named `Interior`,
  `Glass`, `Cables`, `Helix` (propeller).
- Derived in game: `assets/library/derived/aircraft/soviet_fighter.glb`
  (5.0 MB, 9 meshes, ~35,856 triangles), scaled to ~10 m wingspan.
- **Identity verdict:** a real Il-2 spans 14.6 m and is 11.6 m long; this
  model at its in-game scale is ~10 m span — Yak-1/LaGG-3 fighter size.
  Nothing in the file names it Il-2. It is treated in game as the player's
  Soviet fighter; the new cockpit is Il-2-*inspired* as requested, fitted
  to this airframe. Exterior model preserved unchanged.
- Cockpit geometry already present: yes — an `Interior` mesh and pilot
  figure exist, but no readable instrument panel/gauges. In cockpit view
  the interior mesh is hidden (it blocked the panel) and replaced by the
  new original cockpit; external view still shows it.
- License: UNKNOWN (no license file) — verify/replace before commercial
  publication, as recorded in `docs/AIRCRAFT_ASSET_INVENTORY.md`.

## Reference mod archive

`assets/library/incoming_downloads/reference_only/yak_lagg_la5_cockpit_mod/`
contains `Yak1 Lagg3 La5  4K Cockpits.zip` (68 MB, 27 entries). Listing
inspected only: it holds `.dds` cockpit/instrument **textures** for the
original IL-2 simulator (`yak1s69_c.dds`, `lagg3s29_c.dds`, `la5_c.dds`,
`instr_rus.dds`, etc.). There is **no 3D mesh** and **no license file**
granting reuse in this project.

**Decision:** reference only. No texture from the archive was copied,
extracted into the game, or redistributed. The cockpit below is original
primitive geometry with original materials/labels.

## What had to be created

Readable instrument panel with named live gauges, gunsight, moving
stick/pedals/throttle, seat/harness, canopy frame/windscreen, compass,
warning lamps, head-look camera, fuel burn + engine temperature state.
