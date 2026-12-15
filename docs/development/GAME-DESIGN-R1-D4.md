# Game Design R1 D4 — private review build

Based on D3. No release/version change.

- Game Design: Road / Path, Building Pad, Sculpt Layer. Crater Stamp moves to Modifiers. Normal, Bump and Roughness Map Generators move to Materials; Color Region Extractor moves to Masks. Definition metadata changes only; registry module ownership and node contracts remain unchanged.
- Game Design accent: #58b3a5. Handbook and palette use the same definition metadata.
- Shared viewer placement module renamed to terrain-placement.js, with corresponding entry point names. Gesture logic and state unchanged. Bilinear height sampling extracted unchanged to a shared engine module; existing Building Pad export retained for compatibility.
- Updated user guide and existing category regression assertions. No landing page changes.

Verification: 118 Node tests and 8 deployment tests passed. Three targeted browser tests could not navigate to loopback (ERR_BLOCKED_BY_ADMINISTRATOR). Full browser suites and QuickJS reproducible build not run. Visual acceptance and full quality gate remain pending.
