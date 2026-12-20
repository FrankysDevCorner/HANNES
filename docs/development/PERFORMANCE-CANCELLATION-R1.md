# Private performance experiment R1 (based on 1.9.2 Stable)

Not a public release. The released version, project format, resolution policy,
export behavior and QuickJS runtime are unchanged.

## Try it

1. Open Settings → App → Performance.
2. Enable **Cancel outdated calculations (experimental)**. Default is off.
3. Edit a downstream node in a high-resolution terrain graph, then edit it
   again while the first evaluation is running. The newest committed edit wins.
4. Use the existing Performance button/Task Monitor to inspect cache hits.
   The cache budget starts at 256 MiB; choose a larger budget only if the
   machine has sufficient available memory. A 2048² Float32 heightfield
   alone takes 16 MiB, a 4096² heightfield 64 MiB.
5. Turn the option off to compare the original scheduler behavior.

## Scope and limitations

- Device-local opt-in, persistent in normal browser storage.
- Preserve the single-flight scheduler, validity checks and its newest-only
  pending slot. A superseded worker request is acknowledged before the
  next one starts. It does not update the UI.
- Both paths share the same graph engine and cache fingerprints. Fully
  validated node results remain in the existing bounded LRU worker cache.
  Cancellation never terminates the worker or publishes partial data.
- The worker yields to messages between completed nodes (time-sliced)
  and between jobs. Individual synchronous node operations, nested World /
  Seamless operations, graph preparation and transfer already in progress
  remain atomic; these cannot be interrupted mid-operation in R1.
- The existing memory budget may evict results; large or volatile script
  results may not be retained. Changing upstream dependencies or the actual
  required resolution correctly invalidates the affected cache.
- Script permission and isolation behavior is unchanged; explicit script
  cancellation remains supported. The no-worker fallback stays synchronous.
- Exports and the standalone benchmark path keep their existing behavior.

The experiment does not claim that a single heavy node becomes faster.
Its benefit is avoiding obsolete remaining work while retaining warm,
valid cache entries.

## Local check

A synthetic 2048² Noise → Remap → Output graph was evaluated with the
cooperative path. After changing only Remap, the Noise stage was a cache hit,
the two downstream stages were misses and the resulting raster matched the
uncached synchronous reference sample for sample. The measured warm evaluation
took about 254 ms; the uncached synchronous reference about 1009 ms (one run,
not a performance guarantee or a measurement of cancellation speedup).

The six new targeted engine tests passed, including a real worker-thread
protocol test. Offline deployment checks and both distribution builds passed.
The new browser preference smoke test is inventoried, but Chromium could not
start in this execution environment because its browser executable is missing.

Full engine quality gate: **200 required tests passed**, including a
byte-identical QuickJS rebuild. The browser test is not counted as passed.
