# Regression tests — Technical Refinements T1–T17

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

## Technical Refinement T10

Two additional regression tests verify release metadata consistency across the editor, update checker and selected documentation, and stable version comparison. Total: 57 tests. `src/shared/release-info.js` is the canonical runtime release metadata; static HTML and documentation still require explicit updates when preparing a release. This is a private development milestone based on 1.4.0, not a new release. Node 22 remains the verified baseline.

## Technical Refinement T11

The GitHub Actions workflow (`.github/workflows/regression-tests.yml`) runs the same suite on Node.js 22 on Linux for pushes, pull requests and manual dispatch. It uses read-only repository permissions, does not persist checkout credentials, and has a ten-minute timeout. No npm installation, deployment or release creation is performed. No new tests or runtime changes. Hosted execution remains to be verified after publication.

## Technical Refinement T12

Sixteen additional functional tests exercise sixteen distinct node types through the public operation registry. They cover deterministic generator rasters, exact transform and compositing samples, constant-field preservation and smoothing, directional vectors and magnitude, and all seven hydraulic erosion result channels (including vector flow). Total: 73 tests, verified on Node.js 22.16.0. Small deterministic fixtures are used to keep CI fast. These tests do not establish exhaustive parameter, resolution, material, worker, script or browser coverage. No runtime files changed.

## Technical Refinement T13 (pending browser validation)

Optional browser smoke suite (Python 3.12 and Playwright 1.51.0):

```sh
python -m pip install playwright==1.51.0
python -m playwright install chromium
python tests/browser_smoke.py
```

The suite starts its own loopback HTTP server on an ephemeral port, uses fresh browser contexts, blocks external requests and checks startup, Library, Academy/Handbook and node insertion, plus uncaught page errors. Set `HANNES_CHROMIUM_PATH` to use an existing Chromium executable if needed. A separate CI job installs Chromium and its Linux dependencies. No runtime dependencies or deployment steps are added. The engine suite remains independent.

Local validation: Python syntax and 73 engine tests passed. All four browser cases were blocked at navigation by the environment (`ERR_BLOCKED_BY_ADMINISTRATOR`); their assertions have not been validated. Hosted CI has not run. Persistence, connections, exports, visual equivalence and other browsers remain outside this initial suite.

## Technical Refinement T17

Final development audit: 73 engine tests passed on Node 22.16.0, with no failures or skips. All 559 own JavaScript files under src/ and tools/ passed syntax checks. Browser assertions and hosted CI remain unverified. No new tests were added in T14–T17. See the technical audit for remaining scope.
