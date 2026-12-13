# HANNES regression tests

Run these commands from the project root using Node.js 22.16 or 24, Python 3 and Chromium. The application itself does not need these test dependencies.

## Engine and project files

    node --test tests/engine.test.mjs tests/naming.test.mjs

Windows users can also run `tests/test-engine.bat`. The suite covers deterministic terrain samples, graph operations, validation, caching, editor boundaries, help examples, presets, compact snapshots, portable ZIPs and documentation links.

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
