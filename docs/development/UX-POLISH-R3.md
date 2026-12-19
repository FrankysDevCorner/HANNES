# HANNES 1.9.0 — UX Polish R3 (private review)

R3 builds on the private UX Polish R2 package and the independent follow-up audit.
The auditor reported all twelve original findings resolved and passed the full
60-case Chromium smoke suite and 194 engine tests against R2.

## Scope

- Library search resets the relevant category and (for Templates) learning level
  only when a new nonempty search begins. Subsequent edits preserve filters
  chosen by the user. Clearing the search permits a fresh broad search.
- Escape closes the visually topmost registered window according to CSS layer
  and document order, not necessarily the most recently opened window.
  Nested popups inherit their containing registered window's layer; native modal
  dialogs retain browser-managed priority. Closing an overlapping nonmodal reader
  preserves or restores focus within the remaining blocking window.
- Create Group suggests `Group 1` (or the next available group number).
  Saving a reusable Custom Node retains its existing naming behavior.

Only editor UI modules and related tests were changed. No engine, terrain,
project-format, asset-format, dependency, packaging-policy or version change.
No public release or deployment is included.

## Verification

- 11/11 selected Chromium smoke cases passed on their final runs (all nine
  UX Polish cases, learning windows, Script Editor named-save workflow).
  The initial group check timed out because creating the second test node reset
  the selection; the corrected test selects both existing nodes and passed
  independently. No production code change was required for that test correction.
- The overlap check confirms the actual painted order at an intersecting point
  using hit testing, then verifies that Escape closes the Handbook, leaves the
  studio open and preserves its focused draft. A subsequent Escape still invokes
  the discard confirmation.
- The Library test checks first-search reset, deliberate filter retention during
  typing, clear/new-search behavior and malformed-import feedback.
- The group check creates a real group with the suggested name.
- The fail-closed smoke inventory lists all 62 actual tests with exact names.
- Distribution test passed for both user and itch distributions; relocated
  registry/graph behavior and bundled assets match the development source.
- Modified JavaScript passed Node syntax checks.

The full 62-case smoke gate, engine, deployment and isolation gates have not
been rerun on R3; the engine and deployment code are unchanged. Firefox was
not installed in the test environment. Safari, touch and small-screen practical
acceptance remain unverified. R3 is a private review package, not a release.
