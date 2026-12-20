# Private performance experiment R2 (based on 1.9.2 Performance R1)

No public release. The experimental R1 cancellation preference is unchanged
(default off). The graph evaluation algorithms, project format, export behavior
and QuickJS runtime remain unchanged.

## Why this change

Both opening and closing an inline node preview previously invoked the full
editor evaluation path, including the main output and Before/After comparison.
The status always said "Calculating previews and main graph", irrespective of
the actual work. Warm cache hits did not prevent unnecessary jobs or result
transfers.

## Try it

1. Open a simple finished terrain with at least one generator and a connected
   Terrain Output. Wait until the graph header reports Ready.
2. Open one inline node preview. The completed main terrain and comparison
   images remain in place. Only the required preview branch is requested;
   unaffected upstream cache entries are reused when still resident.
3. Close that preview. If no other preview needs refreshing, no worker job is sent.
4. Change an actual node parameter. Observe the graph header: the current job
   phase and, when a non-cached ordinary node is executing, its label.
   A queued replacement says it is waiting for the previous task.
5. The R1 cancellation option remains under Settings → App → Performance.

## Limits

- Preview-only scheduling requires a valid completed main output, a matching
  graph scope and no active local terrain editing tool. Otherwise the existing
  evaluation path is used to avoid dropping necessary work.
- Context-sensitive/volatile previews retain the existing conservative refresh
  policy. A cold or evicted cache can require recomputing the preview's ancestors.
- Progress is a job ordinal and actual outer node label, not a percent or an ETA.
  Nested operations and script jobs are reported by their outer phase;
  the synchronous no-worker fallback cannot offer live painting.
- Individual synchronous nodes still cannot be interrupted mid-operation.
- UI smoke coverage is included in the required test inventory. The local
  Chromium executable is unavailable, so practical browser acceptance remains
  outstanding.
