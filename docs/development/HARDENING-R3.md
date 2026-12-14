# Private review · Script performance R3

Based on R2, with unchanged 1.5.1 labels and project format 3. This working copy is for local evaluation. R1 and R2 reports describe historical implementations. The build recipe below supersedes the R2 recipe.

## What changed

- Preview dispatch verifies the exact source snapshot first. The scheduled graph worker handles the batch, including regular siblings. An approved script runs in a disposable nested worker. A refused script does not prevent an independent sibling from finishing. A newer task cancels superseded work, and stale callbacks are ignored. Direct exports still use isolated workers with the same consent check.
- The graph cache reuses eligible upstream calculations. Precomputed script outputs and their transitive consumers are excluded. Results are recomputed even if the script text is identical. The direct export path does not share the editor's persistent preview cache.
- Only a compiled WebAssembly.Module is retained after a successful invocation. Each invocation gets its own worker, instance, memory and QuickJS context. The new worker checks its own WebAssembly policy before using cached code. When the module cannot be returned by structured clone, the result can still be returned without caching it. No browser-native script fallback was added.
- The common one-channel path avoids alias iteration and per-pixel multi-output checks. Each pixel still gets a distinct inputs object. Multi-channel validation is retained.
- The default time limit per script is 2,000 ms up to 1,048,576 pixels. Above that it scales linearly with pixel count up to a ceiling of 8,000 ms. Explicit caller timeouts retain the original validation and maximum of 30 seconds. No automatic retry. Large jobs can consume resources longer, especially in chains. The timeout cannot guarantee a successful result for arbitrarily expensive code.

## Validation

Local Linux, Node 24.24.0, Chromium 158.0.8127.0 headless, Python Playwright 1.62.0. No external deployment or repository changes.

| Suite | Passed |
| --- | ---: |
| Engine and naming | 97/97 |
| Browser smoke | 17/17 |
| Migration | 2/2 |
| Script approval and graph dispatch | 12/12 |
| Isolation and timeout policy | 9/9 |
| Total | 137/137 |

The additional checks cover mixed batches after refusal, changed parameter values through a downstream mirror, superseding an active nested worker, time thresholds and a policy change after the first compilation. Worker counts in the permission suite use uncached local worker script requests, covering direct and nested workers.

All 30 bundled examples were compared against R2 at 256² using a horizontal ramp, terrainB and gain 0.5. All 33 Float32 output channels were byte-identical. Additional 64² coverage is part of the isolation suite. These tests are not an independent security audit.

## Direct worker timing

Three calls per workload and resolution including worker creation and result copying. Medians in milliseconds. R2 direct timing comes from the R2 report, R3 from a new local run. The first R3 256² identity call took 148 ms, followed by 60.4 and 60.0 ms. Warm calls include both compilation reuse and normal browser caching.

| Resolution | Identity R2 | Identity R3 | Sine R2 | Sine R3 |
| --- | ---: | ---: | ---: | ---: |
| 256² | 190.6 | 60.4 | 157.8 | 67.7 |
| 512² | 327.3 | 140.5 | 367.0 | 202.1 |
| 1024² | 986.7 | 517.5 | 1147.9 | 653.3 |
| 2048² | 3 timeouts | 1945.1 | 3 timeouts | 2320.2 |

All six 2048² direct measurements completed. All three sine runs would have exceeded the previous two-second threshold. The gain comes from both lower costs and the changed budget. Even with these improvements, QuickJS is slower than the unrestricted R1 implementation.

## Graph benchmark

The identical benchmark was run against the private R2 and R3 code. Noise → identity script → output compared with Noise → output using matching seeds. The table shows medians of five immediate repetitions after one warm-up pair. All raster comparisons passed. TaskDuration is a DevTools main-thread metric including the measurement harness. It is not a continuous blocking interval or a CPU utilization percentage.

| Resolution | R2 wall ms | R3 wall ms | R2 main ms | R3 main ms | R2 timer lag ms | R3 timer lag ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 256² | 191.2 | 54.7 | 23.57 | 1.88 | 8.3 | 0.3 |
| 512² | 452.9 | 155.6 | 83.05 | 2.17 | 44.3 | 0.4 |
| 1024² | 1251.0 | 520.5 | 237.17 | 7.75 | 123.1 | 0.4 |

One additional R3 2048² graph pair completed in 2312.0 and 2407.9 ms. R3 plain graph repetition medians were 1.0, 6.5 and 5.3 ms versus 2.3, 3.0 and 4.0 ms in R2. Small sample sizes, machine load, cache sharing and alternating path order limit interpretation. No general speedup is claimed for ordinary graphs. The first timer runs before asynchronous approval and does not measure total input latency. The harness logs page-level worker creation only. Nested workers are counted separately by the permission suite.

## Packaging and boundaries

Local itch.io staging produced 983 entries including directories and 748 files. A cross-origin loopback iframe ran the staged gradient through the actual graph worker and returned endpoints 0 and 1. A first offscreen iframe test did not complete and was stopped. Two visible controls passed, including scrolling the original frame into view before dispatch. Background behavior and the actual hosted configuration remain unverified. No remote CI, Windows, Firefox, public Cloudflare or itch.io run. The Butler LATEST deployment finding remains open. Workflows, CSS and mascot preferences are unchanged.

## Reproduction

See tests/README.md and the raw records in docs/development/performance. For the embedded runtime use a temporary copy of docs/development/quickjs and Node with npm. The npm variant changed to the wasmfile release of the same upstream QuickJS version. The binary is embedded by esbuild at packaging time. End users need no install or build step.

    npm ci --ignore-scripts
    cp node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm quickjs.wasm
    ./node_modules/.bin/esbuild runtime.js --bundle --platform=browser --format=esm --minify --loader:.wasm=binary --outfile=rebuilt.js
    sha256sum rebuilt.js

Rebuilt offline with the lockfile and cached packages. Byte comparison passed against vendor/quickjs/runtime.js. SHA-256 is 832c30b9a9ccf413975905a395185a0bfa5b9ff5ba032faecc849e1082795f46.

## Additional pixel stress controls

The separate five-run series measured identity, identity with an additional input and sine in that order. Median wall times in ms were 62.0 / 84.9 / 70.4 at 256², 159.4 / 250.5 / 183.2 at 512² and 574.4 / 974.1 / 615.0 at 1024². The input-reference check observed 1,048,576 distinct successive inputs. The finite 1024² stress workload with 180 sine operations per pixel timed out after 2006.6 ms and again after 20008.3 ms with an explicit diagnostic limit. The following identity job completed in 534.2 ms. Neither timeout is counted as a completed performance sample or included in the functional test total.
