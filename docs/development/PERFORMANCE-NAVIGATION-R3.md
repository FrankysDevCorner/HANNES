# Private performance experiment R3 (based on 1.9.2 Performance R2)

Not a public release. The project format, terrain algorithms, exports,
QuickJS runtime, cache budget, and R1 opt-in cancellation preference are
unchanged.

## Data changes versus presentation changes

The editor now routes view-only events through `refreshGraphView(reason)`.
The selected main terrain result (or a settled unavailable/error result)
is retained across view changes. Real data changes still use `evaluate()`;
the existing engine dependency fingerprints determine which ancestor results
remain valid.

| Trigger | Policy |
| --- | --- |
| Enter/leave a group or navigate its breadcrumbs | Retain main terrain; restore cached view results or request only missing visible previews |
| Open/close inline preview or change vector visualization | Retain main; request only missing preview jobs |
| Open or select Before/After comparison | Retain main; request visible comparison jobs only when missing |
| Rename a node | Refresh display labels without invalidating main |
| Select Settlement, enter/exit 3D local editing | Retain main; request necessary local surface or diagnostic |
| Move nodes, pan, zoom, ordinary node selection | Existing UI-only behavior |
| Change selected Terrain Output | Evaluate the newly selected output |
| Edit parameters, bypass, connect/disconnect, insert/remove or modify nodes/groups, commit studio/placement changes | Normal data evaluation |
| Undo/redo, load/import/reset | Conservative data evaluation; history can restore actual graph changes |

Reviewed editor and viewer `evaluate()` call sites. Specialized inspector
diagnostics (material-channel lookup, spline previews), draft studio previews,
connection validation and exports keep their existing separate calculation
paths. They may perform required independent work; this change does not
rewrite their algorithms. Some local editing previews still require evaluating
the local terrain branch even if the main graph can be retained.

## In-flight navigation

A view event during a live main calculation does not cancel or requeue it.
Only the latest requested view is refreshed once the main result arrives.
The departed scope's preview results are not applied to the new DOM. A real
data edit still supersedes an obsolete request under the existing scheduler.

## Bounded view cache

Keep at most six recently-used scope occurrences, keyed by instance path and
scope object. Store inline preview canvases and resolution diagnostics plus
compact 256² Before/After pixel images, not additional full-size heightfields.
Comparison choices are retained per visited scope. Hidden comparison panels
do not dispatch comparison work. Reopening a valid comparison restores pixels.
Actual data edits invalidate comparison snapshots and other scopes; ordinary
current-scope previews still use dependency signatures. Context-sensitive
previews can be retained for unchanged view navigation, but are invalidated
on data changes. Evicted or first-visit previews may require computation.

## Practical test

1. Load a terrain with a Subgroup. Wait for the main 3D terrain to finish.
2. Enter/leave the group several times without changing any parameter.
   The 3D result remains the same object. With no missing visible previews,
   there should be zero new worker requests.
3. Open an inline preview inside the group, leave and return. The completed
   preview is retained while its scope is resident.
4. Edit a parameter inside the group and navigate back while the worker runs.
   The edited main terrain should finish once, not start again.
5. Show the Before/After panel. It computes its own missing views without
   recalculating the main terrain. Hide and reopen it to check image retention.
6. R1's experimental cancellation preference remains under App → Performance.
   Single synchronous operations remain atomic.

## Verification

- 206 required engine tests, including a byte-identical QuickJS rebuild.
- Eight deployment tests and both distribution package checks passed.
- New real Chromium browser smoke test instruments actual worker messages:
  group enter/leave = zero batches after main is ready; first open of a
  missing preview = one preview job; return to its existing scope = zero
  batches; actual parameter edit + rapid navigation = one main job;
  showing Before/After = only its two jobs; reopening valid comparison =
  zero batches. The unchanged main result retains object identity.
- Full browser inventory is 67 smoke cases. Private acceptance uses targeted
  browser cases, not a complete hosted CI run.
- Four additional Chromium regression cases passed: inline preview scheduling,
  resolution readouts, nested group terrain tools, and Settlement diagnostics
  without an output and after parameter changes.
