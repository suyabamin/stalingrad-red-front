# Asset Reuse, Conversion, and Provenance Policy

## Non-negotiable preservation

The existing repository asset folders are canonical source material. Muse must not move, rename, delete, overwrite, reorganize, or bulk-reformat them.

Do not create a second copy of the entire asset library. Reuse only what is necessary.

## Asset intake workflow

For every candidate:
1. Identify exact source path.
2. Identify file type, dimensions, polygon count, texture sizes, skeleton, clips, and dependencies where feasible.
3. Determine license and attribution requirements from the asset's actual source and item-level license.
4. Record whether commercial use, modification, redistribution, and web delivery are permitted.
5. Check for missing textures, broken references, scale/orientation issues, unsupported materials, and excessive complexity.
6. Make a derived web copy only after approval/clearance.
7. Validate in a small isolated Three.js test scene before mission integration.

## Required manifest

Maintain `web/public/assets/ASSET_MANIFEST.md` or a structured manifest with:
- asset ID;
- source repository path;
- derived web path;
- creator/source URL;
- license and evidence location;
- attribution text;
- modification/conversion details;
- source and output SHA-256;
- dimensions/triangles/texture memory estimate;
- skeleton and animation details;
- status: `APPROVED`, `CONDITIONAL`, `HOLD`, `REJECTED`, or `UNKNOWN`;
- intended usage.

Unknown license means HOLD. Do not publish it.

## Conversion rules

- Never overwrite originals.
- Prefer reproducible scripts and documented conversion settings.
- Keep textures at appropriate resolutions; do not assume 4K is required.
- Use compressed textures and geometry only after visual comparison.
- Preserve animation clips and bone names when required.
- Create simplified collision meshes separately from visual meshes.
- Keep a rollback path to the source asset.

## Existing project-specific cautions

Previously inspected candidates include a German soldier FBX, Mosin-Nagant GLB, first-person arms FBX, and a static PPSH candidate. Prior reports noted missing/unclear animation clips, texture binding issues, and unresolved item-level licensing. These are leads only, not blanket approval. Re-inspect the actual current files and latest reports before use.

Do not assume a pack-level license automatically covers every file in a pack.

## Google map imagery

Do not scrape Google Maps tiles, extract map imagery, remove attribution, or bake Google satellite imagery into game textures. Use Google Maps Platform through its approved API/display mechanisms and follow current terms, attribution, caching, and billing requirements. Build original game terrain/buildings from independently created assets and properly licensed source material.
