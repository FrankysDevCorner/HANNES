# HANNES 1.5.2 RC1 — Build 42.1.0.36

Private candidate based on accepted Game Design R1 D5. RC1 is an archive designation; application release metadata remains Stable for the intended final release. No runtime, asset, UI or workflow changes relative to D5. README, changelog and test documentation updated.

## Verification

- 118 Node tests passed with exact manifest checks (92 engine, 7 naming, 8 pad, 11 road).
- 8 deployment tests and 1 distribution test passed.
- Distribution test: user 795 files / 1033 expanded entries; itch 760 files / 872 expanded entries.
- Browser gate attempted, blocked on first navigation by ERR_BLOCKED_BY_ADMINISTRATOR. Remaining browser and smoke tests not executed.
- QuickJS shipped bundle, license and build input hashes passed; offline rebuild failed because npm cache lacks quickjs-emscripten-core. Full engine gate therefore not passed.
- User reported D5 looks good; no separate independent RC1 browser acceptance or external review recorded.

## Release gate still pending

Run `python -B tests/quality_gate.py all` with npm access and working Chromium; run `python -B tests/distribution_test.py`; smoke-test the actual HTML5 distribution (see regression workflow). Review results before public release. No publication authorized by candidate preparation.
