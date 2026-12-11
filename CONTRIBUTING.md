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

Use English for UI strings, documentation and user-facing errors. Follow existing module boundaries and UI conventions. Preserve node types, port IDs, project formats and storage identifiers unless an agreed migration is provided. Keep pure engine operations independent of DOM and rendering dependencies. See [ARCHITECTURE.md](docs/ARCHITECTURE.md) for the component overview.

## Validation

Run the dependency-free regression suite with Node.js 22 from the project root:

```sh
node --experimental-default-type=module --test tests/engine.test.mjs
```

On Windows, `test-engine.bat` runs the same command. See [test documentation](tests/README.md) for coverage and limitations. The regression workflow runs on GitHub Actions for pushes, pull requests and manual dispatch when Actions is enabled. It uses Node.js 22 on Linux, without npm installation or deployment. Report actual manual and automated checks, including untested paths. For JavaScript syntax checking, use `node --check path/to/module.js` with Node.js 22.

For editor changes, verify startup, graph editing, preview, project save/reopen and relevant exports. For UI changes, test supported UI scales and dialog resizing. For material changes, verify Library assignment, PBR sets, invalid inputs, project persistence and memory behavior. Include reproduction steps, browser/version and screenshots where helpful. Record any untested paths.

## License

HANNES is distributed under the MIT license. Contributions intended for inclusion should be compatible with that license. Preserve third-party notices and bundled dependency licenses.

This guide is a proposed maintainer workflow, not an assertion that branch protection or contribution policies are already configured, or that the workflow has run successfully on GitHub.
