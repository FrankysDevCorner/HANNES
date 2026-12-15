# Game Design R1 D5 — Distribution readiness

D4 application sources and assets are unchanged. The distribution builder creates a local user archive with the Windows launcher and an itch.io archive with the existing CSS concatenation and compact node-module paths. Developer docs, tests, CI files and repository metadata are excluded from both. Runtime assets, offline Academy, user guides, task monitor, licenses and vendor runtimes are preserved. Empty directories are omitted. Older published tags retain the legacy deployment path and pinned historical test driver.

Build from repository root with Python 3:

```sh
python tools/package_distribution.py user dist/HANNES-User.zip
python tools/package_distribution.py itch dist/HANNES-HTML5.zip
python -B tests/distribution_test.py
```

Measured: user 795 files / 1033 expanded entries; itch 760 files / 872 expanded entries (128 below 1000). ZIP integrity, assets/vendor byte equality, registry and deterministic graph equality verified. All 118 Node tests and 8 deployment tests passed. Workflow YAML and shell syntax checked locally. Full smoke now runs on push and pull request with a 25-minute browser job budget; packed itch smoke also runs in CI. CI itself has not run. Local Chromium navigation was blocked by ERR_BLOCKED_BY_ADMINISTRATOR; visual/browser acceptance and full QuickJS reproducibility gate remain pending. No version bump or release.
