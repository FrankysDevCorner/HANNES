# Regression tests — Technical Refinements T1–T9

Run from the project root using Node.js 22 (verified with 22.16.0):

```sh
node --experimental-default-type=module --test tests/engine.test.mjs
```

No npm installation, browser, build step or external test dependency is required.
The flag lets Node interpret the existing browser ES modules without changing project-wide module configuration.

The initial 34 tests cover noise determinism, dimensions and finite samples, invalid generator parameters, interpolation and remapping, registry contracts, graph wiring and cycles, cache invalidation, SHA-256 against Node crypto, structural raster validation and scalar resampling.

Scope: initial regression suite, not exhaustive node coverage. Raster boundary validation intentionally checks structure rather than scanning samples; finite output is tested for Noise and the representative graph. Browser UI, workers, material pipelines and all other generators are not comprehensively tested. T1 added tests without changing production files.

## Technical Refinement T3

Six additional regression tests cover shared HTML escaping and finite unit-interval clamping. The existing Academy `escapeText` export remains compatible. Clamping helpers with different coercion or non-finite behavior are deliberately unchanged. Total: 40 tests. Browser rendering is not covered.

## Technical Refinement T4

Six additional tests exercise the global error observer using Node EventTarget and a fake clock. Total: 46 tests. Unexpected window exceptions and unhandled promise rejections are logged locally; a dismissible English notice is rate-limited to one per ten seconds. Browser default error reporting is not suppressed. Existing startup, worker fallback and node-level error handling remain unchanged. Resource loading failures and handled exceptions are outside this observer's scope. No telemetry or persistent error log is added. Browser presentation and real browser event delivery require manual verification.

## Technical Refinement T5

Four architecture tests check category coverage, executor coverage (with the intentional Script Node exception), legacy adapter precedence and function identity, and unique parameter IDs. Total: 50 tests. Category maps now share one legacy executor map. This does not constitute execution coverage of every node or browser-based Script Node testing.

## Technical Refinement T6

Three tests cover DOM-free editor initialization imports, atomic graph-anchor binding and idempotent event registration. Total: 53.

## Technical Refinement T7

One static regression test checks editor sources for native blocking dialog calls. Total: 54. This does not simulate confirmation, cancellation or keyboard interactions.

## Technical Refinement T8

One static CSS ownership and stylesheet ordering test covers shared close-button chrome. Total: 55. This is not a computed-style or screenshot comparison.

## Technical Refinement T9

All 55 tests passed on Node.js 22.16.0. No new tests or runtime changes. See [technical audit](../docs/TECHNICAL-AUDIT.md) for remaining risks.
