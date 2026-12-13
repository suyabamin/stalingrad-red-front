# Mosin Bolt Animation Report

**Milestone:** Phase 3 Recovery — Step 5  
**Status:** **BLOCKED — source geometry is not independently articulated**

## Source hierarchy audit

`assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly.glb` has a node chain ending in `MosinNagant_Mosin_0`. That mesh node references one mesh resource with one primitive. No bolt handle, bolt body, receiver, magazine, or other weapon component appears as an independently transformable node. The GLB contains no skeleton or weapon animation tracks. The Step 4 scene instantiates the source GLB as one rifle object.

This means moving the GLB root would move and distort the complete rifle. It cannot satisfy bolt lift, rearward travel, forward return, or handle lock while preserving the receiver and stock in place.

## Separation status

No derived mesh parts were created. Triangle-region extraction from the combined primitive has not been validated against the bolt silhouette and receiver overlap, so no proxy geometry is presented as the actual bolt. Original source assets remain untouched.

## Required bolt tracks after geometry separation

The separated bolt assembly should pivot around its verified handle lift axis, rotate to unlock, translate along the bore axis to the rear stop, translate forward after loading, then rotate down into the locked state. The pivot, axis, stops, and rest transform must be measured from the separated mesh in the imported scene before authoring animation keys.

The receiver and stock must stay fixed relative to the viewmodel throughout. The reload controller should restore the bolt, rifle, and arm transforms from cached ready transforms after every cycle, then measure final positional and rotational deviations across at least five full cycles.

## Verification status

No bolt animation track, rendered bolt state, Step 5 frame, or repeated-cycle result exists. Bolt animation acceptance is not met.
