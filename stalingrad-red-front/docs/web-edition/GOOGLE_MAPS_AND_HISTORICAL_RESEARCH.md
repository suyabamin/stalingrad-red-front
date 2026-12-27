# Stalingrad Geography, Google Maps, and Historical Research Workflow

## Purpose

Use current Google Maps information to understand the real geography of present-day Volgograd (formerly Stalingrad), while using credible historical sources to reconstruct the 1942–1943 setting. A live map is a research/reference tool; it is not itself a historically accurate 1942 map.

## Geographic naming

- Historical city name: Stalingrad.
- Current city name: Volgograd, Russia.
- Record both historical and current place names where relevant.
- Do not assume modern streets, buildings, shorelines, rail alignments, or industrial footprints are identical to their wartime state.

## Google Maps use

Preferred uses:
- inspect broad city layout and the Volga River relationship;
- understand present-day terrain and urban geography;
- identify modern landmark locations for research;
- use Street View or other available map views for present-day visual context where available;
- create a developer-only research map with labelled candidate locations and notes.

Use the official Google Maps Platform APIs and follow their current terms. Do not scrape tiles, automate browser extraction, download/copy satellite tiles, remove attribution, or use map imagery as game textures. Do not assume map content may be cached or redistributed in a shipped game.

If a live map is displayed in the web application:
- use the supported Maps JavaScript API or another officially permitted embedding method;
- secure the browser API key with website/referrer restrictions;
- configure billing and quotas;
- display required attribution;
- document enabled APIs and cost controls;
- gracefully handle missing key, quota, network, and regional feature limitations.

The Google map should be a separate research/map UI layer. It must not be used as the Three.js game world renderer.

## Historical evidence workflow

For every proposed mission location:
1. Search for reliable historical sources: museum, archive, academic publication, official memorial/institution, reputable historical publisher, or primary document.
2. Record the source title, author/institution, publication date, URL, relevant page/section, and access date.
3. Separate current geographic observation from historical evidence.
4. Record confidence: `HIGH`, `MEDIUM`, `LOW`, or `UNVERIFIED`.
5. Record conflicting accounts and unresolved uncertainty.
6. Do not invent exact coordinates, building layouts, street names, unit positions, or chronology.
7. Obtain owner review before locking a mission's historical location.

## Location dossier schema

Each candidate location should have:
- `location_id`;
- historical name(s);
- current name(s);
- approximate coordinate or area polygon, only when source-backed;
- coordinate source and confidence;
- historical significance summary;
- evidence citations;
- modern-vs-historical differences;
- game adaptation notes;
- fictionalization label;
- license/usage notes for any imagery or 3D source.

## Historical accuracy labels

- `DOCUMENTED`: directly supported by reliable evidence.
- `INSPIRED`: plausible adaptation grounded in documented setting, but not a literal reconstruction.
- `FICTIONAL`: invented for gameplay.

The player-facing game should not imply that a fictional mission objective, soldier, dialogue, encounter, or exact building interior is historically documented.

## Mission geography design

Use real geography as a spatial anchor, then build an original game level:
- define a local coordinate origin;
- convert coordinates to local metres using a documented projection/transform;
- create an original blockout based on supported evidence;
- mark uncertain areas as approximation;
- build fictional interiors and combat spaces where evidence is unavailable;
- avoid reproducing current buildings as wartime buildings without evidence.

## Deliverables

- `docs/web-edition/research/LOCATION_REGISTER.md`
- `docs/web-edition/research/SOURCE_REGISTER.md`
- `docs/web-edition/research/MODERN_VS_HISTORICAL_NOTES.md`
- one dossier per mission.
- map screenshot/exports only where explicitly permitted by the applicable terms; otherwise store links, coordinates, notes, and citations rather than copied map imagery.
