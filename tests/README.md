# HANNES regression tests

Run these commands from the project root using Node.js 22.16 or 24, Python 3 and Chromium. The application itself does not need these test dependencies.

## Release quality gate

Use Python 3.12, Node 22.16 or 24, npm and the same Playwright version as CI. Linux deployment tests need Bash, GNU sha256sum and unzip. On Windows the batch file uses native Python, Node and npm, plus WSL with Python 3 and those Linux utilities for the deployment suite only. A missing dependency stops the run. The user's application needs none of these developer tools.

    python -m pip install playwright==1.51.0
    python -m playwright install chromium
    python -B tests/quality_gate.py all

Windows users can launch tests/test-engine.bat instead of the last command. The first run needs npm access or cached packages. For a preinstalled Chromium set HANNES_CHROMIUM_PATH.

| Group argument | Required tests |
| --- | ---: |
| engine | QuickJS integrity and rebuild, then 111 engine, 7 naming, 8 Building Pad, 16 Road / Path and River Path, 6 Godot GLB, 4 export-mode, 15 resolution-policy, 8 Game Design R2, 10 Hex Grid and 8 Settlement Layout and 6 Texture Generator and 7 Biome PBR tests (206 total) |
| deployment | 8 offline workflow checks |
| browser | 9 isolation, 12 permission and 2 migration checks |
| smoke | 67 editor smoke checks including settlement layouts, road and pad interaction and recovery |
| all | 304 tests plus the QuickJS checks |

The regression workflow runs all four groups on pushes, pull requests and manual dispatch. It also runs the distribution test and two smoke checks against the packaged itch.io build. Each group checks its exact required test names in required-tests.json. Missing, unexpected, failed, skipped or incomplete cases fail the run. Edit the reviewed manifest alongside intentional additions or renames. Use the individual commands below for diagnostics only.

## Engine and project files

    node --test tests/*.test.mjs

The suite covers deterministic terrain samples, graph operations, validation, caching, editor boundaries, help examples, presets, compact snapshots, portable ZIPs and documentation links.

## Browser workflows

    python -m pip install playwright
    python -m playwright install chromium
    python tests/browser_smoke.py

Set HANNES_CHROMIUM_PATH to use an existing Chromium executable. The tests use temporary profiles and a loopback server. They exercise startup, the Library, search, node creation, Properties, presets, lessons, help, comparison, presentation, project files and recovery. Software WebGL may need longer timeouts on slower machines. Tests do not establish native GPU performance or Firefox compatibility.

To run one case, append its name, for example `BrowserSmoke.test_snapshot_retention_and_export`.

## Naming and upgrade checks

    node --test tests/naming.test.mjs
    python tests/naming_browser.py

These use synthetic settings and temporary browser profiles. The browser test checks both an empty profile and a profile with saved preferences, lesson progress and an existing asset database.

## Script permissions

    python tests/script_permissions_browser.py

These tests use the same Playwright setup as the browser smoke suite. They cover approval scope, source changes, cancellation, groups, node export and the single-run fallback. They do not establish worker isolation.

## Script isolation and timing

    python tests/script_isolation_browser.py
    python tests/script_timing.py

Use the same Chromium configuration as for the permission tests. Isolation tests exercise the packaged worker in a temporary profile with local fixtures. The timing command reports single-worker wall time including startup under the default timeout. A timed-out job is logged as an error, never counted as a completed sample.

## Script performance comparison

From the repository root, set CHROME to a Chromium executable or use Playwright's installed Chromium. The direct script_timing.py benchmark uses HANNES_CHROMIUM_PATH instead.

    python tests/perf/run.py . > local-r3.jsonl
    python tests/perf/run.py /path/to/expanded-R2 --graph-only > local-r2.jsonl
    python tests/perf/summary.py local-r2.jsonl local-r3.jsonl

The graph test pairs identical seeds, alternates path order and checks all output pixels. The summary skips the first pair and prints resolution, path, repeat flag, elapsed time, main-thread task time and timer latency. The extra 2048² sample is a functional check. The full run also tests a deliberately slow finite workload, including one explicit 20-second diagnostic limit. A timeout is expected for that stress case. These local runs do not contact external services.

## itch.io deployment checks

    python3 tests/deployment_security.py

Run on Linux with Bash, Python 3.9+, GNU sha256sum and unzip. The test extracts the actual install and upload Bash blocks. It uses a temporary ZIP, local download and Butler stand-ins and a dummy credential. No real upload is attempted. Review the pin update instructions in docs/development/HARDENING-R4.md before changing the workflow.
