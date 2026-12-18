# Contributing to HANNES

Thank you for helping improve HANNES, an open-source procedural terrain editor.

## Local development

Clone the repository and serve its root directory:

```sh
git clone https://github.com/FrankysDevCorner/HANNES.git
cd HANNES
python -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000. On Windows, `start-hannes.bat` provides the same local server workflow. Python 3 is required for this launcher; no npm installation or build step is needed.

## Changes and pull requests

The proposed contribution workflow is to branch from the current main branch, keep changes focused, and submit a pull request describing the problem, solution and validation. Discuss large architectural changes before implementation. Do not include unrelated formatting changes, generated archives or private development logs. Do not commit credentials or third-party assets without redistribution rights.

Use English for UI strings, documentation and user-facing errors. Follow existing module boundaries and UI conventions. Preserve node types, port IDs, project formats and storage identifiers unless an agreed migration is provided. Keep pure engine operations independent of DOM and rendering dependencies. See [ARCHITECTURE.md](development/ARCHITECTURE.md) for the component overview.

## Validation

Run the release quality gate from the project root using Node.js 22.16 or 24, Python 3.12, npm and Chromium.

```sh
python -m pip install playwright==1.51.0
python -m playwright install chromium
python -B tests/quality_gate.py all
python -B tests/distribution_test.py
```

GitHub Actions runs the complete regression workflow on every push, pull request and manual dispatch, including:

- Engine regression tests
- Reproducible QuickJS rebuild and integrity verification
- Deployment safety checks
- Script isolation, permissions and migration tests
- Chromium editor smoke tests
- Distribution and packaged application checks

The quality gate verifies the exact required test inventory. Missing, unexpected, skipped, incomplete or failed tests fail the run. Update the reviewed test inventory alongside intentional test additions or renames.

See the [test documentation](../tests/README.md) for platform-specific requirements, coverage, limitations and diagnostic commands. For JavaScript syntax checking, use `node --check path/to/module.js` with a supported Node.js version.

For editor changes, verify startup, graph editing, preview, project save/reopen and relevant exports. For UI changes, test supported UI scales and dialog resizing. For material changes, verify Library assignment, PBR sets, invalid inputs, project persistence and memory behavior. Include reproduction steps, browser/version and screenshots where helpful. Report actual manual and automated checks, including untested paths.

Development and test dependencies are not required to run the HANNES application. A local static server is sufficient.

## License

HANNES is distributed under the MIT license. Contributions intended for inclusion should be compatible with that license. Preserve third-party notices and bundled dependency licenses.

This guide describes the contribution workflow; it does not assert that branch protection or other repository enforcement policies are configured.
