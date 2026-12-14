# Private review · Script isolation R2

**Hold for performance review.** This is a private working copy based on R1. Public version labels, build and project format remain unchanged. The R1 report describes the previous execution environment. Its note about a browser-privileged script no longer describes the R2 guest.

## Execution boundary

The editor keeps R1's per-node, exact-source permission check under a new runtime identifier. The same client serves previews and direct node exports. The disposable module worker now runs one fresh QuickJS engine in WebAssembly per invocation. Browser JavaScript loads a fixed evaluator. Source is a separate encoded argument compiled only inside the guest. The guest receives scalar parameters, channel metadata and copies of numeric fields. No browser objects, host callbacks or module loader are registered. Pixel inputs are fresh, parameters persist during the call, and only validated Float32 channels or bounded error messages leave the worker. The two-second termination timer and abort path remain active. Failure to load the engine stops execution.

This covers approved Script Nodes. It does not isolate other editor code or guarantee that the browser, dependencies or interpreter have no vulnerabilities. Continue reviewing code. A hash identifies code, not its author. Do not rely on this build as an independently audited security boundary.

## Compatibility and limits

- QuickJS is bundled locally with its MIT notices. No new CDN, installation, server or build requirement for end users. WebAssembly must be allowed in the worker. Sites with restrictive policies should review worker response headers. No new application-wide CSP exception was added.
- Browser-dependent scripts must be rewritten as numeric computations. No browser-privileged fallback is available. The Script API supports numbers and booleans as controls. Configurations over 65,536 serialized characters and non-finite Float32 outputs are rejected.
- Combined input and output buffers are capped at 128 MiB per invocation. QuickJS is configured with a 192 MiB allocation limit and a 512 KiB stack limit. These are not limits on total browser memory, copies or parallel jobs.
- Script startup and evaluation cost more than in R1. High-resolution or complex jobs can time out. Do not replace the stable build for production.

## Local verification

Linux, Node 24.24.0, Playwright 1.62.0, Chromium 158.0.8127.0 headless. See tests/README.md for commands.

| Suite | Passed |
| --- | ---: |
| Engine and naming | 97/97 |
| Browser smoke | 17/17 |
| Migration | 2/2 |
| Script approval | 9/9 |
| Isolation | 7/7 |

The isolation tests run the shipped worker. They cover unavailable browser and host globals, unchanged synthetic storage markers, local module requests, per-run state, masks, controls, invalid values, abort, timeout recovery, all 30 examples at 64 squared and refusal when worker CSP blocks WebAssembly. This verifies selected capabilities and behavior, not exhaustive attack resistance. No real user data was used.

A separate R1/R2 comparison at 256 squared used all 30 shipped examples, an X ramp on both inputs and gain 0.5. All 33 Float32 fields matched byte for byte. comparison.txt lists example, channel count and maximum absolute difference. The local itch.io staging step passed with 983 entries including directories and 748 files. A separate local origin embedded the staged script client in a frame with scripts and same-origin enabled. A 256 squared gradient returned endpoints 0 and 1. No public instances, external CI, Windows, Firefox or native GPU tests were run.

## Timing decision

Three direct worker runs per cell, sequential, including startup. Medians in milliseconds. Use tests/script_timing.py against each version. The raw records are in the quickjs subdirectory. These performance trials are separate from the passing functional suites.

| Size | R1 identity | R2 identity | R1 sine | R2 sine |
| --- | ---: | ---: | ---: | ---: |
| 256² | 20.9 | 190.6 | 22.1 | 157.8 |
| 512² | 32.6 | 327.3 | 54.1 | 367.0 |
| 1024² | 68.4 | 986.7 | 128.9 | 1147.9 |
| 2048² | 445.4 | 3 timeouts | 436.7 | 3 timeouts |

A single 2048² control per workload using the existing optional 10,000 ms test setting completed in 3822.4 and 4084.1 ms. The shipped timeout was not changed. Before release, profile startup and the guest loop, then evaluate a bounded resolution-aware budget while retaining explicit cancellation and a hard limit. Avoid silently retrying failed jobs. Repeat the matrix on target hardware and check complex presets.

## Rebuilding only the vendored runtime

The runtime is prebuilt. To reproduce it in a temporary copy of docs/development/quickjs, run the following using Node and npm. Compare the output before updating the vendor file.

    npm ci --ignore-scripts
    ./node_modules/.bin/esbuild runtime.js --bundle --platform=browser --format=esm --minify --outfile=rebuilt.js --external:fs --external:path --external:crypto
    sha256sum rebuilt.js

Expected SHA-256 for vendor/quickjs/runtime.js is e44829bd9617b2dcebadb49023e39b8b92b6d11f7e4ced8c1df2d0399cfc90b8. The external names are Node-only branches of the upstream loader. No Node facilities are provided to the guest. The lockfile records package versions and integrity values.
