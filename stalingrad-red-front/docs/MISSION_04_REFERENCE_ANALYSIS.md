# Mission 04 Factory District — Reference Analysis

Date: 2026-12-25

## Reference image discovery

The user pushed reference images to GitHub (commit `3cb8d36`
"added image", parent `19d0439`). **8 images were discovered and
visually inspected** in `docs/reference_images/` — not 11 as first
stated. No night-battlefield image and no modular asset sheet were
among them. Original filenames preserved; images were not renamed,
modified, or placed in the game as billboards.

| Reference ID | Original Filename | Detected Environment | Visual Characteristics | Planned Game Usage |
|---|---|---|---|---|
| REF-01 | Gemini_Generated_Image_480bb7e8e1a38e80.jpeg | Main factory district overview (aerial) | Red-brick halls, broken + intact chimneys, blast furnaces, silos, rail lines with locomotive/wagons, Volga behind, black smoke columns | Overall level composition + distant skyline (silos, blast furnace, Volga plane, chimney smoke) |
| REF-02 | Gemini_Generated_Image_02d505db36eb7c7c.jpeg | Factory exterior (ground) | 3-storey brick facade, shattered window grids, collapsed roof bay exposing trusses, rusted double gate doors, shell hole, broken chimney pair, rail tracks + mine cart foreground, sandbags/hedgehogs | Gate wall + towers, open rusted doors, shell hole, broken/tall chimney pair, mine cart |
| REF-03 | Gemini_Generated_Image_0351e243fbccea95.jpeg | Production hall interior | Steel lattice columns/trusses, skylight roof holes, overhead gantry crane with hook, presses/furnaces, pipes, freight wagons inside hall, burning barrels, sandbag cover | Hall shell, pillars, trusses + broken slabs, gantry crane, machinery rows, conveyor, flat wagon, burning barrels, catwalk |
| REF-04 | Gemini_Generated_Image_6ba5e8ee11ad2076.jpeg | Industrial street | Brick facades both sides, overhead pipe bridge, rail track down street, wrecked + canvas trucks, distant tank, log pile, sandbags, power poles/lamps, puddles | Street facades, pipe bridge, burned truck, canvas truck, log pile, barricade, lamps |
| REF-05 | Gemini_Generated_Image_88e702d7f6d98706.jpeg | Soviet defensive frontline | Log-revetted trench, sandbag parapets, wheeled Maxim MG, log-roof dugout entrance, ammo crates, barbed wire + hedgehogs, ruined factory + chimneys behind | Spawn frontline: parapets, log revetment, Maxim MG, dugout with log roof, medical/radio posts, wire |
| REF-06 | Gemini_Generated_Image_53cfc8992b7aa467.jpeg | Factory courtyard | Enclosed brick courtyard, broken gable hall, T-34 wreck centre, truck, green ammo crates, crater, sandbags, chimney | Courtyard zone: procedural T-34 wreck, ammo crates, sandbags, crater, water tower |
| REF-07 | Gemini_Generated_Image_c5aa79dddb348f0e.jpeg | Underground bunker interior | Concrete corridor, ceiling pipes/cables, caged lamps, command room with map + red flag + table, ammo crates, sandbags, stairs, Cyrillic signs | Bunker strongpoint + open command-room alcove (table, map, red flag, lamp, pipes, "СКЛАД Б/П" sign) |
| REF-08 | Gemini_Generated_Image_e031615dd8fec522.jpeg | Distant industrial skyline | City-wide chimneys with smoke, blast furnaces, silos, rail lines, Volga with barges, aircraft silhouettes, overcast | Skyline blocks/chimneys/smoke, silos, blast furnace, Volga plane |

Common art direction extracted: red/factory brick, shattered dark
window grids, collapsed roofs with exposed steel trusses, rusted
metal, sandbag/log defenses, rail infrastructure through the
district, grey overcast + black smoke, warm fire accents.

## Implemented connected district

One connected playable route along the existing Mission 4 objective
line (spawn z=26 → rally z=-104), real 3D geometry in
`scripts/environment/factory_district.gd` (original procedural
geometry, shared Poly Haven CC0-textured materials, static-batched):

1. **Soviet frontline** (REF-05) z 22..6 — parapets, log revetment,
   Maxim MG, dugout, medical post, radio mast, barbed wire.
2. **Industrial street** (REF-04) z 6..-22 — facades, pipe bridge,
   burned/canvas trucks, log pile, barricade, lamps.
3. **Factory exterior + courtyard** (REF-02/06) z -22..-34 — gate
   wall/towers, rusted doors, shell hole, chimney pair, T-34 wreck,
   ammo crates, water tower.
4. **Production hall interior** (REF-03) z -34..-74 — walls,
   clerestory windows, pillars, trusses, broken roof, machinery,
   conveyor, gantry crane, catwalk, furnace, flat wagon, burning
   barrels.
5. **Railway yard** (REF-01/03) z -74..-96 — two track pairs, three
   freight wagons, loading platform, signal gantry, buffer stops.
6. **Bunker strongpoint** (REF-07) z -96..-112 — earth-covered
   bunker, firing slit, entrance trench, MG nest, hedgehogs,
   command-room alcove.
7. **Distant skyline** (REF-01/08) — factory blocks, chimneys +
   smoke, silos, blast furnace, pipe bridge, Volga plane.

## Integration, performance, verification

- Reuses existing player/weapons/enemy/navigation/objective/
  checkpoint systems; mission_04 objectives/encounters unchanged.
- `scripts/testing/mission4_factory_check.gd`: 28/28 pass on Godot
  4.8 and 4.7.2 — all zones present, triggers intact, central route
  physics-ray clear spawn→rally, geometry 570 boxes → 154 static
  batches (40 m cells). Phase 4 regression 63/63.
- Screenshots per zone captured in-engine (frontline, street/gate,
  courtyard, hall, railway, bunker).
- No new downloaded assets; licenses unchanged
  (`docs/ASSET_LICENSE_AUDIT.md`). Reference images are user-supplied
  generated art used as visual reference only.
- UHD 620 real FPS: not measured (owner PC required) — not claimed.
- Status: IMPLEMENTED + headless/screenshot VERIFIED; manual play
  PARTIALLY VERIFIED pending owner test. Not pushed (per prompt).
