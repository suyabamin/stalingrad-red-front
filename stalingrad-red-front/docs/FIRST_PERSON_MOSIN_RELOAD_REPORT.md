# First-Person Mosin Reload Report

**Milestone:** Phase 3 Recovery — Step 5  
**Status:** **PARTIAL / BLOCKED — reload prototype not implemented**

## Reload method

The Mosin-Nagant uses a five-round internal magazine. This prototype is intended to use a five-round stripper clip, with the rifle canted into a loading-friendly position, bolt opened, cartridges pressed into the receiver, clip removed, and bolt closed and locked. The internal magazine remains part of the rifle; there is no detachable magazine action.

No clip asset was located or created, and no ammunition interaction was implemented. A prototype clip should be a simple derived visual object attached to the left-hand presentation pose, then removed after the loading press.

## Intended animation timeline

No timings have been committed because the geometry and hand motion have not been implemented or evaluated. The required authored sequence remains:

1. Ready hold.
2. Rifle settles into reload preparation.
3. Right hand lifts and draws the bolt rearward.
4. Left hand presents and presses the stripper clip into the receiver.
5. Left hand removes the empty clip.
6. Right hand pushes the bolt forward and lowers the handle to lock.
7. Both hands return to the Step 4 grip and the rifle returns to its original ready transform.

## Transform measurements

The preserved Step 4 ready rifle transform in the controller is position `(0.125, -0.080, -0.500)` with Euler rotation `(2°, -2°, -2.5°)`. The existing controller's two-hand grip targets are at Mosin-local `(0.005, -0.052, 0.205)` for the right hand and `(-0.002, -0.022, -0.185)` for the left hand.

Step 4's existing ready/iron-sight repetition reported a maximum positional deviation of `0.000977 mm` over ten pose transitions in this run. No reload initial/final measurements exist. Reload cycles, maximum cumulative reload drift, invalid tracks, and animation completion time are **not measured**.

## Visual results and limitations

There are no Step 5 captures or video. The existing Step 4 ready frame is prior milestone evidence and cannot verify reload behavior. The GLB's single combined mesh prevents node-level bolt movement; no validated derived separation was made. Therefore this report does not claim moving bolt, clip loading, natural reload hand motion, or successful return from reload.
