# Phase 3 Intel UHD 620 Performance Report

## Current static asset budget — 2026-12-14

| Candidate | Static complexity evidence | Current runtime cost |
|---|---|---|
| Mosin source mesh | 28,041 triangles; one imported mesh/surface per Step 5A report | Not measured |
| First-person arms | Step 4 report identifies 8,152 triangles and 62 bones | Not measured |
| StG 44 pack node | GLTF children: 200 + 2,196 + 96 body triangles; separate magazine 140; total 2,632 | Not measured |
| PPSH pack node | Body 160 + 2,496; separate magazine 888; total 3,544 | Not measured |
| German soldier | Historical report identifies 49-bone rig; current source triangle count not established | Not measured |
| Firing prototype effects | Script creates eight CPU smoke particles plus muzzle flash/light/casing | No draw-call/frame-time sample |

Known Mosin-plus-arms viewmodel subtotal is approximately 36,193 source triangles, excluding effects. This is an inventory, not a performance result. Provisional planning limits: ≤30k triangles per first-person rifle, ≤10k for first-person arms, ≤50k per visible enemy. These are review targets only, not proven UHD 620 budgets. Mission environment/audio budgets still need measurement. Three 2048² RGBA8 Mosin maps estimate 48 MiB uncompressed base level before mipmaps; actual imported/GPU residency is unknown.

Godot 4.7.2 and the target machine were unavailable. No benchmark frames, memory, VRAM, draw calls, or frame-time distribution were collected. **Status: UNVERIFIED; no optimization or texture downgrade was made.**

## Objective

Measure the prepared asset scenes on Intel UHD 620 under Godot 4.7.2 Compatibility at 1280×720.

## Work performed

Recorded the target configuration from the request and checked whether the previously referenced engine executable was available. No benchmark scene or engine-based measurement was run.

## Exact files changed

This report only. No asset or benchmark script was modified.

## Technical evidence

Project settings select GL Compatibility and a 1280×720 viewport. The actual current machine/GPU identity and Godot executable could not be established in this environment. No frame-time samples, memory/VRAM readings, draw-call counts, or triangle totals were collected for the requested test matrix.

## Test commands and actual results

`where.exe Godot_v4.7.2-stable_win64_console.exe` and `where.exe godot`: neither executable found. The historical path under `C:\Users\HP\Downloads\Godot_v4.7.2-stable_win64.exe` did not exist. Benchmark status: **NOT RUN**.

## Known limitations and status

**Status: UNVERIFIED.** No median/P95/P99/max frame times, memory, VRAM, draw calls, or actual Intel UHD 620 results can be reported. Texture-memory estimates in prior documents are not FPS benchmarks.

## Next required action

On the target hardware, run a consistent warmed-up capture for the soldier, soldier plus StG 44, Mosin grip, bolt travel, reload, PPSH if accepted, and a combined diagnostic scene. Record renderer, resolution, camera/light setup, duration, frame-time distribution, memory, draw calls, triangles, and hardware identifier.

## Master prompt follow-up — static inventory only

The PPSH static prototype contains 3,544 triangles across three mesh nodes (7,094 accessor vertices), two factor-only materials, and no texture images; the local scene is not a target-hardware benchmark. No draw-call, memory, VRAM, frame-time, or Intel UHD 620 measurements were made. Existing Mosin and soldier asset size records remain static file/triangle inventory only. No quality reduction was performed.
