# Six-Mission Campaign Design Framework

## Campaign principles

The Web Edition should preserve the established six-mission campaign concept but must not blindly invent historical claims. The game is a fictional single-player FPS set against the historical backdrop of the Battle of Stalingrad.

Each mission needs:
- historical context dossier;
- real-world geographic anchor and confidence;
- player-facing briefing;
- gameplay objective chain;
- level blockout;
- encounter design;
- navigation landmarks;
- audio/visual atmosphere plan;
- completion/failure/restart conditions;
- accessibility and performance notes;
- test plan.

## Mission sequence

### Mission 01 — Across the Volga
Design anchor: river-crossing/arrival atmosphere and transition into the city.
Research: Volga relationship, relevant historical crossing context, period geography. Do not invent exact crossing coordinates or claim a specific unit's route without evidence.
Gameplay: onboarding, traversal, first combat tutorial, mission objective progression.

### Mission 02 — The Ruined Streets
Design anchor: damaged urban environment and street-to-street navigation.
Research: historically appropriate urban morphology and documented wartime damage context.
Gameplay: navigation, cover, squad-scale encounters, environmental storytelling.

### Mission 03 — House of Resistance
Design anchor: contested residential/defensive building environment.
Research: verify whether any named building or story inspiration is historically documented before using it.
Gameplay: multi-room objective design, vertical navigation, close-quarters combat. Any invented building must be labelled fictional.

### Mission 04 — Factory District
Design anchor: industrial landscape.
Research: verify the relevant industrial sites, historical names, and period layouts.
Gameplay: large industrial spaces, machinery hazards only where safe and clearly fictionalized, combat and navigation.

### Mission 05 — Encirclement
Design anchor: broad historical context of Operation Uranus and the changing strategic situation.
Research: use reliable sources for broad context and dates. Do not invent a precise playable location or claim the player's fictional actions caused historical events.
Gameplay: changed battlefield state, mission progression, survival and extraction-style objectives.

### Mission 06 — The Final Stand
Design anchor: campaign conclusion in the devastated city.
Research: clearly distinguish documented historical outcome from the game's fictional protagonist narrative.
Gameplay: final objective chain, emotional closure, campaign result and credits.

## Mission data model

Each mission definition should include:
- stable mission ID and title;
- historical context label and citations;
- location dossier reference;
- scene/asset manifest;
- spawn and checkpoint data;
- objective definitions;
- encounter definitions;
- audio/ambience profile;
- navigation landmarks;
- completion/failure logic;
- performance budget;
- QA evidence links.

## Objective design

Objectives should be authored as data rather than hardcoded into a single mission manager. Support:
- location/interaction objectives;
- encounter-cleared gates;
- ordered and optional objectives;
- checkpoint/restart;
- objective HUD updates;
- mission completion and failure.

Avoid making mission completion depend on enemies that can become unreachable or fail to spawn. Add timeouts and diagnostic logs without silently auto-completing objectives.

## Combat and historical framing

The game may contain fictional combat gameplay. Do not present fabricated tactical sequences, exact real-world attack timing, or invented individual actions as historical fact. Keep fictional encounter composition and AI behaviour as game design rather than claims about real events.

## Acceptance

A mission is not accepted until:
- location research is reviewed;
- level is traversable;
- objective progression works;
- encounter logic is verified;
- audio and visual assets are loaded correctly;
- browser performance is measured;
- owner has reviewed the playable build.
